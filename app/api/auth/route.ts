import { NextResponse } from 'next/server';
import {
  authenticateCredentials,
  createSessionToken,
  getSessionUser,
  SESSION_COOKIE_NAME,
} from '@/app/lib/adminAuth';

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({
    authenticated: Boolean(user),
    role: user?.role ?? null,
    username: user?.username ?? null,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { username?: string; password?: string };
  const user = authenticateCredentials(body.username || '', body.password || '');

  if (!user) {
    return NextResponse.json({ error: 'Kullanıcı adı veya şifre hatalı.' }, { status: 401 });
  }

  const response = NextResponse.json({
    authenticated: true,
    role: user.role,
    username: user.username,
  });

  response.cookies.set(SESSION_COOKIE_NAME, createSessionToken(user), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false, role: null, username: null });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
