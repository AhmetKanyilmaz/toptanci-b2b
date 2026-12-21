import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/app/lib/apiSecurity';
import { CatalogStorageError, readCatalog, writeCatalog } from '@/app/lib/catalogDb';
import { validateCatalogData } from '@/app/lib/catalogValidation';

export async function GET() {
  try {
    const catalog = await readCatalog();
    return NextResponse.json(catalog);
  } catch (error) {
    if (error instanceof CatalogStorageError) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ error: 'Katalog yüklenemedi.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) {
    return guard.response;
  }

  const body = await request.json().catch(() => null);
  const validated = validateCatalogData(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  try {
    const saved = await writeCatalog(validated.data);
    return NextResponse.json(saved);
  } catch (error) {
    if (error instanceof CatalogStorageError) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ error: 'Katalog kaydedilemedi.' }, { status: 500 });
  }
}
