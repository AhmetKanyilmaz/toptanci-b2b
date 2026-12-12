import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CatalogData, defaultCatalogData, defaultSettings } from './catalogTypes';

const DATA_DIR = path.join(process.cwd(), 'data');
const CATALOG_PATH = path.join(DATA_DIR, 'catalog.json');

/** Reads catalog data from disk, seeding defaults if the file does not exist yet. */
export async function readCatalog(): Promise<CatalogData> {
  try {
    const raw = await readFile(CATALOG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CatalogData>;
    return {
      ...defaultCatalogData,
      ...parsed,
      settings: {
        ...defaultSettings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    await writeCatalog(defaultCatalogData);
    return defaultCatalogData;
  }
}

/** Persists the full catalog payload to disk. */
export async function writeCatalog(data: CatalogData): Promise<CatalogData> {
  await mkdir(DATA_DIR, { recursive: true });
  const normalized: CatalogData = {
    ...defaultCatalogData,
    ...data,
    settings: {
      ...defaultSettings,
      ...(data.settings ?? {}),
    },
  };
  await writeFile(CATALOG_PATH, JSON.stringify(normalized, null, 2), 'utf8');
  return normalized;
}
