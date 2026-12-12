# Toptancım B2B Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mevcut localStorage tabanlı vitrin uygulamasını, local SQLite veya Supabase ile çalışan, tek şifreli admin paneli olan ve GitHub'da yayınlanabilen bir toptancı sipariş uygulamasına dönüştürmek.

**Architecture:** Next.js 16 App Router; tüm katalog ve sipariş verisi sunucuda, tarayıcıda yalnızca sepet. Ortak `Repository` arayüzü iki adaptörle uygulanır: local `better-sqlite3` ve Supabase Postgres/Storage. Admin erişimi tek şifre + HMAC imzalı `HttpOnly` çerez; `proxy.ts` yalnızca gizli yolu rewrite eder, asıl yetki `requireAdmin()` ile server action/layout içinde kontrol edilir.

**Tech Stack:** Next.js 16.2, React 19.2, TypeScript 5, Tailwind 4, Zustand 5, better-sqlite3, Supabase JS, Zod, Vitest, Docker.

**Spec:** `docs/superpowers/specs/2026-12-04-toptanci-b2b-deployment-design.md`

## Global Constraints

- Node.js `>=22`; Next.js 16 (`proxy.ts`, asenkron `cookies()`/`headers()`).
- `DATA_PROVIDER` yalnızca `local` veya `supabase`; varsayılan `local`.
- Tüm para değerleri integer kuruş (`boxPriceKurus`, `totalKurus`); gösterim `Intl.NumberFormat('tr-TR')`.
- Sepet adedi **koli** adedidir; "adet" ile karıştırılmaz.
- Tek admin şifresi; Supabase Auth veya admin kullanıcı tablosu yok.
- Hiçbir gizli değer `NEXT_PUBLIC_` ile başlamaz; service-role yalnızca sunucuda.
- Admin paneli public link taşımaz; varsayılan yol `/yonetim`, `ADMIN_PATH` ile değiştirilir.
- Local mod dış servis gerektirmez; `data/` altında SQLite + uploads.
- Kullanıcıya görünen tüm metinler Türkçe; kod/tanımlayıcılar İngilizce.
- Fiyat değişirse sipariş oluşmaz; müşteri güncel toplamı yeniden onaylar.
- Supabase test projesi yok; Supabase kodu + SQL yazılır, gerçek doğrulama test projesi bağlanınca yapılır.

## Review Focus

Bu planın test etmesi gereken, kullanıcıyı en çok etkileyecek beş hata modu:

1. Sepette görülen toplam ile sipariş anındaki toplam farklıysa sipariş oluşmamalı; kullanıcı yeni toplamı onaylamalı. (`order-flow.test.ts`, Görev 14)
2. Sepetteki ürün silinmişse kısmi sipariş oluşmamalı; eksik ürünler gösterilmeli. (`order-flow.test.ts`, Görev 14)
3. `/admin` doğrudan isteği 404 dönmeli; `/yonetim` oturumsuzken girişe yönlenmeli. (`admin-route.test.ts`, Görev 9)
4. Yanlış/expired admin çerezi ve 5 hatalı denemeden sonra rate limit devreye girmeli. (`auth.test.ts`, Görev 8)
5. Yerel görsel yüklemede path traversal ve SVG yükleme reddedilmeli. (`upload.test.ts`, Görev 13)

---

## Uygulama Planı

> **Kaynak tasarım:** `docs/superpowers/specs/2026-12-04-toptanci-b2b-deployment-design.md`
> **Hedef:** Local SQLite ile çalışan, Supabase'e geçebilen, tek şifreli admin paneli olan, GitHub'a hazır sürüm.
> **Tarih:** 2026-12-04

## Nasıl kullanılır

- Görevleri sırayla uygula. Her görev kendi başına çalışan, test edilebilir bir dilim bırakır.
- Her görevde önce testi yaz (kırmızı), sonra kodu yaz (yeşil), en son commit et.
- Komutlar proje kökünde (`toptanci-b2b`) çalıştırılır.
- Kod ve tanımlayıcılar İngilizce; kullanıcıya görünen metinler Türkçe.
- Her görev sonunda `npm run lint && npm run typecheck` çalıştır.
- `npm test` görev bitiminde çalıştırılır; yalnızca ilgili dosya için `npx vitest run <dosya>` kullanılabilir.
- Next.js 16 kullanılıyor: `middleware.ts` değil `proxy.ts`, `cookies()`/`headers()` asenkron. Kod yazmadan önce `node_modules/next/dist/docs/` altındaki ilgili sayfayı oku.
- Supabase test projesi yok; Supabase görevinde kod + SQL yazılır, gerçek doğrulama test projesi bağlanınca yapılır.

## Faz 0 — Temel ve marka

### Görev 1: Script'ler, bağımlılıklar ve test altyapısı

**Dosyalar:** `package.json`, `vitest.config.ts`, `tests/smoke.test.ts`, `next.config.ts`

- [ ] **Adım 1:** Bağımlılıkları kur:

```bash
npm install better-sqlite3 @supabase/supabase-js zod server-only
npm install -D vitest tsx @types/better-sqlite3
```

- [ ] **Adım 2:** `package.json` script'lerini genişlet:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "admin:hash": "node scripts/hash-admin-password.mjs",
    "seed:supabase": "tsx scripts/seed-supabase.ts"
  },
  "engines": { "node": ">=22" }
}
```

- [ ] **Adım 3:** `vitest.config.ts` oluştur:

```ts
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
      'server-only': path.resolve(__dirname, 'tests/empty-module.ts'),
    },
  },
});
```

- [ ] **Adım 4:** `tests/empty-module.ts` oluştur (Vitest'te `server-only` paketinin hata vermemesi için):

```ts
export {};
```

- [ ] **Adım 5:** `tests/setup.ts` oluştur ve test ortamı değişkenlerini sabitle:

```ts
process.env.DATA_PROVIDER = 'local';
process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret-32';
process.env.ADMIN_PASSWORD_HASH = '';
```

- [ ] **Adım 6:** `tests/smoke.test.ts` yaz:

```ts
import { describe, expect, it } from 'vitest';

