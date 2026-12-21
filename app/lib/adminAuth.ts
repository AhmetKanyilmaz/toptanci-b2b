import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export type UserRole = 'admin' | 'customer';

export type SessionUser = {
  role: UserRole;
  username: string;
};

export type SessionTokenPayload = SessionUser & {
  iat: number;
  exp: number;
};

export const SESSION_COOKIE_NAME = 'rc_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours
export const MIN_SECRET_LENGTH = 32;

const KNOWN_PLACEHOLDER_SECRET_HASHES = new Set([
  // SHA-256 of legacy hardcoded demo secret
  '9627fdc7ba6d45e9968160eed1cf9dd9c66a993e7f919a6a3029b21c72081c21',
]);

const KNOWN_PLACEHOLDER_SECRETS = new Set([
  'gizli-anahtar',
  'secret',
  'changeme',
  'default',
  'default-secret',
  'test-secret',
  'admin-secret',
  'session-secret',
  'your-secret-here',
  'replace_with_at_least_32_char_random_secret',
  '12345678901234567890123456789012',
]);

const PLACEHOLDER_SUBSTRINGS = [
  'replace_with',
  'replace-with',
  'placeholder',
  'example_secret',
  'example-secret',
  'your_secret',
  'your-secret',
  'changeme',
];

export class AuthConfigurationError extends Error {
  constructor(message = 'Sunucu kimlik doğrulama yapılandırması eksik veya geçersiz.') {
    super(message);
    this.name = 'AuthConfigurationError';
  }
}

/**
 * Validates and returns the HMAC session signing secret from environment variables.
 * Rejects missing, short, low-entropy, or known placeholder values.
 */
export function getSessionSecret(): string | null {
  const raw = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!raw) return null;
  if (raw.length < MIN_SECRET_LENGTH) return null;
  const lower = raw.toLowerCase();
  if (KNOWN_PLACEHOLDER_SECRETS.has(lower)) return null;
  if (PLACEHOLDER_SUBSTRINGS.some((token) => lower.includes(token))) return null;
  const rawHash = createHash('sha256').update(lower).digest('hex');
  if (KNOWN_PLACEHOLDER_SECRET_HASHES.has(rawHash)) return null;
  // Reject trivial single-character or low-entropy repeated secrets
  if (new Set(raw).size < 8) return null;
  return raw;
}

export function requireSessionSecret(): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new AuthConfigurationError();
  }
  return secret;
}

/**
 * Hashes a plaintext password using scrypt with a random 16-byte salt.
 * Format: scrypt$<saltHex>$<hashHex>
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verifies a plaintext password against a scrypt hash or constant-time plain comparison.
 */
export function verifyPassword(password: string, storedSecretOrHash: string): boolean {
  if (!password || !storedSecretOrHash) return false;

  if (storedSecretOrHash.startsWith('scrypt$')) {
    const parts = storedSecretOrHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;
    try {
      const derived = scryptSync(password, salt, 64);
      const expected = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expected.length) return false;
      return timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  const inputHash = scryptSync(password, 'constant-time-cmp-salt', 32);
  const storedHash = scryptSync(storedSecretOrHash, 'constant-time-cmp-salt', 32);
  return timingSafeEqual(inputHash, storedHash);
}

type ConfiguredUser = {
  username: string;
  passwordOrHash: string;
  role: UserRole;
};

function getConfiguredUsers(): ConfiguredUser[] {
  const isProd = process.env.NODE_ENV === 'production';
  const allowDemoAuth = !isProd && process.env.ENABLE_DEMO_AUTH === 'true';
  const users: ConfiguredUser[] = [];

  const adminUsername = process.env.ADMIN_USERNAME?.trim() || (allowDemoAuth ? 'admin' : '');
  const adminSecret =
    process.env.ADMIN_PASSWORD_HASH?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    (allowDemoAuth ? 'admin123' : '');

  if (adminUsername && adminSecret) {
    users.push({ username: adminUsername, passwordOrHash: adminSecret, role: 'admin' });
  }

  const customerUsername = process.env.CUSTOMER_USERNAME?.trim() || (allowDemoAuth ? 'musteri' : '');
  const customerSecret =
    process.env.CUSTOMER_PASSWORD_HASH?.trim() ||
    process.env.CUSTOMER_PASSWORD?.trim() ||
    (allowDemoAuth ? 'musteri123' : '');

  if (customerUsername && customerSecret) {
    users.push({ username: customerUsername, passwordOrHash: customerSecret, role: 'customer' });
  }

  return users;
}

export function authenticateCredentials(username: string, password: string): SessionUser | null {
  const normalized = username.trim().toLowerCase();
  if (!normalized || !password || normalized.length > 100 || password.length > 200) {
    return null;
  }

  const users = getConfiguredUsers();
  for (const user of users) {
    if (user.username.toLowerCase() === normalized && verifyPassword(password, user.passwordOrHash)) {
      return { role: user.role, username: user.username };
    }
  }
  return null;
}

function signPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

export function createSessionToken(
  user: SessionUser,
  nowSeconds = Math.floor(Date.now() / 1000),
  ttlSeconds = SESSION_TTL_SECONDS
): string {
  const secret = requireSessionSecret();
  const tokenPayload: SessionTokenPayload = {
    role: user.role,
    username: user.username,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(tokenPayload), 'utf8').toString('base64url');
  return `${encoded}.${signPayload(encoded, secret)}`;
}

export function verifySessionToken(
  token?: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): SessionUser | null {
  if (!token || typeof token !== 'string') return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  const expectedSig = signPayload(payload, secret);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<SessionTokenPayload>;
    if (
      (parsed.role !== 'admin' && parsed.role !== 'customer') ||
      typeof parsed.username !== 'string' ||
      !parsed.username.trim() ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.iat) ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }

    if (nowSeconds >= parsed.exp) {
      return null;
    }
    if (parsed.iat > nowSeconds + 60) {
      return null;
    }

    return { role: parsed.role, username: parsed.username };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const user = await getSessionUser();
  return user?.role === 'admin';
}
