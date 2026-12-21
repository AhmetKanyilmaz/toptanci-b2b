import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CatalogData, defaultCatalogData } from './catalogTypes';
import { validateCatalogData } from './catalogValidation';

const DATA_DIR = path.join(process.cwd(), 'data');
export const DEFAULT_CATALOG_PATH = path.join(DATA_DIR, 'catalog.json');

export type CatalogStorageErrorCode = 'CORRUPTED_JSON' | 'INVALID_SCHEMA' | 'READ_ERROR' | 'WRITE_ERROR';

export class CatalogStorageError extends Error {
  code: CatalogStorageErrorCode;

  constructor(code: CatalogStorageErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'CatalogStorageError';
  }
}

// Per-file in-process write mutex to serialize concurrent updates
const writeLocks = new Map<string, Promise<unknown>>();

function withWriteLock<T>(filePath: string, task: () => Promise<T>): Promise<T> {
  const prev = writeLocks.get(filePath) ?? Promise.resolve();
  const next = prev.then(task, task);
  const tail = next
    .then(
      () => undefined,
      () => undefined
    )
    .finally(() => {
      if (writeLocks.get(filePath) === tail) {
        writeLocks.delete(filePath);
      }
    });
  writeLocks.set(filePath, tail);
  return next;
}

/**
 * Reads catalog data from disk.
 * Seeds defaults ONLY when the catalog file does not exist (ENOENT).
 * Never overwrites corrupted or unreadable files.
 */
export async function readCatalog(catalogPath = DEFAULT_CATALOG_PATH): Promise<CatalogData> {
  let raw: string;
  try {
    raw = await readFile(catalogPath, 'utf8');
  } catch (error) {
    const nodeErr = error as NodeJS.ErrnoException;
    if (nodeErr?.code === 'ENOENT') {
      return writeCatalog(defaultCatalogData, catalogPath);
    }
    throw new CatalogStorageError('READ_ERROR', 'Katalog dosyası okunamadı.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CatalogStorageError('CORRUPTED_JSON', 'Katalog JSON dosyası bozuk; mevcut veri korundu.');
  }

  const validated = validateCatalogData(parsed);
  if (!validated.ok) {
    throw new CatalogStorageError('INVALID_SCHEMA', `Katalog şeması geçersiz: ${validated.error}`);
  }

  return validated.data;
}

/**
 * Atomically persists the validated catalog payload to disk using a temporary file and rename.
 * Creates a backup of the previous catalog before replacing it.
 */
export async function writeCatalog(
  data: CatalogData,
  catalogPath = DEFAULT_CATALOG_PATH
): Promise<CatalogData> {
  const validated = validateCatalogData(data);
  if (!validated.ok) {
    throw new CatalogStorageError('INVALID_SCHEMA', validated.error);
  }

  return withWriteLock(catalogPath, async () => {
    const dir = path.dirname(catalogPath);
    await mkdir(dir, { recursive: true });

    const backupPath = `${catalogPath}.bak`;
    try {
      await copyFile(catalogPath, backupPath);
    } catch (error) {
      const nodeErr = error as NodeJS.ErrnoException;
      if (nodeErr?.code !== 'ENOENT') {
        // Backup is best-effort; do not abort if source doesn't exist yet
      }
    }

    const tmpPath = path.join(dir, `.${path.basename(catalogPath)}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`);
    try {
      await writeFile(tmpPath, JSON.stringify(validated.data, null, 2), 'utf8');
      await rename(tmpPath, catalogPath);
      return validated.data;
    } catch {
      await unlink(tmpPath).catch(() => {});
      throw new CatalogStorageError('WRITE_ERROR', 'Katalog diske yazılamadı; önceki veri korundu.');
    }
  });
}