describe('test altyapısı', () => {
  it('çalışıyor', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Adım 7:** `next.config.ts` dosyasını güncelle:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.1.37'],
  output: 'standalone',
  serverExternalPackages: ['better-sqlite3'],
  serverActions: { bodySizeLimit: '6mb' },
  images: { remotePatterns: [{ protocol: 'https', hostname: '**.supabase.co' }] },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
```

- [ ] **Adım 8:** Çalıştır ve commit et:

```bash
npm test
npm run typecheck
git add package.json package-lock.json vitest.config.ts tests next.config.ts
git commit -m "chore: add test setup and standalone build config"
```

### Görev 2: Toptancım markası ve demo görseller

**Dosyalar:** `app/components/BrandLogo.tsx`, `app/layout.tsx`, `public/demo/products/*.svg`, `app/globals.css`

- [ ] **Adım 1:** `app/components/BrandLogo.tsx` dosyasını `Toptancım` markasına çevir:

```tsx
type BrandLogoProps = {
  compact?: boolean;
  className?: string;
};

export default function BrandLogo({ compact = false, className = '' }: BrandLogoProps) {
  return (
    <span role="img" aria-label="Toptancım" className={`inline-flex items-center gap-2 ${className}`}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#f5b800] text-lg font-black tracking-tight text-[#17213a] shadow-sm">
        T
      </span>
      <span className="leading-none text-[#17213a]">
        <strong className="block text-base font-black tracking-tight">TOPTANCIM</strong>
        {!compact && <small className="mt-1 block text-[8px] font-bold tracking-[0.3em] text-slate-500">TOPTAN</small>}
      </span>
    </span>
  );
}
```

- [ ] **Adım 2:** `app/layout.tsx` metadata'sını güncelle: `title: 'Toptancım — Toptan Alışveriş'`, `description: 'Gıda, temizlik, kozmetik ve kişisel bakım ürünlerinde koli bazlı toptan fiyatlar.'`. `<html>` etiketine `data-scroll-behavior="smooth"` ekle.

- [ ] **Adım 3:** `app/globals.css` içindeki `html { scroll-behavior: smooth; }` kuralını kaldır ve dosyanın sonundaki kırılgan gizleme seçicilerini sil:

```css
main[data-tab="hero"] > section:last-of-type:not(.hero-manager) { display: none; }
img[alt="Kampanya afişi"],
.hero-manager img[alt="Afiş önizleme"] { display: none !important; }
```

- [ ] **Adım 4:** `public/demo/products/` altına 8 adet basit, telifsiz SVG oluştur. Her dosya 400×400, açık gri zemin, ortada ürün baş harfleri ve ürün rengi. Örnek `makarna.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="Makarna">
  <rect width="400" height="400" fill="#f8fafc"/>
  <circle cx="200" cy="200" r="120" fill="#fde68a"/>
  <text x="200" y="215" text-anchor="middle" font-family="Arial, sans-serif" font-size="72" font-weight="700" fill="#92400e">M</text>
</svg>
```

Diğer yedi dosya: `cay.svg`, `deterjan.svg`, `arap-sabunu.svg`, `parfum.svg`, `krem.svg`, `dus-jeli.svg`, `dis-macunu.svg`. Aynı şablon, farklı renk ve baş harf.

- [ ] **Adım 5:** Görsel kontrolü: `npm run dev` ile ana sayfayı aç, logoda `TOPTANCIM` yazdığını doğrula.

- [ ] **Adım 6:** Commit:

```bash
git add app/components/BrandLogo.tsx app/layout.tsx app/globals.css public/demo
git commit -m "feat: rebrand storefront as Toptancim and add demo images"
```

## Faz 1 — Ortak veri modeli ve para

### Görev 3: Para, doğrulama ve testleri

**Dosyalar:** `lib/money.ts`, `lib/validation.ts`, `tests/money.test.ts`, `tests/validation.test.ts`

- [ ] **Adım 1:** Önce `tests/money.test.ts` yaz:

```ts
import { describe, expect, it } from 'vitest';
import { discountedBoxPriceKurus, formatTRY, lineTotalKurus } from '@/lib/money';

describe('para', () => {
  it('indirimi kuruşta yuvarlar', () => {
    expect(discountedBoxPriceKurus(32990, 14)).toBe(28371);
    expect(discountedBoxPriceKurus(124900, 0)).toBe(124900);
  });

  it('satır toplamını koli adediyle çarpar', () => {
    expect(lineTotalKurus(32990, 14, 2)).toBe(56742);
  });

  it('kuruşu Türkçe TL olarak biçimlendirir', () => {
    expect(formatTRY(28371)).toBe('₺283,71');
  });

  it('geçersiz değerleri reddeder', () => {
    expect(() => discountedBoxPriceKurus(0, 0)).toThrow();
    expect(() => discountedBoxPriceKurus(100, 100)).toThrow();
  });
});
```

- [ ] **Adım 2:** `lib/money.ts` yaz:

```ts
const MAX_KURUS = 100_000_000; // 1.000.000 TL

export function assertKurus(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > MAX_KURUS) {
    throw new Error('Geçersiz kuruş değeri');
  }
  return value;
}

export function discountedBoxPriceKurus(boxPriceKurus: number, discountPercent: number): number {
  assertKurus(boxPriceKurus);
  if (!Number.isInteger(discountPercent) || discountPercent < 0 || discountPercent > 99) {
    throw new Error('Geçersiz indirim oranı');
  }
  return Math.round((boxPriceKurus * (100 - discountPercent)) / 100);
}

export function lineTotalKurus(boxPriceKurus: number, discountPercent: number, quantity: number): number {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    throw new Error('Geçersiz koli adedi');
  }
  return discountedBoxPriceKurus(boxPriceKurus, discountPercent) * quantity;
}

export function formatTRY(kurus: number): string {
  if (!Number.isInteger(kurus)) throw new Error('Geçersiz kuruş değeri');
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(kurus / 100);
}
```

- [ ] **Adım 3:** `tests/validation.test.ts` yaz:

```ts
import { describe, expect, it } from 'vitest';
import { normalizePhone, productInputSchema, customerSchema, orderLineSchema } from '@/lib/validation';

describe('doğrulama', () => {
  it('telefonu 90 ile normalize eder', () => {
    expect(normalizePhone('0532 123 45 67')).toBe('905321234567');
    expect(normalizePhone('+90 532 123 45 67')).toBe('905321234567');
    expect(normalizePhone('5321234567')).toBe('905321234567');
    expect(normalizePhone('123')).toBeNull();
  });

  it('ürün girdisini kabul eder', () => {
    const parsed = productInputSchema.parse({
      name: 'Makarna', boxPriceKurus: 32990, category: 'Gıda',
      subCategory: 'Kuru Gıda', boxCount: 12, discountPercent: 14, campaign: true,
    });
    expect(parsed.boxPriceKurus).toBe(32990);
  });

  it('sıfır fiyatı reddeder', () => {
    expect(() => productInputSchema.parse({
      name: 'X', boxPriceKurus: 0, category: 'Gıda',
      subCategory: 'Kuru Gıda', boxCount: 1, discountPercent: 0, campaign: false,
    })).toThrow();
  });

  it('koli adedini sınırlar', () => {
    expect(orderLineSchema.parse({ productId: 'p1', quantity: 3 }).quantity).toBe(3);
    expect(() => orderLineSchema.parse({ productId: 'p1', quantity: 0 })).toThrow();
  });

  it('müşteri bilgisini doğrular', () => {
    expect(customerSchema.parse({ name: 'Ayşe Yılmaz', phone: '05321234567', note: '' }).phone).toBe('905321234567');
  });
});
```

- [ ] **Adım 4:** `lib/validation.ts` yaz:

```ts
import { z } from 'zod';

export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let national: string;
  if (digits.length === 12 && digits.startsWith('90')) national = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) national = digits.slice(1);
  else if (digits.length === 10) national = digits;
  else return null;
  if (!national.startsWith('5')) return null;
  return `90${national}`;
}

export const productInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  boxPriceKurus: z.number().int().min(1).max(100_000_000),
  category: z.enum(['Gıda', 'Temizlik', 'Kozmetik', 'Kişisel Bakım']),
  subCategory: z.string().trim().min(1).max(100),
  boxCount: z.number().int().min(1).max(1000),
  imageUrl: z.string().max(2000).optional().default(''),
  discountPercent: z.number().int().min(0).max(99),
  campaign: z.boolean(),
});

export const orderLineSchema = z.object({
  productId: z.string().min(1).max(100),
  quantity: z.number().int().min(1).max(999),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().transform((value, ctx) => {
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Geçerli bir telefon girin' });
      return z.NEVER;
    }
    return normalized;
  }),
  note: z.string().trim().max(500).default(''),
});

export const heroSlideInputSchema = z.object({
  badge: z.string().max(80),
  title: z.string().max(200),
  highlightedText: z.string().max(200),
  description: z.string().max(500),
  buttonText: z.string().max(80),
  featuredProductId: z.string().nullable(),
  imageOnly: z.boolean(),
  bannerImage: z.string().max(2000),
  bannerPositionX: z.number().int().min(0).max(100),
  bannerPositionY: z.number().int().min(0).max(100),
  bannerZoom: z.number().min(1).max(3),
});
```

- [ ] **Adım 5:** `lib/data/categories.ts` oluştur (henüz yoksa):

```ts
export const CATEGORIES = {
  Gıda: ['Atıştırmalık', 'İçecekler', 'Kahvaltılık', 'Kuru Gıda', 'Konserve & Sos'],
  Temizlik: ['Çamaşır Yıkama', 'Bulaşık Yıkama', 'Ev Temizliği', 'Kağıt Ürünler', 'Haşere Kovucu'],
  Kozmetik: ['Parfüm', 'Makyaj', 'Cilt Bakımı', 'Güneş Bakımı', 'Kolonya'],
  'Kişisel Bakım': ['Saç Bakımı', 'Ağız & Diş Bakımı', 'Duş & Banyo', 'Deodorant', 'Tıraş Ürünleri'],
} as const;

export type Category = keyof typeof CATEGORIES;
```

- [ ] **Adım 6:** Çalıştır ve commit:

```bash
npm test
git add lib/money.ts lib/validation.ts lib/data/categories.ts tests/money.test.ts tests/validation.test.ts
git commit -m "feat: add money helpers and input validation"
```

### Görev 4: Domain tipleri ve demo varsayılanları

**Dosyalar:** `lib/data/types.ts`, `lib/data/defaults.ts`, `tests/defaults.test.ts`

- [ ] **Adım 1:** `tests/defaults.test.ts` yaz:

```ts
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/lib/data/defaults';
import { discountedBoxPriceKurus } from '@/lib/money';

describe('varsayılan katalog', () => {
  it('8 demo ürün içerir', () => {
    expect(defaultCatalog.products).toHaveLength(8);
  });

  it('her ürünün geçerli fiyatı ve görseli vardır', () => {
    for (const product of defaultCatalog.products) {
      expect(product.boxPriceKurus).toBeGreaterThan(0);
      expect(product.imageUrl).toMatch(/^\/demo\/products\/.+\.svg$/);
      expect(discountedBoxPriceKurus(product.boxPriceKurus, product.discountPercent)).toBeGreaterThan(0);
    }
  });

  it('iki hero slaytı ve seçili ürünler içerir', () => {
    expect(defaultCatalog.heroSlides).toHaveLength(2);
    expect(defaultCatalog.starProductIds.length).toBeGreaterThan(0);
    expect(defaultCatalog.sideProductIds.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Adım 2:** `lib/data/types.ts` yaz:

```ts
import type { Category } from '@/lib/data/categories';

export type Product = {
  id: string;
  name: string;
  boxPriceKurus: number;
  category: Category;
  subCategory: string;
  boxCount: number;
  imageUrl: string;
  discountPercent: number;
  campaign: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

export type HeroSlide = {
  id: string;
  sortOrder: number;
  badge: string;
  title: string;
  highlightedText: string;
  description: string;
  buttonText: string;
  featuredProductId: string | null;
  imageOnly: boolean;
  bannerImage: string;
  bannerPositionX: number;
  bannerPositionY: number;
  bannerZoom: number;
};

export type HeroSlideInput = Omit<HeroSlide, 'id' | 'sortOrder'>;

export type SideBanner = { id: string; sortOrder: number; imageUrl: string };

export type CatalogDTO = {
  products: Product[];
  heroSlides: HeroSlide[];
  sideProductIds: string[];
  sideBanners: SideBanner[];
  starProductIds: string[];
};

export type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'cancelled';

export type OrderItemDTO = {
  id: string;
  productId: string | null;
  productName: string;
  boxPriceKurus: number;
  quantity: number;
  lineTotalKurus: number;
};

export type OrderDTO = {
  id: string;
  orderNumber: string;
  clientRequestId: string;
  customerName: string;
  customerPhone: string;
  note: string;
  totalKurus: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
};

export type OrderSummaryDTO = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalKurus: number;
  status: OrderStatus;
  createdAt: string;
  itemCount: number;
};

export type OrderDraft = {
  id: string;
  orderNumber: string;
  clientRequestId: string;
  customerName: string;
  customerPhone: string;
  note: string;
  totalKurus: number;
  items: OrderItemDTO[];
};

export type QuoteLine = {
  productId: string;
  name: string;
  imageUrl: string;
  boxPriceKurus: number;
  discountPercent: number;
  boxCount: number;
  quantity: number;
  lineTotalKurus: number;
};

export type CartQuote = {
  lines: QuoteLine[];
  missingProductIds: string[];
  totalKurus: number;
};
```

- [ ] **Adım 3:** `lib/data/defaults.ts` yaz. Mevcut 8 ürünü kuruş cinsinden taşı, `imageUrl` alanlarını demo SVG yollarına bağla:

```ts
import type { CatalogDTO, HeroSlide, Product } from '@/lib/data/types';

const createdAt = '2026-01-01T00:00:00.000Z';

function product(
  id: string, name: string, boxPriceKurus: number, category: Product['category'],
  subCategory: string, boxCount: number, imageUrl: string, discountPercent: number, campaign: boolean,
): Product {
  return { id, name, boxPriceKurus, category, subCategory, boxCount, imageUrl, discountPercent, campaign, createdAt, updatedAt: createdAt };
}

const products: Product[] = [
  product('1', 'Filiz Burgu Makarna 500 gr', 32990, 'Gıda', 'Kuru Gıda', 12, '/demo/products/makarna.svg', 14, true),
  product('2', 'Çaykur Tiryaki Siyah Çay 1 kg', 124900, 'Gıda', 'İçecekler', 5, '/demo/products/cay.svg', 0, true),
  product('3', 'Fairy Limon Bulaşık Deterjanı 650 ml', 60000, 'Temizlik', 'Bulaşık Yıkama', 12, '/demo/products/deterjan.svg', 10, true),
  product('4', 'Miss Arap Sabunlu Sıvı Deterjan 1.5 L', 48240, 'Temizlik', 'Çamaşır Yıkama', 6, '/demo/products/arap-sabunu.svg', 0, false),
  product('5', 'Madame Coco Eau de Parfum 50 ml', 179400, 'Kozmetik', 'Parfüm', 6, '/demo/products/parfum.svg', 17, true),
  product('6', 'Nivea Soft Nemlendirici Krem 200 ml', 107400, 'Kozmetik', 'Cilt Bakımı', 6, '/demo/products/krem.svg', 0, false),
  product('7', 'Duru Duş Jeli Deniz Mineralleri 450 ml', 84000, 'Kişisel Bakım', 'Duş & Banyo', 12, '/demo/products/dus-jeli.svg', 15, true),
  product('8', 'Colgate Üçlü Etki Diş Macunu 100 ml', 118800, 'Kişisel Bakım', 'Ağız & Diş Bakımı', 12, '/demo/products/dis-macunu.svg', 0, false),
];

const heroSlides: HeroSlide[] = [
  {
    id: 'slide-1', sortOrder: 0, badge: 'İŞLETMELERE ÖZEL', title: 'Toptan alışverişin',
    highlightedText: 'yeni ve kolay yolu',
    description: 'Gıda, temizlik, kozmetik ve kişisel bakım ürünlerinde koli bazlı avantajlı fiyatlar.',
    buttonText: 'Kampanyaları İncele', featuredProductId: '1', imageOnly: false, bannerImage: '',
    bannerPositionX: 50, bannerPositionY: 50, bannerZoom: 1,
  },
  {
    id: 'slide-2', sortOrder: 1, badge: 'HAFTANIN FIRSATI', title: 'Kampanyalı ürünlerde',
    highlightedText: 'işletmelere özel fiyat',
    description: 'Seçili ürünlerde avantajlı koli fiyatlarını ve güncel indirimleri kaçırmayın.',
    buttonText: 'Fırsatları Gör', featuredProductId: '5', imageOnly: false, bannerImage: '',
    bannerPositionX: 50, bannerPositionY: 50, bannerZoom: 1,
  },
];

export const defaultCatalog: CatalogDTO = {
  products,
  heroSlides,
  sideProductIds: ['3', '5', '7'],
  sideBanners: [],
  starProductIds: ['1', '3', '5', '7'],
};
```

- [ ] **Adım 4:** Çalıştır ve commit:

```bash
npm test
git add lib/data/types.ts lib/data/defaults.ts tests/defaults.test.ts
git commit -m "feat: define domain types and demo catalog defaults"
```

## Faz 2 — Yerel SQLite veri katmanı

### Görev 5: SQLite bağlantısı, şema ve seed

**Dosyalar:** `lib/data/local/db.ts`, `lib/data/local/schema.ts`, `tests/local-db.test.ts`

- [ ] **Adım 1:** `tests/local-db.test.ts` yaz:

```ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'toptancim-db-'));
  process.env.DATA_DIR = dir;
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});

describe('yerel veritabanı', () => {
  it('şemayı kurar ve demo katalogu seed eder', async () => {
    const { getDb, closeDb } = await import('@/lib/data/local/db');
    const db = getDb();
    expect(db.prepare('select count(*) as c from products').get()).toEqual({ c: 8 });
    expect(db.prepare('select count(*) as c from hero_slides').get()).toEqual({ c: 2 });
    closeDb();
  });

  it('ikinci açılışta yeniden seed etmez', async () => {
    const first = await import('@/lib/data/local/db');
    first.getDb();
    first.closeDb();
    const second = await import('@/lib/data/local/db');
    const db = second.getDb();
    expect(db.prepare('select count(*) as c from products').get()).toEqual({ c: 8 });
    second.closeDb();
  });
});
```

> Not: `getDb` modül seviyesinde singleton tutar. Testte `closeDb()` sonrası tekrar `getDb()` yeni bağlantı açar.

- [ ] **Adım 2:** `lib/data/local/schema.ts` yaz:

```ts
export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  box_price_kurus INTEGER NOT NULL CHECK (box_price_kurus >= 1),
  category TEXT NOT NULL,
  sub_category TEXT NOT NULL,
  box_count INTEGER NOT NULL CHECK (box_count >= 1),
  image_url TEXT NOT NULL DEFAULT '',
  discount_percent INTEGER NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 99),
  campaign INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hero_slides (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL,
  badge TEXT NOT NULL,
  title TEXT NOT NULL,
  highlighted_text TEXT NOT NULL,
  description TEXT NOT NULL,
  button_text TEXT NOT NULL,
  featured_product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  image_only INTEGER NOT NULL DEFAULT 0,
  banner_image TEXT NOT NULL DEFAULT '',
  banner_position_x INTEGER NOT NULL DEFAULT 50,
  banner_position_y INTEGER NOT NULL DEFAULT 50,
  banner_zoom REAL NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS side_banners (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL,
  image_url TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS side_products (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS star_products (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  client_request_id TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  total_kurus INTEGER NOT NULL CHECK (total_kurus >= 0),
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'confirmed', 'shipped', 'cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  box_price_kurus INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_kurus INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category, sub_category);
CREATE INDEX IF NOT EXISTS idx_hero_slides_order ON hero_slides(sort_order);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
`;
```

- [ ] **Adım 3:** `lib/data/local/db.ts` yaz:

```ts
import 'server-only';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { SCHEMA_SQL } from '@/lib/data/local/schema';
import { seedLocalDatabase } from '@/lib/data/local/seed';

let db: Database.Database | null = null;

export function dataDir(): string {
  return path.resolve(process.env.DATA_DIR ?? './data');
}

export function getDb(): Database.Database {
  if (db) return db;
  const dir = dataDir();
  mkdirSync(dir, { recursive: true });
  db = new Database(path.join(dir, 'app.db'));
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA_SQL);
  seedLocalDatabase(db);
  return db;
}

export function closeDb(): void {
  db?.close();
  db = null;
}
```

- [ ] **Adım 4:** `lib/data/local/seed.ts` yaz:

```ts
import type Database from 'better-sqlite3';
import { defaultCatalog } from '@/lib/data/defaults';

export function seedLocalDatabase(db: Database.Database): void {
  const row = db.prepare('select count(*) as count from products').get() as { count: number };
  if (row.count > 0) return;

  const now = new Date().toISOString();
  const insertProduct = db.prepare(`
    insert into products (id, name, box_price_kurus, category, sub_category, box_count,
      image_url, discount_percent, campaign, created_at, updated_at)
    values (@id, @name, @boxPriceKurus, @category, @subCategory, @boxCount,
      @imageUrl, @discountPercent, @campaign, @createdAt, @updatedAt)
  `);
  const insertSlide = db.prepare(`
    insert into hero_slides (id, sort_order, badge, title, highlighted_text, description,
      button_text, featured_product_id, image_only, banner_image, banner_position_x,
      banner_position_y, banner_zoom)
    values (@id, @sortOrder, @badge, @title, @highlightedText, @description,
      @buttonText, @featuredProductId, @imageOnly, @bannerImage, @bannerPositionX,
      @bannerPositionY, @bannerZoom)
  `);

  db.transaction(() => {
    for (const product of defaultCatalog.products) {
      insertProduct.run({
        ...product,
        campaign: product.campaign ? 1 : 0,
        createdAt: product.createdAt ?? now,
        updatedAt: product.updatedAt ?? now,
      });
    }
    for (const slide of defaultCatalog.heroSlides) {
      insertSlide.run({ ...slide, imageOnly: slide.imageOnly ? 1 : 0 });
    }
    const insertSide = db.prepare('insert into side_products (product_id, sort_order) values (?, ?)');
    defaultCatalog.sideProductIds.forEach((id, index) => insertSide.run(id, index));
    const insertStar = db.prepare('insert into star_products (product_id, sort_order) values (?, ?)');
    defaultCatalog.starProductIds.forEach((id, index) => insertStar.run(id, index));
  })();
}
```

- [ ] **Adım 5:** Çalıştır ve commit:

```bash
npm test
git add lib/data/local tests/local-db.test.ts
git commit -m "feat: add local SQLite schema and demo seed"
```

### Görev 6: Repository arayüzü ve LocalRepository

**Dosyalar:** `lib/data/repository.ts`, `lib/data/local/repository.ts`, `lib/data/index.ts`, `tests/local-repository.test.ts`

- [ ] **Adım 1:** `lib/data/repository.ts` yaz:

```ts
import type {
  CatalogDTO, HeroSlideInput, OrderDTO, OrderDraft, OrderStatus, OrderSummaryDTO,
  Product, ProductInput, SideBanner,
} from '@/lib/data/types';

export type UploadInput = {
  bytes: Buffer;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  extension: 'jpg' | 'png' | 'webp';
};

export interface Repository {
  getCatalog(): Promise<CatalogDTO>;

  createProduct(input: ProductInput): Promise<Product>;
  updateProduct(id: string, input: Partial<ProductInput>): Promise<Product>;
  deleteProduct(id: string): Promise<void>;

  replaceHeroSlides(slides: HeroSlideInput[]): Promise<void>;
  replaceSideBanners(banners: Array<{ imageUrl: string }>): Promise<SideBanner[]>;
  setSideProducts(ids: string[]): Promise<void>;
  setStarProducts(ids: string[]): Promise<void>;

  createOrder(draft: OrderDraft): Promise<OrderDTO>;
  listOrders(limit?: number): Promise<OrderSummaryDTO[]>;
  getOrder(id: string): Promise<OrderDTO | null>;
  updateOrderStatus(id: string, status: OrderStatus): Promise<void>;
  findByClientRequestId(clientRequestId: string): Promise<OrderDTO | null>;

  uploadImage(input: UploadInput): Promise<string>;
}
```

- [ ] **Adım 2:** `tests/local-repository.test.ts` yaz:

```ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

let dir: string;
let repo: import('@/lib/data/repository').Repository;

beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'toptancim-repo-'));
  process.env.DATA_DIR = dir;
  const { closeDb } = await import('@/lib/data/local/db');
  closeDb();
  const { createLocalRepository } = await import('@/lib/data/local/repository');
  repo = createLocalRepository();
});

afterEach(async () => {
  const { closeDb } = await import('@/lib/data/local/db');
  closeDb();
  rmSync(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});

describe('LocalRepository', () => {
  it('katalogu döner', async () => {
    const catalog = await repo.getCatalog();
    expect(catalog.products).toHaveLength(8);
    expect(catalog.heroSlides[0].featuredProductId).toBe('1');
  });

  it('ürün ekler, günceller, siler', async () => {
    const created = await repo.createProduct({
      name: 'Test Ürün', boxPriceKurus: 10000, category: 'Gıda', subCategory: 'Kuru Gıda',
      boxCount: 6, imageUrl: '', discountPercent: 0, campaign: false,
    });
    expect(created.id).toBeTruthy();

    const updated = await repo.updateProduct(created.id, { name: 'Test Ürün 2' });
    expect(updated.name).toBe('Test Ürün 2');

    await repo.deleteProduct(created.id);
    const catalog = await repo.getCatalog();
    expect(catalog.products.find((p) => p.id === created.id)).toBeUndefined();
  });

  it('ürün silinince yan/yıldız listelerinden düşer', async () => {
    await repo.deleteProduct('3');
    const catalog = await repo.getCatalog();
    expect(catalog.sideProductIds).not.toContain('3');
    expect(catalog.starProductIds).not.toContain('3');
    expect(catalog.heroSlides.find((s) => s.featuredProductId === '3')).toBeUndefined();
  });

  it('hero slaytlarını sırayla değiştirir', async () => {
    await repo.replaceHeroSlides([
      { badge: 'A', title: 'B', highlightedText: 'C', description: 'D', buttonText: 'E',
        featuredProductId: null, imageOnly: false, bannerImage: '', bannerPositionX: 50,
        bannerPositionY: 50, bannerZoom: 1 },
    ]);
    const catalog = await repo.getCatalog();
    expect(catalog.heroSlides).toHaveLength(1);
    expect(catalog.heroSlides[0].sortOrder).toBe(0);
  });

  it('siparişi kalemleriyle oluşturur ve idempotent davranır', async () => {
    const draft = {
      id: 'order-1', orderNumber: 'RC-260204-AAAA', clientRequestId: 'req-1',
      customerName: 'Ayşe Yılmaz', customerPhone: '905321234567', note: '',
      totalKurus: 56742,
      items: [{ id: 'item-1', productId: '1', productName: 'Makarna', boxPriceKurus: 28371, quantity: 2, lineTotalKurus: 56742 }],
    };
    const created = await repo.createOrder(draft);
    expect(created.items).toHaveLength(1);
    const again = await repo.findByClientRequestId('req-1');
    expect(again?.id).toBe('order-1');
    const orders = await repo.listOrders();
    expect(orders).toHaveLength(1);
    expect(orders[0].itemCount).toBe(1);
  });

  it('sipariş durumunu günceller', async () => {
    await repo.createOrder({
      id: 'order-2', orderNumber: 'RC-260204-BBBB', clientRequestId: 'req-2',
      customerName: 'Ali', customerPhone: '905321234567', note: '', totalKurus: 100,
      items: [{ id: 'i2', productId: null, productName: 'X', boxPriceKurus: 100, quantity: 1, lineTotalKurus: 100 }],
    });
    await repo.updateOrderStatus('order-2', 'shipped');
    const order = await repo.getOrder('order-2');
    expect(order?.status).toBe('shipped');
  });
});
```

- [ ] **Adım 3:** `lib/data/local/repository.ts` yaz. Önemli noktalar:

- Tüm sorgular prepared statement.
- `createProduct`/`updateProduct` `randomUUID()` ile id üretir; `created_at`/`updated_at` ISO string.
- `deleteProduct` transaction içinde önce `hero_slides.featured_product_id` NULL yapar, sonra ürünü siler (FK zaten SET NULL/CASCADE).
- `replaceHeroSlides` transaction: tüm slaytları sil, verilen sırayla ekle.
- `replaceSideBanners` aynı mantık.
- `setSideProducts`/`setStarProducts` transaction: sil + sırayla ekle; olmayan ürün id'lerini `insert or ignore` ile atla.
- `createOrder` transaction: `orders` + `order_items`. `client_request_id` UNIQUE; çakışırsa mevcut siparişi döndür.
- `listOrders` `left join order_items` ile `count` alır, `created_at desc limit ?`.
- `getOrder` önce siparişi, sonra kalemleri okur.
- `uploadImage` `DATA_DIR/uploads` altına `randomUUID().ext` yazar, `/api/media/<file>` döner.

İskelet:

```ts
import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { getDb, dataDir } from '@/lib/data/local/db';
import type { Repository, UploadInput } from '@/lib/data/repository';
import type {
  CatalogDTO, HeroSlide, HeroSlideInput, OrderDTO, OrderDraft, OrderItemDTO,
  OrderStatus, OrderSummaryDTO, Product, ProductInput, SideBanner,
} from '@/lib/data/types';

type ProductRow = {
  id: string; name: string; box_price_kurus: number; category: string; sub_category: string;
  box_count: number; image_url: string; discount_percent: number; campaign: number;
  created_at: string; updated_at: string;
};

function toProduct(row: ProductRow): Product {
  return {
    id: row.id, name: row.name, boxPriceKurus: row.box_price_kurus,
    category: row.category as Product['category'], subCategory: row.sub_category,
    boxCount: row.box_count, imageUrl: row.image_url,
    discountPercent: row.discount_percent, campaign: row.campaign === 1,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

export function createLocalRepository(): Repository {
  // Her metot çağrısında `const db = getDb();` kullan.
  // Böylece testlerde closeDb() sonrası yeniden açılan bağlantı kullanılır.
  // ... metotlar
}
```

- [ ] **Adım 4:** `lib/data/index.ts` yaz:

```ts
import 'server-only';
import type { Repository } from '@/lib/data/repository';

let repository: Repository | null = null;

export async function getRepository(): Promise<Repository> {
  if (repository) return repository;
  const provider = process.env.DATA_PROVIDER ?? 'local';
  if (provider === 'local') {
    const { createLocalRepository } = await import('@/lib/data/local/repository');
    repository = createLocalRepository();
  } else if (provider === 'supabase') {
    const { createSupabaseRepository } = await import('@/lib/data/supabase/repository');
    repository = createSupabaseRepository();
  } else {
    throw new Error(`Bilinmeyen DATA_PROVIDER: ${provider}`);
  }
  return repository;
}
```

> Supabase modülü 15. göreve kadar yok. Bu görevde `lib/data/supabase/repository.ts` yerine geçici bir stub koyma; `getRepository` yalnızca `local` dalını içersin, Supabase dalını 15. görevde ekle.

- [ ] **Adım 5:** Çalıştır ve commit:

```bash
npm test
git add lib/data/repository.ts lib/data/local/repository.ts lib/data/index.ts tests/local-repository.test.ts
git commit -m "feat: implement local SQLite repository"
```

### Görev 7: Repository contract testleri

**Dosyalar:** `tests/contract/repository-contract.ts`, `tests/local-contract.test.ts`, `tests/supabase-contract.test.ts`

- [ ] **Adım 1:** `tests/contract/repository-contract.ts` yaz. Aynı davranış setini her adaptöre uygular:

```ts
import { describe, expect, it } from 'vitest';
import type { Repository } from '@/lib/data/repository';

export function runRepositoryContract(name: string, makeRepo: () => Promise<Repository> | Repository) {
  describe(`${name} repository sözleşmesi`, () => {
    it('katalogda ürünleri ve sıralı hero slaytlarını döner', async () => {
      const repo = await makeRepo();
      const catalog = await repo.getCatalog();
      expect(catalog.products.length).toBeGreaterThan(0);
      const orders = catalog.heroSlides.map((s) => s.sortOrder);
      expect(orders).toEqual([...orders].sort((a, b) => a - b));
    });

    it('geçersiz ürünü reddeder', async () => {
      const repo = await makeRepo();
      await expect(repo.createProduct({
        name: '', boxPriceKurus: 0, category: 'Gıda', subCategory: '',
        boxCount: 0, imageUrl: '', discountPercent: 0, campaign: false,
      })).rejects.toThrow();
    });

    it('aynı clientRequestId ikinci sipariş yaratmaz', async () => {
      const repo = await makeRepo();
      const draft = {
        id: crypto.randomUUID(), orderNumber: `RC-TEST-${crypto.randomUUID().slice(0, 4)}`,
        clientRequestId: crypto.randomUUID(), customerName: 'Test', customerPhone: '905321234567',
        note: '', totalKurus: 1000,
        items: [{ id: crypto.randomUUID(), productId: null, productName: 'X', boxPriceKurus: 1000, quantity: 1, lineTotalKurus: 1000 }],
      };
      const first = await repo.createOrder(draft);
      const second = await repo.createOrder({ ...draft, id: crypto.randomUUID(), orderNumber: `RC-TEST-${crypto.randomUUID().slice(0, 4)}` });
      expect(second.id).toBe(first.id);
    });
  });
}
```

- [ ] **Adım 2:** `tests/local-contract.test.ts`:

```ts
import { afterEach, beforeEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runRepositoryContract } from './contract/repository-contract';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'toptancim-contract-'));
  process.env.DATA_DIR = dir;
});

afterEach(async () => {
  const { closeDb } = await import('@/lib/data/local/db');
  closeDb();
  rmSync(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});

runRepositoryContract('local', async () => {
  const { closeDb } = await import('@/lib/data/local/db');
  closeDb();
  const { createLocalRepository } = await import('@/lib/data/local/repository');
  return createLocalRepository();
});
```

- [ ] **Adım 3:** `tests/supabase-contract.test.ts`:

```ts
import { describe } from 'vitest';
import { runRepositoryContract } from './contract/repository-contract';

const enabled = Boolean(process.env.TEST_SUPABASE_URL && process.env.TEST_SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!enabled)('supabase', () => {
  // 15. görevden sonra doldurulacak:
  // runRepositoryContract('supabase', async () => { ... });
});
```

- [ ] **Adım 4:** Çalıştır ve commit:

```bash
npm test
git add tests/contract tests/local-contract.test.ts tests/supabase-contract.test.ts
git commit -m "test: add shared repository contract suite"
```

## Faz 3 — Admin kimliği ve gizli yol

### Görev 8: Şifre, oturum ve rate limit çekirdeği

**Dosyalar:** `lib/auth/password.ts`, `lib/auth/session.ts`, `lib/auth/rate-limit.ts`, `scripts/hash-admin-password.mjs`, `tests/auth.test.ts`

- [ ] **Adım 1:** `tests/auth.test.ts` yaz:

```ts
import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { createSessionToken, verifySessionToken } from '@/lib/auth/session';
import { checkRateLimit, resetRateLimit } from '@/lib/auth/rate-limit';

const secret = 'test-secret-test-secret-test-secret-32';

describe('şifre', () => {
  it('hash üretir ve doğrular', async () => {
    const hash = await hashPassword('güçlü-şifre');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('güçlü-şifre', hash)).toBe(true);
    expect(await verifyPassword('yanlış', hash)).toBe(false);
  });

  it('bozuk hash ile hata vermez, false döner', async () => {
    expect(await verifyPassword('x', 'bozuk')).toBe(false);
  });
});

describe('oturum', () => {
  it('imzalı token üretir ve doğrular', () => {
    const token = createSessionToken(secret, Date.now());
    expect(verifySessionToken(token, secret, Date.now())).toBe(true);
  });

  it('yanlış secret ve süresi geçmiş token reddedilir', () => {
    const token = createSessionToken(secret, Date.now());
    expect(verifySessionToken(token, 'başka-bir-secret-32-karakter-uzun', Date.now())).toBe(false);
    expect(verifySessionToken(token, secret, Date.now() + 13 * 60 * 60 * 1000)).toBe(false);
  });

  it('boş veya bozuk token reddedilir', () => {
    expect(verifySessionToken(undefined, secret)).toBe(false);
    expect(verifySessionToken('a.b.c', secret)).toBe(false);
  });
});

describe('rate limit', () => {
  it('5 denemeden sonra engeller, süre dolunca açar', () => {
    resetRateLimit('ip-1');
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(checkRateLimit('ip-1', now).allowed).toBe(true);
    }
    const blocked = checkRateLimit('ip-1', now);
    expect(blocked.allowed).toBe(false);
    expect(checkRateLimit('ip-1', now + 15 * 60 * 1000).allowed).toBe(true);
  });
});
```

- [ ] **Adım 2:** `lib/auth/password.ts` yaz:

```ts
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 8) throw new Error('Şifre en az 8 karakter olmalı');
  const salt = randomBytes(16).toString('base64url');
  const derived = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
  return `scrypt$${salt}$${derived.toString('base64url')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [scheme, salt, hash] = stored.split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const expected = Buffer.from(hash, 'base64url');
    if (expected.length !== KEY_LENGTH) return false;
    const derived = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
```

- [ ] **Adım 3:** `lib/auth/session.ts` yaz:

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'toptancim_admin';
export const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;

type SessionPayload = { v: 1; sub: 'admin'; iat: number; exp: number };

function sign(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function createSessionToken(secret: string, now = Date.now()): string {
  if (secret.length < 32) throw new Error('AUTH_SECRET en az 32 karakter olmalı');
  const payload: SessionPayload = {
    v: 1,
    sub: 'admin',
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${encoded}.${sign(encoded, secret)}`;
}

export function verifySessionToken(token: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token || secret.length < 32) return false;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return false;
  const expected = sign(encoded, secret);
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length) return false;
  if (!timingSafeEqual(actualBuffer, expectedBuffer)) return false;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (payload.v !== 1 || payload.sub !== 'admin') return false;
    return payload.exp * 1000 > now;
  } catch {
    return false;
  }
}
```

- [ ] **Adım 4:** `lib/auth/rate-limit.ts` yaz:

```ts
type Entry = { count: number; resetAt: number };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const entries = new Map<string, Entry>();

export function checkRateLimit(key: string, now = Date.now()): { allowed: boolean; retryAfterMs: number } {
  const entry = entries.get(key);
  if (!entry || entry.resetAt <= now) {
    entries.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterMs: 0 };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return { allowed: false, retryAfterMs: entry.resetAt - now };
  }
  entry.count += 1;
  return { allowed: true, retryAfterMs: 0 };
}

export function resetRateLimit(key: string): void {
  entries.delete(key);
}
```

- [ ] **Adım 5:** `scripts/hash-admin-password.mjs` yaz:

```js
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const password = process.argv[2];

if (!password || password.length < 8) {
  console.error('Kullanım: npm run admin:hash -- "en-az-8-karakterli-şifre"');
  process.exit(1);
}

const salt = randomBytes(16).toString('base64url');
const derived = await scrypt(password, salt, 64);
console.log(`scrypt$${salt}$${Buffer.from(derived).toString('base64url')}`);
```

- [ ] **Adım 6:** Çalıştır ve commit:

```bash
npm test
npm run admin:hash -- "test-sifre-123"
git add lib/auth scripts/hash-admin-password.mjs tests/auth.test.ts
git commit -m "feat: add password hashing, signed sessions and login rate limit"
```

### Görev 9: Admin yolu ve proxy kararı

**Dosyalar:** `lib/admin-path.ts`, `lib/admin-route.ts`, `proxy.ts`, `tests/admin-route.test.ts`

- [ ] **Adım 1:** `tests/admin-route.test.ts` yaz:

```ts
import { describe, expect, it } from 'vitest';
import { decideAdminRoute } from '@/lib/admin-route';
import { validateAdminPath } from '@/lib/admin-path';

const adminPath = '/yonetim';

describe('admin yolu doğrulama', () => {
  it('geçerli yolları kabul eder', () => {
    expect(validateAdminPath('/yonetim')).toBe('/yonetim');
    expect(validateAdminPath('/tedarikci-8f3a')).toBe('/tedarikci-8f3a');
  });

  it('geçersiz ve rezerve yolları reddeder', () => {
    expect(() => validateAdminPath('/')).toThrow();
    expect(() => validateAdminPath('/sepet')).toThrow();
    expect(() => validateAdminPath('/api')).toThrow();
    expect(() => validateAdminPath('/admin')).toThrow();
    expect(() => validateAdminPath('yonetim')).toThrow();
    expect(() => validateAdminPath('/Yonetim')).toThrow();
    expect(() => validateAdminPath('/yonetim/')).toThrow();
  });
});

describe('admin rota kararı', () => {
  it('public yolu geçirir', () => {
    expect(decideAdminRoute({ pathname: '/', hasSession: false, adminPath })).toEqual({ type: 'next' });
  });

  it('giriş sayfasını login rotasına rewrite eder', () => {
    expect(decideAdminRoute({ pathname: '/yonetim/giris', hasSession: false, adminPath }))
      .toEqual({ type: 'rewrite', pathname: '/admin/login' });
  });

  it('oturum yoksa admin yolunu girişe yönlendirir', () => {
    expect(decideAdminRoute({ pathname: '/yonetim', hasSession: false, adminPath }))
      .toEqual({ type: 'redirect', location: '/yonetim/giris' });
    expect(decideAdminRoute({ pathname: '/yonetim/urunler', hasSession: false, adminPath }))
      .toEqual({ type: 'redirect', location: '/yonetim/giris' });
  });

  it('oturum varsa admin yolunu /admin altına rewrite eder', () => {
    expect(decideAdminRoute({ pathname: '/yonetim', hasSession: true, adminPath }))
      .toEqual({ type: 'rewrite', pathname: '/admin' });
    expect(decideAdminRoute({ pathname: '/yonetim/siparisler', hasSession: true, adminPath }))
      .toEqual({ type: 'rewrite', pathname: '/admin/siparisler' });
  });

  it('doğrudan /admin isteğini 404 yapar', () => {
    expect(decideAdminRoute({ pathname: '/admin', hasSession: true, adminPath }))
      .toEqual({ type: 'notFound' });
    expect(decideAdminRoute({ pathname: '/admin/login', hasSession: false, adminPath }))
      .toEqual({ type: 'notFound' });
  });
});
```

- [ ] **Adım 2:** `lib/admin-path.ts` yaz:

```ts
const RESERVED = new Set(['/', '/sepet', '/api', '/admin', '/_next', '/demo']);

export function validateAdminPath(value: string): string {
  if (!value.startsWith('/')) throw new Error('ADMIN_PATH / ile başlamalı');
  if (value.length < 2 || value.length > 64) throw new Error('ADMIN_PATH uzunluğu geçersiz');
  if (value.endsWith('/')) throw new Error('ADMIN_PATH sonunda / olmamalı');
  if (!/^\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    throw new Error('ADMIN_PATH yalnızca küçük harf, rakam ve tire içermeli');
  }
  if (RESERVED.has(value)) throw new Error('ADMIN_PATH rezerve bir yol');
  return value;
}

export function getAdminPath(): string {
  return validateAdminPath(process.env.ADMIN_PATH ?? '/yonetim');
}
```

- [ ] **Adım 3:** `lib/admin-route.ts` yaz:

```ts
export type AdminRouteDecision =
  | { type: 'next' }
  | { type: 'rewrite'; pathname: string }
  | { type: 'redirect'; location: string }
  | { type: 'notFound' };

type Input = { pathname: string; hasSession: boolean; adminPath: string };

export function decideAdminRoute({ pathname, hasSession, adminPath }: Input): AdminRouteDecision {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return { type: 'notFound' };
  }

  const loginPath = `${adminPath}/giris`;
  if (pathname === loginPath) {
    return { type: 'rewrite', pathname: '/admin/login' };
  }

  if (pathname === adminPath) {
    if (!hasSession) return { type: 'redirect', location: loginPath };
    return { type: 'rewrite', pathname: '/admin' };
  }

  if (pathname.startsWith(`${adminPath}/`)) {
    if (!hasSession) return { type: 'redirect', location: loginPath };
    return { type: 'rewrite', pathname: `/admin${pathname.slice(adminPath.length)}` };
  }

  return { type: 'next' };
}
```

- [ ] **Adım 4:** `proxy.ts` yaz:

```ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getAdminPath } from '@/lib/admin-path';
import { decideAdminRoute } from '@/lib/admin-route';
import { ADMIN_COOKIE, verifySessionToken } from '@/lib/auth/session';

export function proxy(request: NextRequest) {
  const adminPath = getAdminPath();
  const secret = process.env.AUTH_SECRET ?? '';
  const hasSession = verifySessionToken(request.cookies.get(ADMIN_COOKIE)?.value, secret);
  const decision = decideAdminRoute({
    pathname: request.nextUrl.pathname,
    hasSession,
    adminPath,
  });

  if (decision.type === 'notFound') {
    return new NextResponse('Not Found', { status: 404 });
  }

  if (decision.type === 'redirect') {
    const url = request.nextUrl.clone();
    url.pathname = decision.location;
    return NextResponse.redirect(url);
  }

  if (decision.type === 'rewrite') {
    const url = request.nextUrl.clone();
    url.pathname = decision.pathname;
    const response = NextResponse.rewrite(url);
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|demo/|api/media/).*)'],
};
```

- [ ] **Adım 5:** `app/admin/login` henüz yok; proxy `/yonetim/giris` isteğini `/admin/login`'e rewrite eder ve 404 döner. Bu normaldir; 10. görevde sayfa eklenecek.

- [ ] **Adım 6:** Çalıştır ve commit:

```bash
npm test
git add lib/admin-path.ts lib/admin-route.ts proxy.ts tests/admin-route.test.ts
git commit -m "feat: add configurable hidden admin path and proxy routing"
```

### Görev 10: Giriş sayfası ve korumalı admin layout

**Dosyalar:** `app/admin/layout.tsx`, `app/admin/login/page.tsx`, `app/admin/login/LoginForm.tsx`, `app/admin/login/actions.ts`, `lib/auth/require-admin.ts`, `app/admin/(protected)/layout.tsx`, `app/admin/(protected)/page.tsx`

- [ ] **Adım 1:** `lib/auth/require-admin.ts` yaz:

```ts
import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAdminPath } from '@/lib/admin-path';
import { ADMIN_COOKIE, verifySessionToken } from '@/lib/auth/session';

export async function hasAdminSession(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE)?.value, process.env.AUTH_SECRET ?? '');
}

export async function requireAdmin(): Promise<void> {
  if (!(await hasAdminSession())) {
    redirect(`${getAdminPath()}/giris`);
  }
}
```

- [ ] **Adım 2:** `app/admin/layout.tsx` yaz:

```tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Yönetim — Toptancım',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
```

- [ ] **Adım 3:** `app/admin/login/actions.ts` yaz:

```ts
'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAdminPath } from '@/lib/admin-path';
import { verifyPassword } from '@/lib/auth/password';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import { ADMIN_COOKIE, SESSION_MAX_AGE_SECONDS, createSessionToken } from '@/lib/auth/session';

export type LoginState = { error?: string };

function clientKey(forwardedFor: string | null): string {
  return forwardedFor?.split(',')[0]?.trim() || 'unknown';
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const requestHeaders = await headers();
  const key = clientKey(requestHeaders.get('x-forwarded-for'));
  const limit = checkRateLimit(key);
  if (!limit.allowed) {
    return { error: 'Çok fazla deneme. Lütfen 15 dakika sonra tekrar deneyin.' };
  }

  const password = String(formData.get('password') ?? '');
  const hash = process.env.ADMIN_PASSWORD_HASH ?? '';
  const secret = process.env.AUTH_SECRET ?? '';

  if (!hash || secret.length < 32) {
    return { error: 'Sunucu yapılandırması eksik. Yöneticiye başvurun.' };
  }

  const valid = await verifyPassword(password, hash);
  if (!valid) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return { error: 'Şifre hatalı.' };
  }

  const store = await cookies();
  store.set(ADMIN_COOKIE, createSessionToken(secret), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.ADMIN_COOKIE_SECURE === 'true',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  redirect(getAdminPath());
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.ADMIN_COOKIE_SECURE === 'true',
    path: '/',
    maxAge: 0,
  });
  redirect(`${getAdminPath()}/giris`);
}
```

- [ ] **Adım 4:** `app/admin/login/LoginForm.tsx` yaz:

```tsx
'use client';

import { useActionState } from 'react';
import { loginAction, type LoginState } from './actions';

const initialState: LoginState = {};

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initialState);

  return (
    <form action={action} className="mx-auto w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow-xl">
      <div>
        <h1 className="text-xl font-black text-slate-900">Yönetim Girişi</h1>
        <p className="mt-1 text-sm text-slate-500">Devam etmek için yönetici şifresini girin.</p>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-700">Şifre</span>
        <input name="password" type="password" required autoFocus className="input" />
      </label>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-xl bg-[#f5b800] px-4 py-3 font-bold text-[#17213a] disabled:opacity-60">
        {pending ? 'Giriş yapılıyor…' : 'Giriş Yap'}
      </button>
    </form>
  );
}
```

- [ ] **Adım 5:** `app/admin/login/page.tsx` yaz:

```tsx
import { redirect } from 'next/navigation';
import { getAdminPath } from '@/lib/admin-path';
import { hasAdminSession } from '@/lib/auth/require-admin';
import LoginForm from './LoginForm';

export default async function LoginPage() {
  if (await hasAdminSession()) redirect(getAdminPath());
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-6">
      <LoginForm />
    </main>
  );
}
```

- [ ] **Adım 6:** `app/admin/(protected)/layout.tsx` yaz:

```tsx
import { requireAdmin } from '@/lib/auth/require-admin';

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return children;
}
```

- [ ] **Adım 7:** `app/admin/(protected)/page.tsx` geçici olarak:

```tsx
import { logoutAction } from '@/app/admin/login/actions';

export default function AdminHomePage() {
  return (
    <main className="min-h-screen bg-slate-100 p-8">
      <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow">
        <h1 className="text-2xl font-black">Yönetim Paneli</h1>
        <p className="mt-2 text-slate-600">Giriş başarılı. Panel 13. görevde doldurulacak.</p>
        <form action={logoutAction} className="mt-6">
          <button className="rounded-xl border px-4 py-2 font-semibold">Çıkış Yap</button>
        </form>
      </div>
    </main>
  );
}
```

- [ ] **Adım 8:** `.env` oluştur (commit etme):

```dotenv
DATA_PROVIDER=local
DATA_DIR=./data
ADMIN_PATH=/yonetim
AUTH_SECRET=<32+ karakter>
ADMIN_PASSWORD_HASH=<npm run admin:hash çıktısı>
ADMIN_COOKIE_SECURE=false
WHATSAPP_NUMBER=905555555555
```

- [ ] **Adım 9:** Manuel doğrula: `npm run dev`, `/yonetim` → `/yonetim/giris`; doğru şifre → panel; `/admin` → 404; yanlış şifre → hata.

- [ ] **Adım 10:** Commit:

```bash
git add app/admin lib/auth/require-admin.ts
git commit -m "feat: add single-password admin login and protected layout"
```

## Faz 4 — Sunucu taraflı mağaza ve sepet

### Görev 11: Mağazayı server component'e taşı

**Dosyalar:** `app/page.tsx`, `app/components/storefront/Storefront.tsx`, `app/store/cartStore.ts`, `tests/storefront.test.ts` (gerekmiyorsa yalnızca tip kontrolü)

- [ ] **Adım 1:** `app/store/cartStore.ts` dosyasını yeni ürün şekline göre değiştir:

```ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type CartItem = {
  productId: string;
  name: string;
  boxPriceKurus: number;
  discountPercent: number;
  imageUrl: string;
  boxCount: number;
  quantity: number;
};

type CartState = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'quantity'>) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
};

export const useCartStore = create<CartState>()(persist((set) => ({
  items: [],
  addItem: (newItem) => set((state) => {
    const existing = state.items.find((item) => item.productId === newItem.productId);
    if (existing) {
      return { items: state.items.map((item) => item.productId === newItem.productId
        ? { ...item, quantity: item.quantity + 1 } : item) };
    }
    return { items: [...state.items, { ...newItem, quantity: 1 }] };
  }),
  updateQuantity: (productId, quantity) => set((state) => ({
    items: quantity <= 0
      ? state.items.filter((item) => item.productId !== productId)
      : state.items.map((item) => item.productId === productId ? { ...item, quantity } : item),
  })),
  removeItem: (productId) => set((state) => ({
    items: state.items.filter((item) => item.productId !== productId),
  })),
  clearCart: () => set({ items: [] }),
}), {
  name: 'toptantr-cart',
  version: 2,
  migrate: (persisted) => {
    const old = persisted as { items?: Array<{ id: string; name: string; price: number; quantity: number }> } | undefined;
    return {
      items: (old?.items ?? []).map((item) => ({
        productId: item.id,
        name: item.name,
        boxPriceKurus: Math.round(item.price * 100),
        discountPercent: 0,
        imageUrl: '',
        boxCount: 1,
        quantity: item.quantity,
      })),
    };
  },
  skipHydration: true,
}));
```

- [ ] **Adım 2:** `app/page.tsx` dosyasını tamamen değiştir:

```tsx
import { getRepository } from '@/lib/data';
import Storefront from '@/app/components/storefront/Storefront';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const catalog = await getRepository().getCatalog();
  return <Storefront catalog={catalog} />;
}
```

- [ ] **Adım 3:** Eski `app/page.tsx` içeriğini `app/components/storefront/Storefront.tsx` dosyasına taşı ve şu değişiklikleri yap:

- Dosya başına `'use client';` ve `/* eslint-disable @next/next/no-img-element */` ekle.
- `Home` yerine `export default function Storefront({ catalog }: { catalog: CatalogDTO })` kullan.
- `useCatalogStore` importlarını ve `useCatalogStore.persist.rehydrate()` çağrısını kaldır.
- Ürün/hero/yan/yıldız verilerini `catalog` prop'undan al:
  ```ts
  const { products, heroSlides, sideProductIds, sideBanners, starProductIds } = catalog;
  ```
- `CATEGORIES` ve `Category` importunu `@/lib/data/categories` üzerinden yap.
- `Product` tipini `@/lib/data/types` üzerinden al.
- `money.format(...)` yerine `formatTRY(...)` kullan (`@/lib/money`).
- `discountedPrice(product)` yerine `discountedBoxPriceKurus(product.boxPriceKurus, product.discountPercent)` kullan.
- `product.price` yerine `product.boxPriceKurus`, `product.discount` yerine `product.discountPercent` kullan.
- Birim adet fiyatını `Math.round(discountedBoxPriceKurus(...) / product.boxCount)` ile hesapla ve `formatTRY` ile göster.
- `addToCart`:
  ```ts
  const addToCart = (product: Product) => {
    addItem({
      productId: product.id,
      name: product.name,
      boxPriceKurus: product.boxPriceKurus,
      discountPercent: product.discountPercent,
      imageUrl: product.imageUrl,
      boxCount: product.boxCount,
    });
    setToast(product.name);
    window.setTimeout(() => setToast(''), 2200);
  };
  ```
- `useEffect` içinde yalnızca `void useCartStore.persist.rehydrate();` kalsın.
- `totalItems` hesabı aynı kalsın (quantity artık koli adedi).
- Üst bardaki `<Link href="/admin">Yönetim Paneli</Link>` satırını **tamamen kaldır**.
- `aria-label="Rıfat Center ana sayfa"` → `aria-label="Toptancım ana sayfa"`.
- Etiketleri düzelt:
  - Yıldız ürün kartında `Koli:` satırı kalsın; ` / Adet` etiketi ` / Adet (koli içi)` olsun.
  - Ürün kartında `Koli içi X adet` kalsın; `Koli fiyatı:` satırı vurgulu olsun.
  - Yan ürün kartında `/ Adet` ve `Koli:` aynı şekilde kalsın.
- `heroSlides` boşsa `slide` undefined olabilir; mevcut `slide?.` kullanımı korunur.
- `sideBanners` tipi `SideBanner[]`; `imageUrl` aynı kalır.
- `featured` bulunamazsa hero görseli gösterilmez; mevcut davranış korunur.

- [ ] **Adım 4:** `app/store/catalogStore.ts` dosyasını **henüz silme**; admin paneli 13. göreve kadar bu dosyayı kullanıyor. Mağaza artık bu store'u import etmiyor.

- [ ] **Adım 5:** Çalıştır:

```bash
npm run typecheck
npm test
npm run dev
```

Ana sayfada ürünlerin sunucudan geldiğini, admin linkinin olmadığını, sepete eklemenin çalıştığını doğrula.

- [ ] **Adım 6:** Commit:

```bash
git add app/page.tsx app/components/storefront app/store/cartStore.ts
git commit -m "feat: render storefront from server-side catalog"
```

### Görev 12: Sepet teklifi ve formatlı fiyatlar

**Dosyalar:** `app/sepet/actions.ts`, `app/sepet/page.tsx`, `tests/cart-quote.test.ts`

- [ ] **Adım 1:** `tests/cart-quote.test.ts` yaz:

```ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'toptancim-quote-'));
  process.env.DATA_DIR = dir;
});

