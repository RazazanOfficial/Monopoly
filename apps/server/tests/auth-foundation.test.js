import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { OTP_CODE_LENGTH, OTP_PURPOSES } from '../src/auth/constants.js';
import { createOtpCode, getOtpCooldownSeconds, hashOtpCode, verifyOtpCode } from '../src/auth/otp.js';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import {
  normalizeIranPhoneNumber,
  normalizeUsername,
  validateOtpCode,
  validatePassword,
  ValidationError,
} from '../src/auth/validators.js';
import { createConsoleSmsProvider } from '../src/services/sms/consoleSmsProvider.js';

describe('phone-first auth foundation', () => {
  it('normalizes Iranian mobile numbers that start with 09 or 9', () => {
    assert.equal(normalizeIranPhoneNumber('09123456789'), '09123456789');
    assert.equal(normalizeIranPhoneNumber('9123456789'), '09123456789');
    assert.equal(normalizeIranPhoneNumber('0912 345 6789'), '09123456789');
  });

  it('rejects non-local Iranian mobile formats for now', () => {
    assert.throws(() => normalizeIranPhoneNumber('+989123456789'), ValidationError);
    assert.throws(() => normalizeIranPhoneNumber('00989123456789'), ValidationError);
    assert.throws(() => normalizeIranPhoneNumber('08123456789'), ValidationError);
  });

  it('normalizes usernames without display name complexity', () => {
    assert.equal(normalizeUsername(' MeriJ_01 '), 'MeriJ_01');
    assert.throws(() => normalizeUsername('ab'), ValidationError);
    assert.throws(() => normalizeUsername('bad name'), ValidationError);
  });

  it('validates the password policy', () => {
    assert.equal(validatePassword('Aa123!', 'Aa123!'), 'Aa123!');
    assert.throws(() => validatePassword('aa123!', 'aa123!'), ValidationError);
    assert.throws(() => validatePassword('AA123!', 'AA123!'), ValidationError);
    assert.throws(() => validatePassword('Aaabcdef!', 'Aaabcdef!'), ValidationError);
    assert.throws(() => validatePassword('Aa123456', 'Aa123456'), ValidationError);
    assert.throws(() => validatePassword('Aa123!', 'Aa123?'), ValidationError);
    assert.throws(() => validatePassword('Aa12345678901234567890!', 'Aa12345678901234567890!'), ValidationError);
  });

  it('hashes and verifies passwords with scrypt', () => {
    const storedHash = hashPassword('Aa123!');
    assert.equal(storedHash.startsWith('scrypt$'), true);
    assert.equal(verifyPassword('Aa123!', storedHash), true);
    assert.equal(verifyPassword('Wrong123!', storedHash), false);
  });

  it('generates and validates 5-digit OTP codes', () => {
    const code = createOtpCode();
    assert.equal(code.length, OTP_CODE_LENGTH);
    assert.match(code, /^\d{5}$/);
    assert.equal(validateOtpCode(code, OTP_CODE_LENGTH), code);
    assert.throws(() => validateOtpCode('123456', OTP_CODE_LENGTH), ValidationError);
  });

  it('hashes and verifies OTP codes by phone number and purpose', () => {
    const expectedHash = hashOtpCode({
      code: '12345',
      phoneNumber: '09123456789',
      purpose: OTP_PURPOSES.REGISTER,
      pepper: 'test-pepper',
    });

    assert.equal(
      verifyOtpCode({
        code: '12345',
        phoneNumber: '09123456789',
        purpose: OTP_PURPOSES.REGISTER,
        pepper: 'test-pepper',
        expectedHash,
      }),
      true,
    );

    assert.equal(
      verifyOtpCode({
        code: '54321',
        phoneNumber: '09123456789',
        purpose: OTP_PURPOSES.REGISTER,
        pepper: 'test-pepper',
        expectedHash,
      }),
      false,
    );
  });

  it('calculates server-side OTP cooldown from last_sent_at', () => {
    const now = new Date('2026-05-13T12:00:00.000Z');
    const lastSentAt = new Date('2026-05-13T11:58:30.000Z').toISOString();

    assert.equal(getOtpCooldownSeconds(lastSentAt, now), 90);
    assert.equal(getOtpCooldownSeconds(new Date('2026-05-13T11:56:00.000Z').toISOString(), now), 0);
  });

  it('keeps the SMS provider swappable while using console output in development', async () => {
    const logs = [];
    const logger = { log: (message) => logs.push(message) };
    const provider = createConsoleSmsProvider({ logger });

    const result = await provider.sendOtp({
      phoneNumber: '09123456789',
      code: '12345',
      purpose: OTP_PURPOSES.REGISTER,
    });

    assert.deepEqual(result, { ok: true, provider: 'console' });
    assert.equal(provider.name, 'console');
    assert.equal(logs.some((message) => String(message).includes('[sms]')), true);
  });
});
