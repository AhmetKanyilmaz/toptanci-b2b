import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { CatalogStorageError, readCatalog, writeCatalog } from '../app/lib/catalogDb';
import { defaultCatalogData } from '../app/lib/catalogTypes';
import { validateCatalogData } from '../app/lib/catalogValidation';
import { validateImageUpload } from '../app/lib/uploadValidation';
import {
  buildWhatsAppOrderMessage,
  calculateCartTotal,
  calculateDiscountedPrice,
} from '../app/lib/pricing';
import { useCartStore } from '../app/store/cartStore';

async function withTempDir(fn: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'toptanci-test-'));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('Catalog validation accepts valid catalog and rejects invalid fields', () => {
  const validRes = validateCatalogData(defaultCatalogData);
  assert.equal(validRes.ok, true);

  const negativePrice = {
    ...defaultCatalogData,
    products: [{ ...defaultCatalogData.products[0], price: -10 }],
  };
  assert.equal(validateCatalogData(negativePrice).ok, false);

  const badCategory = {
    ...defaultCatalogData,
    products: [{ ...defaultCatalogData.products[0], category: 'GeçersizKategori' }],
  };
  assert.equal(validateCatalogData(badCategory).ok, false);

  const badDiscount = {
    ...defaultCatalogData,
    products: [{ ...defaultCatalogData.products[0], discount: 120 }],
  };
  assert.equal(validateCatalogData(badDiscount).ok, false);

  const xssImage = {
    ...defaultCatalogData,
    products: [{ ...defaultCatalogData.products[0], imageUrl: 'javascript:alert(1)' }],
  };
  assert.equal(validateCatalogData(xssImage).ok, false);
});

test('Corrupted catalog JSON does NOT get overwritten by defaults', async () => {
  await withTempDir(async (dir) => {
    const catalogPath = path.join(dir, 'catalog.json');
    const corruptedContent = '{ "products": [BROKEN_JSON';
    await writeFile(catalogPath, corruptedContent, 'utf8');

    await assert.rejects(
      () => readCatalog(catalogPath),
      (err: unknown) => err instanceof CatalogStorageError && err.code === 'CORRUPTED_JSON'
    );

    const afterRead = await readFile(catalogPath, 'utf8');
    assert.equal(afterRead, corruptedContent);
  });
});

test('Catalog atomic write preserves previous valid data on validation error and handles concurrency', async () => {
  await withTempDir(async (dir) => {
    const catalogPath = path.join(dir, 'catalog.json');
    await writeCatalog(defaultCatalogData, catalogPath);

    // Invalid write should reject and preserve previous file
    await assert.rejects(
      () =>
        writeCatalog(
          { ...defaultCatalogData, products: [] as typeof defaultCatalogData.products, heroSlides: [] },
          catalogPath
        ),
      CatalogStorageError
    );

    const preserved = await readCatalog(catalogPath);
    assert.equal(preserved.products.length, defaultCatalogData.products.length);

    // Concurrent updates serialize cleanly
    await Promise.all(
      [1, 2, 3, 4, 5].map((n) =>
        writeCatalog(
          {
            ...defaultCatalogData,
            settings: { ...defaultCatalogData.settings, storeName: `Mağaza ${n}` },
          },
          catalogPath
        )
      )
    );

    const finalCatalog = await readCatalog(catalogPath);
    assert.match(finalCatalog.settings.storeName, /^Mağaza [1-5]$/);
  });
});

test('Write lock cleans up after disk write failure and allows subsequent writes', async () => {
  await withTempDir(async (dir) => {
    // Create a file where a directory is expected so mkdir/write fails inside withWriteLock
    const blockerFile = path.join(dir, 'blocker');
    await writeFile(blockerFile, 'not-a-dir', 'utf8');
    const blockedCatalogPath = path.join(blockerFile, 'catalog.json');

    await assert.rejects(
      () => writeCatalog(defaultCatalogData, blockedCatalogPath),
      (err: unknown) => err instanceof Error
    );

    // Replace blocker with a real directory and verify subsequent write succeeds using the same path
    await rm(blockerFile, { force: true });
    const saved = await writeCatalog(
      {
        ...defaultCatalogData,
        settings: { ...defaultCatalogData.settings, storeName: 'Kurtarılan Mağaza' },
      },
      blockedCatalogPath
    );
    assert.equal(saved.settings.storeName, 'Kurtarılan Mağaza');

    const loaded = await readCatalog(blockedCatalogPath);
    assert.equal(loaded.settings.storeName, 'Kurtarılan Mağaza');
  });
});

test('Upload validation verifies magic bytes, MIME, extension, and size limits', () => {
  const validPngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const validJpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  const htmlBytes = new TextEncoder().encode('<html><script>alert(1)</script></html>');

  assert.equal(
    validateImageUpload({ mimeType: 'image/png', originalName: 'urun.png', size: validPngBytes.length, bytes: validPngBytes }).ok,
    true
  );

  assert.equal(
    validateImageUpload({ mimeType: 'image/jpeg', originalName: 'urun.jpg', size: validJpgBytes.length, bytes: validJpgBytes }).ok,
    true
  );

  // Spoofed MIME/extension with HTML payload
  assert.equal(
    validateImageUpload({ mimeType: 'image/png', originalName: 'evil.png', size: htmlBytes.length, bytes: htmlBytes }).ok,
    false
  );

  // Mismatched MIME vs magic bytes
  assert.equal(
    validateImageUpload({ mimeType: 'image/png', originalName: 'fake.png', size: validJpgBytes.length, bytes: validJpgBytes }).ok,
    false
  );

  // Empty file
  assert.equal(
    validateImageUpload({ mimeType: 'image/png', originalName: 'empty.png', size: 0, bytes: new Uint8Array(0) }).ok,
    false
  );

  // Oversized file (> 5MB)
  assert.equal(
    validateImageUpload({
      mimeType: 'image/png',
      originalName: 'big.png',
      size: 6 * 1024 * 1024,
      bytes: validPngBytes,
    }).ok,
    false
  );
});

test('Cart store, kurus-based pricing, discount, and authoritative WhatsApp order message', () => {
  useCartStore.getState().clearCart();
  useCartStore.getState().addItem({ id: '1', name: 'Test Ürün', price: 0.1, quantity: 1 });
  useCartStore.getState().addItem({ id: '1', name: 'Test Ürün', price: 0.1, quantity: 2 });
  assert.equal(useCartStore.getState().items[0].quantity, 3);

  // Floating-point safe total: 0.1 * 3 = 0.3 (not 0.30000000000000004)
  assert.equal(calculateCartTotal([{ price: 0.1, quantity: 3 }]), 0.3);
  assert.equal(calculateDiscountedPrice(100, 15), 85);

  // Negative/zero quantity removes item
  useCartStore.getState().updateQuantity('1', -5);
  assert.equal(useCartStore.getState().items.length, 0);

  // Tampered client price is overridden by authoritative catalog price in WhatsApp message
  const msg = buildWhatsAppOrderMessage({
    storeName: 'Toptancım',
    items: [{ id: 'p1', name: 'Çay', price: 1, quantity: 2 }],
    catalogProducts: [{ id: 'p1', name: 'Çay', price: 100, discount: 10 }],
    companyName: 'Örnek Market',
  });
  assert.ok(msg.includes('Örnek Market'));
  assert.ok(msg.includes('Miktar: 2 koli'));
  assert.ok(msg.includes('180,00'));
});