afterEach(async () => {
  const { closeDb } = await import('@/lib/data/local/db');
  closeDb();
  rmSync(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});

describe('sepet teklifi', () => {
  it('güncel fiyat ve toplamı döner', async () => {
    const { quoteCartAction } = await import('@/app/sepet/actions');
    const quote = await quoteCartAction([{ productId: '1', quantity: 2 }]);
    expect(quote.lines).toHaveLength(1);
    expect(quote.lines[0].lineTotalKurus).toBe(56742);
    expect(quote.totalKurus).toBe(56742);
  });

  it('silinmiş ürünü missing olarak döner', async () => {
    const { quoteCartAction } = await import('@/app/sepet/actions');
    const quote = await quoteCartAction([{ productId: 'yok', quantity: 1 }]);
    expect(quote.missingProductIds).toEqual(['yok']);
    expect(quote.totalKurus).toBe(0);
  });

  it('geçersiz adedi reddeder', async () => {
    const { quoteCartAction } = await import('@/app/sepet/actions');
    await expect(quoteCartAction([{ productId: '1', quantity: 0 }])).rejects.toThrow();
  });
});
```

- [ ] **Adım 2:** `app/sepet/actions.ts` yaz:

```ts
'use server';

import { z } from 'zod';
import { getRepository } from '@/lib/data';
import type { CartQuote } from '@/lib/data/types';
import { discountedBoxPriceKurus } from '@/lib/money';

const quoteInputSchema = z.array(z.object({
  productId: z.string().min(1).max(100),
  quantity: z.number().int().min(1).max(999),
})).max(100);

export async function quoteCartAction(raw: unknown): Promise<CartQuote> {
  const items = quoteInputSchema.parse(raw);
  const catalog = await getRepository().getCatalog();
  const products = new Map(catalog.products.map((product) => [product.id, product]));

  const lines: CartQuote['lines'] = [];
  const missingProductIds: string[] = [];
  let totalKurus = 0;

  for (const item of items) {
    const product = products.get(item.productId);
    if (!product) {
      missingProductIds.push(item.productId);
      continue;
    }
    const unit = discountedBoxPriceKurus(product.boxPriceKurus, product.discountPercent);
    const lineTotalKurus = unit * item.quantity;
    totalKurus += lineTotalKurus;
    lines.push({
      productId: product.id,
      name: product.name,
      imageUrl: product.imageUrl,
      boxPriceKurus: product.boxPriceKurus,
      discountPercent: product.discountPercent,
      boxCount: product.boxCount,
      quantity: item.quantity,
      lineTotalKurus,
    });
  }

  return { lines, missingProductIds, totalKurus };
}
```

- [ ] **Adım 3:** `app/sepet/page.tsx` dosyasını yeniden yaz:

- `'use client';` kalsın.
- `useCartStore` yeni alanlarla: `items`, `updateQuantity`, `removeItem`, `clearCart`.
- `useEffect` ile `void useCartStore.persist.rehydrate();`.
- `const [quote, setQuote] = useState<CartQuote | null>(null);`
- `useEffect(() => { if (!items.length) { setQuote(null); return; } void quoteCartAction(items.map(({ productId, quantity }) => ({ productId, quantity }))).then(setQuote).catch(() => setQuote(null)); }, [items]);`
- `const totalKurus = quote?.totalKurus ?? items.reduce((sum, item) => sum + discountedBoxPriceKurus(item.boxPriceKurus, item.discountPercent) * item.quantity, 0);`
- Başlık rozetinde `{items.length} ürün • Toplam {formatTRY(totalKurus)}`.
- Her satırda:
  - `key={item.productId}`
  - `updateQuantity(item.productId, ...)`, `removeItem(item.productId)`
  - `Koli fiyatı: {formatTRY(discountedBoxPriceKurus(item.boxPriceKurus, item.discountPercent))}`
  - `{item.quantity} koli`
  - `Ara toplam: {formatTRY(discountedBoxPriceKurus(item.boxPriceKurus, item.discountPercent) * item.quantity)}`
- `quote?.missingProductIds.length` varsa kırmızı uyarı göster: "Bazı ürünler artık satışta değil. Kaldırıp devam edin."
- `clearCart` butonu aynı kalsın.
- WhatsApp butonu bu görevde **kaldırılır**; yerine 14. görevde checkout formu gelecek. Geçici olarak "Sipariş formu yakında" metni koyma; butonu tamamen kaldır ve aside'da yalnızca özet + "Sipariş bilgileri 14. görevde eklenecek" yazısı bırak.
- `aria-label="Rıfat Center ana sayfa"` → `"Toptancım ana sayfa"`.
- `money` yerine `formatTRY`.

- [ ] **Adım 4:** Çalıştır ve manuel doğrula:

```bash
npm run typecheck
npm test
npm run dev
```

Sepete ürün ekle, sepet sayfasında `₺283,71` gibi formatlı fiyat ve doğru toplam gör.

- [ ] **Adım 5:** Commit:

```bash
git add app/sepet/actions.ts app/sepet/page.tsx tests/cart-quote.test.ts
git commit -m "feat: quote cart prices on the server and format currency"
```

## Faz 5 — Admin paneli ve siparişler

### Görev 13: Sunucu taraflı admin paneli, ürün CRUD ve görsel yükleme

**Dosyalar:** `app/admin/actions.ts`, `app/admin/(protected)/page.tsx`, `app/components/admin/AdminPanel.tsx`, `app/components/admin/ProductRow.tsx`, `app/components/admin/HeroManager.tsx`, `app/components/admin/SideManager.tsx`, `app/components/admin/StarManager.tsx`, `app/api/media/[...path]/route.ts`, `lib/uploads.ts`, `tests/upload.test.ts`

- [ ] **Adım 1:** `lib/uploads.ts` yaz (magic bytes doğrulaması):

```ts
export type DetectedImage = { contentType: 'image/jpeg' | 'image/png' | 'image/webp'; extension: 'jpg' | 'png' | 'webp' };

export function detectImage(bytes: Buffer): DetectedImage | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { contentType: 'image/jpeg', extension: 'jpg' };
  }
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { contentType: 'image/png', extension: 'png' };
  }
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { contentType: 'image/webp', extension: 'webp' };
  }
  return null;
}
```

- [ ] **Adım 2:** `tests/upload.test.ts` yaz:

```ts
import { describe, expect, it } from 'vitest';
import { detectImage } from '@/lib/uploads';

