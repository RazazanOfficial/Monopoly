import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = Object.freeze({ N: 16384, r: 8, p: 1 });
const HASH_PREFIX = 'scrypt';

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(String(password), salt, KEY_LENGTH, SCRYPT_OPTIONS).toString('hex');
  return [HASH_PREFIX, SCRYPT_OPTIONS.N, SCRYPT_OPTIONS.r, SCRYPT_OPTIONS.p, salt, hash].join('$');
}

export function verifyPassword(password, storedHash) {
  const [prefix, n, r, p, salt, expectedHash] = String(storedHash ?? '').split('$');
  if (prefix !== HASH_PREFIX || !salt || !expectedHash) return false;

  const hash = scryptSync(String(password), salt, KEY_LENGTH, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  const expected = Buffer.from(expectedHash, 'hex');

  if (hash.length !== expected.length) return false;
  return timingSafeEqual(hash, expected);
}
