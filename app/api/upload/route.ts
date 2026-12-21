import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/app/lib/apiSecurity';
import { MAX_UPLOAD_SIZE_BYTES, validateImageUpload } from '@/app/lib/uploadValidation';

const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) {
    return guard.response;
  }

  const contentLength = Number(request.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_SIZE_BYTES + 1024 * 64) {
    return NextResponse.json({ error: 'Dosya boyutu en fazla 5 MB olabilir.' }, { status: 400 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get('file');

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Görsel dosyası bulunamadı.' }, { status: 400 });
  }

  if (file.size <= 0) {
    return NextResponse.json({ error: 'Boş dosya yüklenemez.' }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return NextResponse.json({ error: 'Dosya boyutu en fazla 5 MB olabilir.' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateImageUpload({
    mimeType: file.type,
    originalName: file.name || '',
    size: file.size,
    bytes: buffer,
  });

  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const fileName = `img-${randomUUID()}.${validation.format}`;
  const targetPath = path.resolve(UPLOAD_DIR, fileName);
  if (!targetPath.startsWith(`${UPLOAD_DIR}${path.sep}`)) {
    return NextResponse.json({ error: 'Geçersiz dosya yolu.' }, { status: 400 });
  }

  try {
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(targetPath, buffer, { flag: 'wx' });
    return NextResponse.json({ url: `/uploads/${fileName}` });
  } catch {
    return NextResponse.json({ error: 'Dosya diske kaydedilemedi.' }, { status: 500 });
  }
}