describe('görsel doğrulama', () => {
  it('JPEG, PNG ve WebP tanır', () => {
    expect(detectImage(Buffer.from([0xff, 0xd8, 0xff, 0x00]))?.extension).toBe('jpg');
    expect(detectImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.extension).toBe('png');
    expect(detectImage(Buffer.from('RIFF0000WEBP', 'ascii'))?.extension).toBe('webp');
  });

  it('SVG ve metni reddeder', () => {
    expect(detectImage(Buffer.from('<svg></svg>'))).toBeNull();
    expect(detectImage(Buffer.from('hello'))).toBeNull();
  });
});
```

- [ ] **Adım 3:** `app/admin/actions.ts` yaz. Tüm action'lar `await requireAdmin()` ile başlar:

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { randomUUID } from 'node:crypto';
import { getRepository } from '@/lib/data';
import { requireAdmin } from '@/lib/auth/require-admin';
import { detectImage } from '@/lib/uploads';
import { heroSlideInputSchema, productInputSchema } from '@/lib/validation';
import { z } from 'zod';

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function fail(error: unknown): { ok: false; error: string } {
  return { ok: false, error: error instanceof Error ? error.message : 'İşlem başarısız' };
}

function refresh(): void {
  revalidatePath('/');
  revalidatePath('/admin');
}

export async function createProductAction(input: unknown) {
  await requireAdmin();
  try {
    const data = productInputSchema.parse(input);
    const product = await (await getRepository()).createProduct(data);
    refresh();
    return { ok: true as const, data: product };
  } catch (error) { return fail(error); }
}

export async function updateProductAction(id: string, input: unknown) {
  await requireAdmin();
  try {
    const data = productInputSchema.partial().parse(input);
    const product = await (await getRepository()).updateProduct(id, data);
    refresh();
    return { ok: true as const, data: product };
  } catch (error) { return fail(error); }
}

export async function deleteProductAction(id: string) {
  await requireAdmin();
  try {
    await (await getRepository()).deleteProduct(id);
    refresh();
    return { ok: true as const, data: undefined };
  } catch (error) { return fail(error); }
}

export async function replaceHeroSlidesAction(input: unknown) {
  await requireAdmin();
  try {
    const slides = z.array(heroSlideInputSchema).min(1).max(20).parse(input);
    await (await getRepository()).replaceHeroSlides(slides);
    refresh();
    return { ok: true as const, data: undefined };
  } catch (error) { return fail(error); }
}

export async function replaceSideBannersAction(input: unknown) {
  await requireAdmin();
  try {
    const banners = z.array(z.object({ imageUrl: z.string().min(1).max(2000) })).max(20).parse(input);
    const saved = await (await getRepository()).replaceSideBanners(banners);
    refresh();
    return { ok: true as const, data: saved };
  } catch (error) { return fail(error); }
}

export async function setSideProductsAction(ids: unknown) {
  await requireAdmin();
  try {
    const parsed = z.array(z.string().min(1)).max(50).parse(ids);
    await (await getRepository()).setSideProducts(parsed);
    refresh();
    return { ok: true as const, data: undefined };
  } catch (error) { return fail(error); }
}

export async function setStarProductsAction(ids: unknown) {
  await requireAdmin();
  try {
    const parsed = z.array(z.string().min(1)).max(50).parse(ids);
    await (await getRepository()).setStarProducts(parsed);
    refresh();
    return { ok: true as const, data: undefined };
  } catch (error) { return fail(error); }
}

export async function uploadImageAction(formData: FormData) {
  await requireAdmin();
  try {
    const file = formData.get('file');
    if (!(file instanceof File)) throw new Error('Dosya seçilmedi');
    if (file.size > 5 * 1024 * 1024) throw new Error('Görsel en fazla 5 MB olabilir');
    const bytes = Buffer.from(await file.arrayBuffer());
    const detected = detectImage(bytes);
    if (!detected) throw new Error('Yalnızca JPEG, PNG veya WebP yükleyin');
    const url = await (await getRepository()).uploadImage({ bytes, ...detected });
    return { ok: true as const, data: { url } };
  } catch (error) { return fail(error); }
}
```

