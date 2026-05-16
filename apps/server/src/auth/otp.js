import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { OTP_CODE_LENGTH, OTP_PURPOSES, OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS } from './constants.js';
import { ValidationError, validateOtpCode } from './validators.js';

export function createOtpCode(length = OTP_CODE_LENGTH) {
  const max = 10 ** length;
  return String(randomInt(0, max)).padStart(length, '0');
}

export function assertOtpPurpose(purpose) {
  if (!Object.values(OTP_PURPOSES).includes(purpose)) {
    throw new ValidationError('INVALID_OTP_PURPOSE', 'OTP purpose is not supported.');
  }

  return purpose;
}

export function hashOtpCode({ code, phoneNumber, purpose, pepper }) {
  const normalizedCode = validateOtpCode(code, OTP_CODE_LENGTH);
  const normalizedPurpose = assertOtpPurpose(purpose);
  const secret = String(pepper || 'development-otp-pepper');

  return createHmac('sha256', secret)
    .update(`${normalizedPurpose}:${phoneNumber}:${normalizedCode}`)
    .digest('hex');
}

export function verifyOtpCode({ code, phoneNumber, purpose, pepper, expectedHash }) {
  const actualHash = hashOtpCode({ code, phoneNumber, purpose, pepper });
  const actual = Buffer.from(actualHash, 'hex');
  const expected = Buffer.from(String(expectedHash ?? ''), 'hex');

  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function createOtpTimestamps(now = new Date()) {
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();

  return {
    createdAt,
    lastSentAt: createdAt,
    expiresAt,
    cooldownUntil: new Date(now.getTime() + OTP_RESEND_COOLDOWN_MS).toISOString(),
  };
}

export function getOtpCooldownSeconds(lastSentAt, now = new Date()) {
  if (!lastSentAt) return 0;

  const resendAt = new Date(lastSentAt).getTime() + OTP_RESEND_COOLDOWN_MS;
  const remainingMs = resendAt - now.getTime();
  return Math.max(0, Math.ceil(remainingMs / 1000));
}
