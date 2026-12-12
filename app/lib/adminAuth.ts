import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export type UserRole = 'admin' | 'customer';

export type SessionUser = {
  role: UserRole;
  username: string;
};

export const SESSION_COOKIE_NAME = 'rc_session';

const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'rifat-center-local-demo-secret';

const USERS: Array<{ username: string; password: string; role: UserRole }> = [
  {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123',
    role: 'admin',
  },
  {
    username: process.env.CUSTOMER_USERNAME || 'musteri',
    password: process.env.CUSTOMER_PASSWORD || 'musteri123',
    role: 'customer',
  },
];

function signPayload(payload: string): string {
  return createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
}

export function authenticateCredentials(username: string, password: string): SessionUser | null {
  const normalized = username.trim().toLowerCase();
  const matched = USERS.find((u) => u.username.toLowerCase() === normalized && u.password === password);
  return matched ? { role: matched.role, username: matched.username } : null;
}

export function createSessionToken(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user), 'utf8').toString('base64url');
  return `${payload}.${signPayload(payload)}`;
}

export function verifySessionToken(token?: string): SessionUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;

  const expectedSig = signPayload(payload);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<SessionUser>;
    if ((parsed.role === 'admin' || parsed.role === 'customer') && typeof parsed.username === 'string') {
      return { role: parsed.role, username: parsed.username };
    }
  } catch {
    return null;
  }
  return null;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const user = await getSessionUser();
  return user?.role === 'admin';
}