- [ ] **Adım 4:** `app/api/media/[...path]/route.ts` yaz (yalnızca local modda dosya servis eder):

```ts
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { dataDir } from '@/lib/data/local/db';

const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if ((process.env.DATA_PROVIDER ?? 'local') !== 'local') {
    return new NextResponse('Not Found', { status: 404 });
  }
  const { path: segments } = await params;
  const uploads = path.join(dataDir(), 'uploads');
  const target = path.resolve(uploads, ...segments);
  if (!target.startsWith(path.resolve(uploads) + path.sep)) {
    return new NextResponse('Not Found', { status: 404 });
  }
  try {
    const bytes = await readFile(target);
    const ext = path.extname(target).toLowerCase();
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': TYPES[ext] ?? 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new NextResponse('Not Found', { status: 404 });
  }
}
```

- [ ] **Adım 5:** `app/admin/(protected)/page.tsx` dosyasını server component yap:

```tsx
import { getRepository } from '@/lib/data';
import AdminPanel from '@/app/components/admin/AdminPanel';

export const dynamic = 'force-dynamic';

export default async function AdminHomePage() {
  const catalog = await (await getRepository()).getCatalog();
  return <AdminPanel initialCatalog={catalog} />;
}
```

- [ ] **Adım 6:** `app/components/admin/AdminPanel.tsx` oluştur. Eski `app/admin/page.tsx` içeriğini temel al, ancak:

