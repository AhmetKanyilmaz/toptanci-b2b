import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/app/lib/adminAuth';
import { readCatalog, writeCatalog } from '@/app/lib/catalogDb';
import { CatalogData } from '@/app/lib/catalogTypes';

export async function GET() {
  const catalog = await readCatalog();
  return NextResponse.json(catalog);
}

export async function PUT(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as CatalogData | null;
  if (!body || !Array.isArray(body.products) || !Array.isArray(body.heroSlides)) {
    return NextResponse.json({ error: 'Geçersiz katalog verisi.' }, { status: 400 });
  }

  const saved = await writeCatalog(body);
  return NextResponse.json(saved);
}
