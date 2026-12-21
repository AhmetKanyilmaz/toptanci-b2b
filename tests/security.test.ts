import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AuthConfigurationError,
  authenticateCredentials,
  createSessionToken,
  getSessionSecret,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from '../app/lib/adminAuth';
import { checkLoginRateLimit, resetLoginRateLimit, verifySameOrigin } from '../app/lib/apiSecurity';

const VALID_TEST_SECRET = 'x9K#mP2$vL8qR4@wN7zB5!cF3jH6yT1u';

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const previous: Record<string, string | undefined> = {};
  for (const key of Object.keys(vars)) {
    previous[key] = process.env[key];
    if (vars[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = vars[key];
    }
  }
  try {
    fn();
  } finally {
    for (const key of Object.keys(vars)) {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    }
  }
}

test('Secret validation: missing, empty, weak, and placeholder secrets are rejected', () => {
  withEnv({ ADMIN_SESSION_SECRET: undefined }, () => {
    assert.equal(getSessionSecret(), null);
    assert.throws(() => createSessionToken({ role: 'admin', username: 'admin' }), AuthConfigurationError);
  });

  withEnv({ ADMIN_SESSION_SECRET: '   ' }, () => {
    assert.equal(getSessionSecret(), null);
  });

  withEnv({ ADMIN_SESSION_SECRET: 'rifat-center-local-demo-secret' }, () => {
    assert.equal(getSessionSecret(), null);
  });

  withEnv({ ADMIN_SESSION_SECRET: 'gizli-anahtar' }, () => {
    assert.equal(getSessionSecret(), null);
  });

  withEnv({ ADMIN_SESSION_SECRET: 'short-secret' }, () => {
    assert.equal(getSessionSecret(), null);
  });

  withEnv({ ADMIN_SESSION_SECRET: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }, () => {
    assert.equal(getSessionSecret(), null);
  });

  withEnv({ ADMIN_SESSION_SECRET: 'REPLACE_WITH_AT_LEAST_32_CHAR_RANDOM_SECRET' }, () => {
    assert.equal(getSessionSecret(), null);
  });

  withEnv({ ADMIN_SESSION_SECRET: 'example-secret-value-for-documentation-only-1234' }, () => {
    assert.equal(getSessionSecret(), null);
  });

  withEnv({ ADMIN_SESSION_SECRET: VALID_TEST_SECRET }, () => {
    assert.equal(getSessionSecret(), VALID_TEST_SECRET);
  });
});

test('Production mode rejects default demo credentials even if ENABLE_DEMO_AUTH is set', () => {
  withEnv(
    {
      NODE_ENV: 'production',
      ENABLE_DEMO_AUTH: 'true',
      ADMIN_USERNAME: undefined,
      ADMIN_PASSWORD: undefined,
      ADMIN_PASSWORD_HASH: undefined,
      CUSTOMER_USERNAME: undefined,
      CUSTOMER_PASSWORD: undefined,
      CUSTOMER_PASSWORD_HASH: undefined,
    },
    () => {
      assert.equal(authenticateCredentials('admin', 'admin123'), null);
      assert.equal(authenticateCredentials('musteri', 'musteri123'), null);
    }
  );
});

test('Token creation, verification, expiry, invalid signature, and malformed payload', () => {
  withEnv({ ADMIN_SESSION_SECRET: VALID_TEST_SECRET }, () => {
    const now = 1_700_000_000;
    const token = createSessionToken({ role: 'admin', username: 'yonetici' }, now, 3600);

    // Valid token within TTL
    const verified = verifySessionToken(token, now + 100);
    assert.deepEqual(verified, { role: 'admin', username: 'yonetici' });

    // Expired token
    assert.equal(verifySessionToken(token, now + 3600), null);
    assert.equal(verifySessionToken(token, now + 4000), null);

    // Tampered signature
    const [payload] = token.split('.');
    assert.equal(verifySessionToken(`${payload}.tampered`, now + 10), null);

    // Malformed token structure
    assert.equal(verifySessionToken('not-a-valid-token', now + 10), null);
    assert.equal(verifySessionToken('a.b.c', now + 10), null);
  });
});

test('Demo session token cannot authenticate against server verification without valid server secret', () => {
  withEnv({ ADMIN_SESSION_SECRET: VALID_TEST_SECRET }, () => {
    const fakePayload = Buffer.from(
      JSON.stringify({ role: 'admin', username: 'admin', iat: 1_700_000_000, exp: 1_900_000_000 }),
      'utf8'
    ).toString('base64url');
    assert.equal(verifySessionToken(`${fakePayload}.deadbeef`, 1_700_000_010), null);
  });
});

test('Scrypt password hashing and authentication', () => {
  const adminHash = hashPassword('StrongPass!2026');
  assert.ok(adminHash.startsWith('scrypt$'));
  assert.equal(verifyPassword('StrongPass!2026', adminHash), true);
  assert.equal(verifyPassword('WrongPass', adminHash), false);

  withEnv(
    {
      NODE_ENV: 'production',
      ADMIN_USERNAME: 'realadmin',
      ADMIN_PASSWORD_HASH: adminHash,
      ADMIN_SESSION_SECRET: VALID_TEST_SECRET,
    },
    () => {
      const user = authenticateCredentials('realadmin', 'StrongPass!2026');
      assert.deepEqual(user, { role: 'admin', username: 'realadmin' });
      assert.equal(authenticateCredentials('realadmin', 'WrongPass'), null);
    }
  );
});

test('Rate limiting blocks excessive login attempts and resets cleanly', () => {
  const key = 'test-rate-limit-ip';
  resetLoginRateLimit(key);
  const baseNow = 1_700_000_000_000;

  for (let i = 0; i < 10; i += 1) {
    const res = checkLoginRateLimit(key, baseNow + i * 100);
    assert.equal(res.allowed, true);
  }

  const blocked = checkLoginRateLimit(key, baseNow + 2000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  resetLoginRateLimit(key);
});

test('CSRF / Origin verification rejects cross-origin requests', () => {
  const sameOriginReq = new Request('https://example.com/api/catalog', {
    method: 'PUT',
    headers: { host: 'example.com', origin: 'https://example.com' },
  });
  assert.equal(verifySameOrigin(sameOriginReq), true);

  const crossOriginReq = new Request('https://example.com/api/catalog', {
    method: 'PUT',
    headers: { host: 'example.com', origin: 'https://evil.example.net' },
  });
  assert.equal(verifySameOrigin(crossOriginReq), false);
});