- `'use client';` ile başlar.
- `initialCatalog: CatalogDTO` prop'u alır.
- `useCatalogStore` tamamen kaldırılır; `catalog` yerel state olarak tutulur ve action sonrası `router.refresh()` ile sunucudan yenilenir:
  ```ts
  const router = useRouter();
  const [catalog, setCatalog] = useState(initialCatalog);
  useEffect(() => setCatalog(initialCatalog), [initialCatalog]);
  ```
- `notify` aynı kalır.
- Sekmeler: `products`, `add`, `stars`, `hero`, `side`, `orders`.
- Eski gizli "Ana Vitrin Ayarları" formu (`hero` state, `saveHero`, `heroDraft`) tamamen kaldırılır.
- `app/admin/page.tsx` dosyası silinir; yerine yalnızca `app/admin/(protected)/page.tsx` kalır.
- `app/store/catalogStore.ts` dosyası silinir.
- `app/globals.css` içinde kalan `hero-manager` gizleme kuralları varsa temizlenir.

- [ ] **Adım 7:** `app/components/admin/ProductRow.tsx` oluştur:

- `product: Product`, `onChanged: () => void`, `notify: (message: string) => void` prop'ları.
- `NumberEditor` blur/Enter'da `updateProductAction(product.id, { boxPriceKurus: Math.round(value * 100) })` çağırır. Kullanıcı TL girer, action kuruş alır; bu yüzden `NumberEditor`'a gösterilen `value` `product.boxPriceKurus / 100` olmalıdır.
- `Koli içi adet` → `updateProductAction(product.id, { boxCount: value })`.
- `İndirim %` → `updateProductAction(product.id, { discountPercent: value })`.
- `Kampanyada` checkbox → `updateProductAction(product.id, { campaign: checked })`.
- Görsel etiketleri: `Koli fiyatı: formatTRY(discountedBoxPriceKurus(...))`, `Birim adet: formatTRY(Math.round(... / boxCount))`.
- Sil butonu `window.confirm` sonrası `deleteProductAction(product.id)`, başarılıysa `onChanged()`.

- [ ] **Adım 8:** `app/components/admin/HeroManager.tsx` oluştur:

- Prop'lar: `products`, `slides`, `notify`, `onSaved`.
- Slaytlar yerel `draft` state'inde düzenlenir.
- `+ Yeni Slayt` yeni bir `HeroSlideInput` ekler (`id` yok; yerel `key` için `crypto.randomUUID()` ayrı tutulur).
- Sıralama, silme, metin alanları, kampanyalı ürün seçimi aynı kalır. Ürün seçilmediğinde `featuredProductId` `null` olarak gönderilir; boş string gönderilmez.
- Afiş yükleme `uploadImageAction(formData)` ile yapılır; dönen URL `bannerImage` alanına yazılır. `FileReader`/base64 kullanılmaz.
- `Kaydet` butonu `replaceHeroSlidesAction(draft.map(({ id: _id, ...slide }) => slide))` çağırır; başarılıysa `onSaved()`.
- `BannerCropEditor` aynı kalır; `Image` yerine normal `<img>` kullanılabilir.

- [ ] **Adım 9:** `app/components/admin/SideManager.tsx` ve `StarManager.tsx` oluştur:

- Ürün ekleme/çıkarma/sıralama yerel state'te yapılır.
- Her değişiklikte `setSideProductsAction(ids)` / `setStarProductsAction(ids)` çağrılır; başarılıysa `onSaved()`.
- Yan afişlerde URL ekleme ve dosya yükleme `uploadImageAction` ile çalışır; kaydet `replaceSideBannersAction(banners.map(({ imageUrl }) => ({ imageUrl })))`.

- [ ] **Adım 10:** Admin panelde ürün ekleme formu:

- `draft` alanları `ProductInput` ile uyumlu: `boxPriceKurus` yerine formda TL (`priceTl`) tut, submit'te `Math.round(priceTl * 100)`.
- Görsel seçimi `uploadImageAction` ile URL üretir; formda URL önizlemesi gösterilir.
- Submit `createProductAction(input)`; başarılıysa formu sıfırla, `onSaved()`, `notify('Ürün kataloğa eklendi')`.
- Görsel zorunlu değildir; boşsa `Görsel yok` gösterilir.

- [ ] **Adım 11:** Çalıştır ve manuel doğrula:

```bash
npm run typecheck
npm test
npm run dev
```

- Admin girişi sonrası ürün ekle, fiyat/adet/indirim güncelle, sayfayı yenile → kalıcı.
- Görsel yükle → `/api/media/...` URL'i ile görünür.
- Hero slaytı ekle, sırala, kaydet → ana sayfada görünür.
- Yan vitrin ve yıldız ürün sırala → ana sayfada görünür.
- `/admin` doğrudan istek → 404.

- [ ] **Adım 12:** Commit:

```bash
git add app/admin app/components/admin app/api/media lib/uploads.ts tests/upload.test.ts
git rm app/store/catalogStore.ts
git commit -m "feat: move admin panel to server actions with persistent catalog and uploads"
```

### Görev 14: Sipariş oluşturma, WhatsApp ve admin sipariş ekranı

**Dosyalar:** `lib/orders/whatsapp.ts`, `app/sepet/actions.ts`, `app/sepet/page.tsx`, `app/admin/actions.ts`, `app/components/admin/OrdersPanel.tsx`, `app/admin/(protected)/page.tsx`, `tests/order-flow.test.ts`

- [ ] **Adım 1:** `lib/orders/whatsapp.ts` yaz:

```ts
import type { OrderDTO } from '@/lib/data/types';
import { formatTRY } from '@/lib/money';

export function normalizeWhatsAppNumber(value: string | undefined): string | null {
  const digits = (value ?? '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

export function buildWhatsAppMessage(order: OrderDTO): string {
  const lines = [
    'Merhaba, yeni bir toptan siparişiniz var.', '',
    `Sipariş No: ${order.orderNumber}`,
    `Müşteri: ${order.customerName}`,
    `Telefon: ${order.customerPhone}`, '',
  ];
  order.items.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.productName}`);
    lines.push(`   Koli adedi: ${item.quantity}`);
    lines.push(`   Koli fiyatı: ${formatTRY(item.boxPriceKurus)}`);
    lines.push(`   Ara toplam: ${formatTRY(item.lineTotalKurus)}`);
    lines.push('');
  });
  lines.push(`Genel Toplam: ${formatTRY(order.totalKurus)}`);
  if (order.note) lines.push(`Not: ${order.note}`);
  return lines.join('\n');
}

export function buildWhatsAppUrl(order: OrderDTO, number = process.env.WHATSAPP_NUMBER): string | null {
  const normalized = normalizeWhatsAppNumber(number);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(buildWhatsAppMessage(order))}`;
}
```

- [ ] **Adım 2:** `tests/order-flow.test.ts` yaz:

```ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'toptancim-order-'));
  process.env.DATA_DIR = dir;
  process.env.WHATSAPP_NUMBER = '905321234567';
});

afterEach(async () => {
  const { closeDb } = await import('@/lib/data/local/db');
  closeDb();
  rmSync(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});

function baseInput() {
  return {
    customer: { name: 'Ayşe Yılmaz', phone: '05321234567', note: '' },
    items: [{ productId: '1', quantity: 2 }],
    clientRequestId: crypto.randomUUID(),
    expectedTotalKurus: 56742,
  };
}

describe('sipariş akışı', () => {
  it('siparişi oluşturur ve WhatsApp linki döner', async () => {
    const { createOrderAction } = await import('@/app/sepet/actions');
    const result = await createOrderAction(baseInput());
    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.totalKurus).toBe(56742);
    expect(result.orderNumber).toMatch(/^RC-\d{6}-[0-9A-F]{4}$/);
    expect(result.whatsappUrl).toContain('https://wa.me/905321234567');
  });

  it('aynı clientRequestId ikinci sipariş yaratmaz', async () => {
    const { createOrderAction } = await import('@/app/sepet/actions');
    const input = baseInput();
    const first = await createOrderAction(input);
    const second = await createOrderAction(input);
    expect(first.status).toBe('ok');
    expect(second.status).toBe('ok');
    if (first.status === 'ok' && second.status === 'ok') {
      expect(second.orderNumber).toBe(first.orderNumber);
    }
  });

  it('toplam değişmişse sipariş oluşturmaz', async () => {
    const { createOrderAction } = await import('@/app/sepet/actions');
    const result = await createOrderAction({ ...baseInput(), expectedTotalKurus: 1 });
    expect(result.status).toBe('price_changed');
    if (result.status === 'price_changed') expect(result.quote.totalKurus).toBe(56742);
  });

  it('silinmiş ürün varsa sipariş oluşturmaz', async () => {
    const { createOrderAction } = await import('@/app/sepet/actions');
    const result = await createOrderAction({ ...baseInput(), items: [{ productId: 'yok', quantity: 1 }] });
    expect(result.status).toBe('missing_items');
  });
});
```

- [ ] **Adım 3:** `app/sepet/actions.ts` dosyasına `createOrderAction` ekle:

