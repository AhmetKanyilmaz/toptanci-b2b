import { NextResponse } from 'next/server';
import {
  AuthConfigurationError,
  authenticateCredentials,
  createSessionToken,
  getSessionSecret,
  getSessionUser,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from '@/app/lib/adminAuth';
import {
  checkLoginRateLimit,
  getClientIp,
  resetLoginRateLimit,
  verifySameOrigin,
} from '@/app/lib/apiSecurity';

function getCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({
    authenticated: Boolean(user),
    role: user?.role ?? null,
    username: user?.username ?? null,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Geçersiz istek kaynağı.' }, { status: 403 });
  }

  if (!getSessionSecret()) {
    return NextResponse.json(
      { error: 'Sunucu kimlik doğrulama yapılandırması eksik.' },
      { status: 500 }
    );
  }

  const ip = getClientIp(request);
  const rateLimit = checkLoginRateLimit(`login:${ip}`);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Çok fazla başarısız giriş denemesi. Lütfen daha sonra tekrar deneyin.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const body = (await request.json().catch(() => null)) as { username?: unknown; password?: unknown } | null;
  const username = typeof body?.username === 'string' ? body.username : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!username.trim() || !password) {
    return NextResponse.json({ error: 'Kullanıcı adı ve şifre zorunludur.' }, { status: 400 });
  }

  const user = authenticateCredentials(username, password);
  if (!user) {
    return NextResponse.json({ error: 'Kullanıcı adı veya şifre hatalı.' }, { status: 401 });
  }

  resetLoginRateLimit(`login:${ip}`);

  try {
    const token = createSessionToken(user);
    const response = NextResponse.json({
      authenticated: true,
      role: user.role,
      username: user.username,
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, getCookieOptions(SESSION_TTL_SECONDS));
    return response;
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json(
        { error: 'Sunucu kimlik doğrulama yapılandırması eksik.' },
        { status: 500 }
      );
    }
    return NextResponse.json({ error: 'Giriş işlemi tamamlanamadı.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Geçersiz istek kaynağı.' }, { status: 403 });
  }

  const response = NextResponse.json({ authenticated: false, role: null, username: null });
  response.cookies.set(SESSION_COOKIE_NAME, '', getCookieOptions(0));
  return response;
}
