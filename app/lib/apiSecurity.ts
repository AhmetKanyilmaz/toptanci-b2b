import { NextResponse } from 'next/server';
import { getSessionUser, SessionUser } from './adminAuth';

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const loginAttempts = new Map<string, RateLimitEntry>();
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Extracts client IP from standard proxy headers for single-instance rate limiting.
 * Note: In-memory rate limiting is scoped to a single Node.js instance.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function checkLoginRateLimit(
  key: string,
  nowMs = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  // Periodic cleanup to avoid unbounded memory growth
  if (loginAttempts.size > 1000) {
    for (const [entryKey, entry] of loginAttempts.entries()) {
      if (nowMs >= entry.resetAt) loginAttempts.delete(entryKey);
    }
  }

  const current = loginAttempts.get(key);
  if (!current || nowMs >= current.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: nowMs + LOGIN_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (current.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - nowMs) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetLoginRateLimit(key: string): void {
  loginAttempts.delete(key);
}

/**
 * Basic CSRF / Origin verification for state-changing requests.
 */
export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');

  if (origin) {
    if (!host) return false;
    try {
      const originUrl = new URL(origin);
      return originUrl.host === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer && host) {
    try {
      const refererUrl = new URL(referer);
      return refererUrl.host === host;
    } catch {
      return false;
    }
  }

  return true;
}

export type AdminGuardResult =
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse };

export async function requireAdminApi(request: Request): Promise<AdminGuardResult> {
  if (!verifySameOrigin(request)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Geçersiz istek kaynağı.' }, { status: 403 }),
    };
  }

  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Oturum açmanız gerekiyor.' }, { status: 401 }),
    };
  }

  if (user.role !== 'admin') {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Bu işlem için yönetici yetkisi gerekiyor.' }, { status: 403 }),
    };
  }

  return { ok: true, user };
}