```ts
import { randomBytes, randomUUID } from 'node:crypto';
import { customerSchema, orderLineSchema } from '@/lib/validation';
import type { OrderDTO } from '@/lib/data/types';
import { buildWhatsAppUrl } from '@/lib/orders/whatsapp';

const createOrderSchema = z.object({
  customer: customerSchema,
  items: z.array(orderLineSchema).min(1).max(100),
  clientRequestId: z.string().uuid(),
  expectedTotalKurus: z.number().int().min(0),
});

export type CreateOrderResult =
  | { status: 'ok'; orderId: string; orderNumber: string; totalKurus: number; whatsappUrl: string | null }
  | { status: 'price_changed'; quote: CartQuote; previousTotalKurus: number }
  | { status: 'missing_items'; quote: CartQuote }
  | { status: 'error'; message: string };

function okResult(order: OrderDTO): CreateOrderResult {
  return {
    status: 'ok',
    orderId: order.id,
    orderNumber: order.orderNumber,
    totalKurus: order.totalKurus,
    whatsappUrl: buildWhatsAppUrl(order),
  };
}

function createOrderNumber(now = new Date()): string {
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `RC-${yy}${mm}${dd}-${randomBytes(2).toString('hex').toUpperCase()}`;
}

export async function createOrderAction(raw: unknown): Promise<CreateOrderResult> {
  try {
    const input = createOrderSchema.parse(raw);
    const repo = await getRepository();

    const existing = await repo.findByClientRequestId(input.clientRequestId);
    if (existing) return okResult(existing);

    const quote = await quoteCartAction(input.items);
    if (quote.missingProductIds.length > 0) return { status: 'missing_items', quote };
    if (quote.totalKurus !== input.expectedTotalKurus) {
      return { status: 'price_changed', quote, previousTotalKurus: input.expectedTotalKurus };
    }

    const now = new Date().toISOString();
    const draft = {
      id: randomUUID(),
      orderNumber: createOrderNumber(),
      clientRequestId: input.clientRequestId,
      customerName: input.customer.name,
      customerPhone: input.customer.phone,
      note: input.customer.note,
      totalKurus: quote.totalKurus,
      items: quote.lines.map((line) => ({
        id: randomUUID(),
        productId: line.productId,
        productName: line.name,
        boxPriceKurus: discountedBoxPriceKurus(line.boxPriceKurus, line.discountPercent),
        quantity: line.quantity,
        lineTotalKurus: line.lineTotalKurus,
      })),
    };
    const order = await repo.createOrder(draft);
    return okResult(order);
  } catch (error) {
    return { status: 'error', message: error instanceof Error ? error.message : 'Sipariş oluşturulamadı' };
  }
}
```

> `boxPriceKurus` burada indirimli koli fiyatıdır; `quote.lines[].lineTotalKurus / quantity` tam sayıdır çünkü satır toplamı bu fiyatla hesaplandı. Dilersen `discountedBoxPriceKurus(line.boxPriceKurus, line.discountPercent)` ile daha açık yaz.

- [ ] **Adım 4:** `app/sepet/page.tsx` checkout formunu ekle:

- Mevcut sepet listesi ve özeti korunur.
- Aside'a form ekle:
  ```tsx
  <form onSubmit={handleSubmit} className="mt-5 space-y-3">
    <input required value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} className="input" placeholder="Ad soyad" />
    <input required type="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} className="input" placeholder="05xx xxx xx xx" />
    <textarea value={customer.note} onChange={(e) => setCustomer({ ...customer, note: e.target.value })} className="input min-h-20" placeholder="Not (opsiyonel)" />
    <button disabled={pending || !items.length} className="w-full rounded-2xl bg-emerald-500 px-4 py-4 text-sm font-black text-white disabled:opacity-60">
      {pending ? 'Sipariş oluşturuluyor…' : 'Siparişi Tamamla'}
    </button>
  </form>
  ```
- `clientRequestId` state'i `useEffect` içinde `crypto.randomUUID()` ile bir kez üretilir.
- `expectedTotalKurus` başlangıçta `null`; submit sırasında `expectedTotalKurus ?? totalKurus` gönderilir.
- `handleSubmit`:
  ```ts
  const handleSubmit = async (event: FormEvent, overrideTotal?: number) => {
    event.preventDefault();
    if (!clientRequestId || !items.length) return;
    setPending(true);
    const result = await createOrderAction({
      customer,
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      clientRequestId,
      expectedTotalKurus: overrideTotal ?? expectedTotalKurus ?? totalKurus,
    });
    setPending(false);
    setResult(result);
    if (result.status === 'ok') {
      clearCart();
      setClientRequestId(crypto.randomUUID());
      if (result.whatsappUrl) window.open(result.whatsappUrl, '_blank', 'noopener,noreferrer');
    }
  };
  ```
- `price_changed` sonucunda kırmızı/amber kutu:
  - "Fiyatlar güncellendi. Eski toplam: X, yeni toplam: Y."
  - "Yeni toplamı onayla" butonu `handleSubmit(event, result.quote.totalKurus)` çağırır; bu kez `expectedTotalKurus` yeni toplamdır.
  - Ayrıca sepet satırlarını `result.quote.lines` ile güncelle (fiyat/adet gösterimi).
- `missing_items` sonucunda eksik ürün id'lerini listele ve "Eksikleri sepetten çıkar" butonu `removeItem(id)` çağırsın.
- `ok` sonucunda sepet listesi yerine başarı ekranı. Bu kontrol, `items.length === 0` boş sepet kontrolünden **önce** gelmelidir; aksi halde sepet temizlendiği için başarı ekranı yerine boş sepet görünür:
  ```tsx
  <div className="rounded-[28px] border border-emerald-200 bg-white p-8 text-center">
    <h2 className="text-2xl font-black text-emerald-700">Siparişiniz alındı</h2>
    <p className="mt-2 text-sm text-slate-600">Sipariş No: <b>{result.orderNumber}</b></p>
    <p className="mt-1 text-sm text-slate-600">Toplam: <b>{formatTRY(result.totalKurus)}</b></p>
    {result.whatsappUrl && <a href={result.whatsappUrl} target="_blank" rel="noreferrer" className="mt-6 inline-flex rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-black text-white">WhatsApp&apos;ı Aç</a>}
    <p className="mt-4 text-xs text-slate-500">Sipariş kaydedildi. WhatsApp açılmazsa yukarıdaki butonu kullanabilirsiniz.</p>
  </div>
  ```
- `error` sonucunda kırmızı hata metni göster.
- `clearCart` yalnızca `status === 'ok'` sonrasında çağrılır.

- [ ] **Adım 5:** `app/admin/actions.ts` dosyasına sipariş action'larını ekle:

```ts
import type { OrderStatus } from '@/lib/data/types';

export async function getOrderAction(id: string) {
  await requireAdmin();
  try {
    const order = await (await getRepository()).getOrder(id);
    if (!order) throw new Error('Sipariş bulunamadı');
    return { ok: true as const, data: order };
  } catch (error) { return fail(error); }
}

export async function updateOrderStatusAction(id: string, status: unknown) {
  await requireAdmin();
  try {
    const parsed = z.enum(['new', 'confirmed', 'shipped', 'cancelled']).parse(status) as OrderStatus;
    await (await getRepository()).updateOrderStatus(id, parsed);
    refresh();
    return { ok: true as const, data: undefined };
  } catch (error) { return fail(error); }
}
```

- [ ] **Adım 6:** `app/components/admin/OrdersPanel.tsx` oluştur:

- Prop'lar: `initialOrders: OrderSummaryDTO[]`, `notify`.
- Sol liste: sipariş no, tarih (`new Date(...).toLocaleString('tr-TR')`), müşteri, telefon, toplam, durum rozeti, kalem sayısı.
- Satıra tıklayınca `getOrderAction(id)` çağır, sağda detay göster:
  - Müşteri adı, telefon, not.
  - Kalemler: ürün adı, koli adedi, koli fiyatı, ara toplam.
  - Genel toplam.
  - Durum seçici; değişince `updateOrderStatusAction(id, value)`, başarılıysa listeyi güncelle.
  - `https://wa.me/<customerPhone>` bağlantısı (müşteriyle sohbet).
- Sipariş yoksa "Henüz sipariş yok." göster.

- [ ] **Adım 7:** `app/admin/(protected)/page.tsx` dosyasını güncelle:

```tsx
const repo = await getRepository();
const [catalog, orders] = await Promise.all([repo.getCatalog(), repo.listOrders(100)]);
return <AdminPanel initialCatalog={catalog} initialOrders={orders} />;
```

- [ ] **Adım 8:** `AdminPanel` içine `orders` sekmesi ekle: `<OrdersPanel initialOrders={initialOrders} notify={notify} />`.

- [ ] **Adım 9:** Çalıştır ve manuel doğrula:

```bash
npm run typecheck
npm test
npm run dev
```

- Sepette 2 koli ürünle sipariş ver → başarı ekranı, sipariş numarası, WhatsApp linki.
- Admin panelinde siparişi ve kalemlerini gör → durumu `confirmed` yap → kalıcı.
- Admin panelinden ürün fiyatını değiştir, sepette eski toplamla sipariş vermeye çalış → "Fiyatlar güncellendi" ekranı ve yeniden onay.
- WhatsApp numarası env'de yoksa sipariş yine oluşur, buton görünmez.

- [ ] **Adım 10:** Commit:

```bash
git add lib/orders app/sepet app/admin app/components/admin/OrdersPanel.tsx tests/order-flow.test.ts
git commit -m "feat: create orders server-side and add admin order management"
```

## Faz 6 — Supabase adaptörü

### Görev 15: Supabase şeması, RPC'ler, repository ve seed

> **Not:** Şu an Supabase test projesi yok. Bu görevde kod ve SQL tamamlanır; gerçek doğrulama test projesi bağlanınca yapılır. `tests/supabase-contract.test.ts` bu yüzden `skip` kalır.

**Dosyalar:** `supabase/migrations/0001_init.sql`, `lib/data/supabase/client.ts`, `lib/data/supabase/repository.ts`, `scripts/seed-supabase.ts`, `lib/data/index.ts`, `tests/supabase-contract.test.ts`

- [ ] **Adım 1:** `supabase/migrations/0001_init.sql` yaz:

```sql
create table if not exists public.products (
  id text primary key,
  name text not null,
  box_price_kurus bigint not null check (box_price_kurus >= 1),
  category text not null,
  sub_category text not null,
  box_count integer not null check (box_count >= 1),
  image_url text not null default '',
  discount_percent integer not null default 0 check (discount_percent between 0 and 99),
  campaign boolean not null default false,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table if not exists public.hero_slides (
  id text primary key,
  sort_order integer not null,
  badge text not null,
  title text not null,
  highlighted_text text not null,
  description text not null,
  button_text text not null,
  featured_product_id text references public.products(id) on delete set null,
  image_only boolean not null default false,
  banner_image text not null default '',
  banner_position_x integer not null default 50,
  banner_position_y integer not null default 50,
  banner_zoom numeric(4,2) not null default 1
);

create table if not exists public.side_banners (
  id text primary key,
  sort_order integer not null,
  image_url text not null
);

create table if not exists public.side_products (
  product_id text primary key references public.products(id) on delete cascade,
  sort_order integer not null
);

create table if not exists public.star_products (
  product_id text primary key references public.products(id) on delete cascade,
  sort_order integer not null
);

create table if not exists public.orders (
  id text primary key,
  order_number text not null unique,
  client_request_id text not null unique,
  customer_name text not null,
  customer_phone text not null,
  note text not null default '',
  total_kurus bigint not null check (total_kurus >= 0),
  status text not null default 'new' check (status in ('new', 'confirmed', 'shipped', 'cancelled')),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table if not exists public.order_items (
  id text primary key,
  order_id text not null references public.orders(id) on delete cascade,
  product_id text references public.products(id) on delete set null,
  product_name text not null,
  box_price_kurus bigint not null,
  quantity integer not null check (quantity > 0),
  line_total_kurus bigint not null
);

create index if not exists idx_products_category on public.products(category, sub_category);
create index if not exists idx_hero_slides_order on public.hero_slides(sort_order);
create index if not exists idx_orders_created on public.orders(created_at desc);

alter table public.products enable row level security;
alter table public.hero_slides enable row level security;
alter table public.side_banners enable row level security;
alter table public.side_products enable row level security;
alter table public.star_products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on all tables in schema public from anon, authenticated;

create or replace function public.create_order(
  p_id text,
  p_order_number text,
  p_client_request_id text,
  p_customer_name text,
  p_customer_phone text,
  p_note text,
  p_total_kurus bigint,
  p_items jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders;
  v_item jsonb;
begin
  insert into public.orders (id, order_number, client_request_id, customer_name, customer_phone, note, total_kurus, status, created_at, updated_at)
  values (p_id, p_order_number, p_client_request_id, p_customer_name, p_customer_phone, p_note, p_total_kurus, 'new', now(), now())
  on conflict (client_request_id) do nothing
  returning * into v_order;

  if v_order.id is null then
    select * into v_order from public.orders where client_request_id = p_client_request_id;
    return to_jsonb(v_order);
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.order_items (id, order_id, product_id, product_name, box_price_kurus, quantity, line_total_kurus)
    values (
      v_item->>'id', v_order.id, nullif(v_item->>'productId', ''), v_item->>'productName',
      (v_item->>'boxPriceKurus')::bigint, (v_item->>'quantity')::integer, (v_item->>'lineTotalKurus')::bigint
    );
  end loop;

  return to_jsonb(v_order);
end;
$$;

create or replace function public.replace_hero_slides(p_slides jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.hero_slides;
  insert into public.hero_slides (id, sort_order, badge, title, highlighted_text, description, button_text, featured_product_id, image_only, banner_image, banner_position_x, banner_position_y, banner_zoom)
  select
    coalesce(slide->>'id', gen_random_uuid()::text),
    (ordinality - 1)::integer,
    slide->>'badge', slide->>'title', slide->>'highlightedText', slide->>'description', slide->>'buttonText',
    nullif(slide->>'featuredProductId', ''), coalesce((slide->>'imageOnly')::boolean, false),
    coalesce(slide->>'bannerImage', ''), coalesce((slide->>'bannerPositionX')::integer, 50),
    coalesce((slide->>'bannerPositionY')::integer, 50), coalesce((slide->>'bannerZoom')::numeric, 1)
  from jsonb_array_elements(p_slides) with ordinality as t(slide, ordinality);
end;
$$;

create or replace function public.replace_side_banners(p_banners jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.side_banners;
  insert into public.side_banners (id, sort_order, image_url)
  select coalesce(banner->>'id', gen_random_uuid()::text), (ordinality - 1)::integer, banner->>'imageUrl'
  from jsonb_array_elements(p_banners) with ordinality as t(banner, ordinality);
end;
$$;

create or replace function public.set_side_products(p_ids text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.side_products;
  insert into public.side_products (product_id, sort_order)
  select p.id, (t.ordinality - 1)::integer
  from unnest(p_ids) with ordinality as t(id, ordinality)
  join public.products p on p.id = t.id;
end;
$$;

create or replace function public.set_star_products(p_ids text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.star_products;
  insert into public.star_products (product_id, sort_order)
  select p.id, (t.ordinality - 1)::integer
  from unnest(p_ids) with ordinality as t(id, ordinality)
  join public.products p on p.id = t.id;
end;
$$;

revoke all on function public.create_order(text, text, text, text, text, text, bigint, jsonb) from anon, authenticated;
revoke all on function public.replace_hero_slides(jsonb) from anon, authenticated;
revoke all on function public.replace_side_banners(jsonb) from anon, authenticated;
revoke all on function public.set_side_products(text[]) from anon, authenticated;
revoke all on function public.set_star_products(text[]) from anon, authenticated;

grant execute on function public.create_order(text, text, text, text, text, text, bigint, jsonb) to service_role;
grant execute on function public.replace_hero_slides(jsonb) to service_role;
grant execute on function public.replace_side_banners(jsonb) to service_role;
grant execute on function public.set_side_products(text[]) to service_role;
grant execute on function public.set_star_products(text[]) to service_role;
```

- [ ] **Adım 2:** `lib/data/supabase/client.ts` yaz:

```ts
import 'server-only';
import { createClient } from '@supabase/supabase-js';

export function createSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY zorunlu');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function storageBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET ?? 'product-images';
}
```

- [ ] **Adım 3:** `lib/data/supabase/repository.ts` yaz. `Repository` arayüzünü uygular:

- `getCatalog`: `products`, `hero_slides` (order by sort_order), `side_banners`, `side_products`, `star_products` paralel `select`. Satırları DTO'ya map et.
- `createProduct`: `insert(...).select().single()`; `crypto.randomUUID()`.
- `updateProduct`: `update(...).eq('id', id).select().single()`.
- `deleteProduct`: `delete().eq('id', id)`.
- `replaceHeroSlides`: `rpc('replace_hero_slides', { p_slides: slides })`.
- `replaceSideBanners`: `rpc('replace_side_banners', { p_banners: banners })`, sonra `getCatalog().sideBanners`.
- `setSideProducts`: `rpc('set_side_products', { p_ids: ids })`.
- `setStarProducts`: `rpc('set_star_products', { p_ids: ids })`.
- `createOrder`: `rpc('create_order', { p_id, p_order_number, ... p_items: draft.items })`; sonra `getOrder(draft.id)`; eğer null ise `findByClientRequestId`.
- `listOrders`: `orders` + `order_items(count)` select, `order('created_at', { ascending: false }).limit(limit ?? 100)`.
- `getOrder`: `orders` tek kayıt + `order_items` select; yoksa null.
- `updateOrderStatus`: `update({ status, updated_at: new Date().toISOString() }).eq('id', id)`.
- `findByClientRequestId`: `orders` + `order_items` `.eq('client_request_id', id).maybeSingle()`.
- `uploadImage`: `storage.from(bucket).upload(`${randomUUID()}.${ext}`, bytes, { contentType, upsert: false })`; hata varsa throw; `getPublicUrl(path).data.publicUrl`.

- [ ] **Adım 4:** `lib/data/index.ts` içindeki `supabase` dalını aktif et:

```ts
} else if (provider === 'supabase') {
  const { createSupabaseRepository } = await import('@/lib/data/supabase/repository');
  repository = createSupabaseRepository();
}
```

- [ ] **Adım 5:** `scripts/seed-supabase.ts` yaz:

```ts
import { createClient } from '@supabase/supabase-js';
import { defaultCatalog } from '../lib/data/defaults';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY gerekli');

const supabase = createClient(url, key, { auth: { persistSession: false } });

const { error: productError } = await supabase.from('products').upsert(defaultCatalog.products);
if (productError) throw productError;

const slides = defaultCatalog.heroSlides.map((slide) => ({ ...slide, imageOnly: slide.imageOnly }));
const { error: slideError } = await supabase.from('hero_slides').upsert(slides);
if (slideError) throw slideError;

await supabase.from('side_products').upsert(defaultCatalog.sideProductIds.map((productId, sortOrder) => ({ product_id: productId, sort_order: sortOrder })));
await supabase.from('star_products').upsert(defaultCatalog.starProductIds.map((productId, sortOrder) => ({ product_id: productId, sort_order: sortOrder })));

console.log('Supabase demo katalogu yüklendi.');
```

`package.json` seed script'ini `tsx --env-file=.env scripts/seed-supabase.ts` yap.

- [ ] **Adım 6:** `tests/supabase-contract.test.ts` dosyasını doldur (env varsa çalışır):

```ts
import { describe } from 'vitest';
import { runRepositoryContract } from './contract/repository-contract';

const enabled = Boolean(process.env.TEST_SUPABASE_URL && process.env.TEST_SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!enabled)('supabase', () => {
  process.env.SUPABASE_URL = process.env.TEST_SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;
  runRepositoryContract('supabase', async () => {
    const { createSupabaseRepository } = await import('@/lib/data/supabase/repository');
    return createSupabaseRepository();
  });
});
```

> Contract testleri veriyi temizlemez; test projesinde çalıştırılmalıdır. Üretim projesinde çalıştırma.

- [ ] **Adım 7:** Doğrulama (test projesi yoksa yalnızca tip kontrolü):

```bash
npm run typecheck
npm test
```

- [ ] **Adım 8:** Commit:

```bash
git add supabase lib/data/supabase lib/data/index.ts scripts/seed-supabase.ts tests/supabase-contract.test.ts package.json
git commit -m "feat: add Supabase schema, RPCs and repository adapter"
```

## Faz 7 — GitHub paketleme

### Görev 16: README, env, Docker ve CI

**Dosyalar:** `.env.example`, `.gitignore`, `README.md`, `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `LICENSE`, `SECURITY.md`, `.github/workflows/ci.yml`

- [ ] **Adım 1:** `.env.example` yaz:

```dotenv
# local | supabase
DATA_PROVIDER=local

# Yerel mod
DATA_DIR=./data

# Admin
ADMIN_PATH=/yonetim
AUTH_SECRET=replace-with-at-least-32-random-characters
ADMIN_PASSWORD_HASH=scrypt$...
ADMIN_COOKIE_SECURE=false

# WhatsApp (sadece rakam, ülke koduyla)
WHATSAPP_NUMBER=905xxxxxxxxx

# Supabase modu
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=product-images

# Supabase contract testleri (opsiyonel, ayrı test projesi)
TEST_SUPABASE_URL=
TEST_SUPABASE_SERVICE_ROLE_KEY=
```

- [ ] **Adım 2:** `.gitignore` dosyasını güncelle:

```gitignore
node_modules
.next
out
build
coverage
.env
.env.*
!.env.example
data
*.db
*.db-*
*.tsbuildinfo
.DS_Store
```

- [ ] **Adım 3:** `README.md` yaz. Bölümler:

- Proje tanıtımı: `Toptancım`, toptan vitrin + WhatsApp sipariş, tek admin.
- Özellikler: sunucu taraflı katalog, sepet, sipariş, admin, görsel yükleme, iki veri sağlayıcısı.
- Ekran görüntüsü placeholder'ı: `docs/screenshots/storefront.png`, `docs/screenshots/admin.png` (görseller eklenince).
- Hızlı başlangıç (local):
  ```bash
  npm ci
  cp .env.example .env
  npm run admin:hash -- "güçlü-şifre"
  node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
  npm run build
  npm start
  ```
  `.env` içine hash ve secret yaz. `http://localhost:3000/yonetim`.
- Supabase kurulumu: proje oluştur, SQL Editor'de migration çalıştır, `product-images` bucket (public read), env'ler, `npm run seed:supabase`, deploy.
- Ortam değişkenleri tablosu.
- Admin erişimi ve `ADMIN_PATH` değiştirme.
- Yedekleme: `data/` klasörü; Supabase backup.
- Docker: `docker compose up -d --build`.
- Güvenlik notları: service-role sadece sunucuda, `ADMIN_COOKIE_SECURE=true` HTTPS'de, rate limit notu.
- SSS: şifre değiştirme, admin yolu unutma, görsel yükleme limiti, WhatsApp numarası.
- Lisans: MIT.

- [ ] **Adım 4:** `Dockerfile` yaz:

```dockerfile
FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3000
CMD ["node", "server.js"]
```

- [ ] **Adım 5:** `.dockerignore` yaz:

```dockerignore
node_modules
.next
.git
data
coverage
.env
.env.*
!.env.example
```

- [ ] **Adım 6:** `docker-compose.yml` yaz:

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    env_file:
      - .env
    environment:
      DATA_DIR: /app/data
    volumes:
      - ./data:/app/data
    restart: unless-stopped
```

- [ ] **Adım 7:** `LICENSE` (MIT) ve `SECURITY.md` ekle. `SECURITY.md` içinde: güvenlik açığını herkese açık issue'da paylaşma, e-posta/özel kanal, desteklenen sürüm.

- [ ] **Adım 8:** `.github/workflows/ci.yml` yaz:

```yaml
name: CI
on:
  push:
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
        env:
          DATA_PROVIDER: local
          AUTH_SECRET: ci-secret-ci-secret-ci-secret-32
          ADMIN_PASSWORD_HASH: scrypt$test$test
```

- [ ] **Adım 9:** Commit:

```bash
git add .env.example .gitignore README.md Dockerfile .dockerignore docker-compose.yml LICENSE SECURITY.md .github
git commit -m "docs: add deployment guides, Docker and CI"
```

## Faz 8 — Son doğrulama

### Görev 17: Uçtan uca kabul kontrolü

**Dosyalar:** değişiklik yok; yalnızca doğrulama ve gerekli düzeltmeler.

- [ ] **Adım 1:** Temiz kurulum provası:

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

- [ ] **Adım 2:** Local çalıştırma:

```bash
npm start
```

- `data/app.db` ve `data/uploads` oluştu mu?
- Demo katalog 8 ürünle geldi mi?
- Ana sayfa `Toptancım` markasıyla ve demo görsellerle dolu mu?
- Admin linki mağazada yok mu?
- `/admin` → 404, `/yonetim` → giriş, doğru şifre → panel.
- Ürün ekle/güncelle/sil, görsel yükle, sayfa yenile → kalıcı.
- Hero/yan/yıldız sıralamaları kalıcı.
- Sepette `₺283,71` formatı ve "koli" dili doğru.
- Sipariş oluştur → admin panelinde kalemleriyle görünür.
- Admin'den fiyat değiştir → sepette eski toplamla sipariş → "Fiyatlar güncellendi" ve yeniden onay.
- WhatsApp linki sipariş numarası ve doğru toplamla açılır; popup engellenirse bağlantı ekranda kalır.
- `WHATSAPP_NUMBER` boşsa sipariş oluşur, WhatsApp butonu görünmez.

- [ ] **Adım 3:** Docker provası (opsiyonel ama önerilir):

```bash
docker compose up -d --build
```

- `http://localhost:3000/yonetim` çalışır.
- `./data` volume'u konteyner yeniden başlayınca veriyi korur.

- [ ] **Adım 4:** Supabase kontrol listesi (test projesi bağlanınca):

```bash
DATA_PROVIDER=supabase npm run build
```

- `0001_init.sql` uygulanır.
- `product-images` bucket public read.
- `npm run seed:supabase` demo katalogu yükler.
- `TEST_SUPABASE_URL` ve `TEST_SUPABASE_SERVICE_ROLE_KEY` ile `npm test` contract testleri geçer.
- Anon anahtarla tablo okuma/yazma RLS tarafından reddedilir.
- Storage'a yükleme ve public URL çalışır.
- Sipariş RPC'si tek transaction'da yazar.

- [ ] **Adım 5:** Güvenlik kontrolü:

- `git grep -n "SUPABASE_SERVICE_ROLE_KEY"` yalnızca sunucu dosyalarında.
- Hiçbir `NEXT_PUBLIC_` gizli değer yok.
- `.env` commit edilmemiş.
- `data/` commit edilmemiş.
- Admin action'larının hepsi `requireAdmin()` ile başlıyor.
- Görsel yükleme SVG'yi reddediyor.

- [ ] **Adım 6:** Son commit:

```bash
git status
git add -A
git commit -m "chore: final verification and acceptance fixes"
```

## Riskler ve kısa notlar

- `better-sqlite3` native modül; CI ve Docker'da Node 22 kullan. `serverExternalPackages` ayarı olmadan build kırılabilir.
- Vitest'te `server-only` paketi Node ortamında hata verebilir; `vitest.config.ts` içinde `server-only` alias'ı boş bir modüle yönlendirilmelidir.
- Proxy yalnızca yönlendirme/rewrite yapar; asıl yetki `requireAdmin()` ve her action'daki kontroldür.
- `ADMIN_COOKIE_SECURE` HTTPS'de `true`, yerel HTTP'de `false` olmalı; yanlış değer girişin çalışmamasına yol açar.
- Supabase RLS'de anon/authenticated için policy yok; service-role dışında erişim olmamalı.
- Supabase test projesi olmadığı için Supabase doğrulaması v1 kabulünde "kod + SQL hazır, gerçek doğrulama sonra" olarak işaretlenir.
- Fiyat değişiminde sipariş durur; bu davranış kullanıcı tarafından açıkça onaylandı.
- Demo SVG'ler yalnızca repoyla gelen statik dosyalardır; gerçek yüklemede SVG kabul edilmez.

