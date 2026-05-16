import { randomUUID } from 'node:crypto';
import { DEFAULT_USER_ROLE, OTP_PURPOSES, OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS } from './constants.js';
import { createOtpCode, createOtpTimestamps, getOtpCooldownSeconds, hashOtpCode } from './otp.js';
import { hashPassword } from './password.js';
import { normalizeIranPhoneNumber, normalizeUsername, validatePassword } from './validators.js';
import { ApiError } from '../http/errors.js';

const toIso = (date) => date.toISOString();
const nowIso = () => new Date().toISOString();

function getUserByPhone(database, phoneNumber) {
  return database.prepare('SELECT id FROM users WHERE phone_number = ? LIMIT 1').get(phoneNumber);
}

function getUserByUsername(database, username) {
  return database.prepare('SELECT id FROM users WHERE username = ? LIMIT 1').get(username);
}

function getActivePendingRegistrationByUsername(database, username, now) {
  return database
    .prepare(
      `SELECT id, phone_number FROM pending_registrations
       WHERE username = ? AND expires_at > ?
       LIMIT 1`,
    )
    .get(username, toIso(now));
}

function getLatestOtpRequest(database, phoneNumber, purpose) {
  return database
    .prepare(
      `SELECT id, last_sent_at FROM otp_requests
       WHERE phone_number = ? AND purpose = ? AND consumed_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
    )
    .get(phoneNumber, purpose);
}

function assertRegistrationIsAvailable(database, { username, phoneNumber, now }) {
  if (getUserByPhone(database, phoneNumber)) {
    throw new ApiError(409, 'PHONE_ALREADY_REGISTERED', 'Phone number is already registered.');
  }

  if (getUserByUsername(database, username)) {
    throw new ApiError(409, 'USERNAME_ALREADY_TAKEN', 'Username is already taken.');
  }

  const pendingUsername = getActivePendingRegistrationByUsername(database, username, now);
  if (pendingUsername && pendingUsername.phone_number !== phoneNumber) {
    throw new ApiError(409, 'USERNAME_ALREADY_TAKEN', 'Username is already reserved by another registration.');
  }
}

function assertOtpCooldown(database, { phoneNumber, purpose, now }) {
  const latestOtpRequest = getLatestOtpRequest(database, phoneNumber, purpose);
  const cooldownSeconds = getOtpCooldownSeconds(latestOtpRequest?.last_sent_at, now);

  if (cooldownSeconds > 0) {
    throw new ApiError(429, 'OTP_COOLDOWN', 'Please wait before requesting another OTP.', {
      cooldownSeconds,
    });
  }
}

export async function requestRegistrationOtp(options = {}) {
  const { database, env, smsProvider, input, now = new Date() } = options;

  if (!database) throw new Error('database is required');
  if (!env) throw new Error('env is required');
  if (!smsProvider) throw new Error('smsProvider is required');

  const username = normalizeUsername(input?.username);
  const phoneNumber = normalizeIranPhoneNumber(input?.phoneNumber);
  const password = validatePassword(input?.password, input?.confirmPassword);
  const passwordHash = hashPassword(password);
  const purpose = OTP_PURPOSES.REGISTER;

  assertRegistrationIsAvailable(database, { username, phoneNumber, now });
  assertOtpCooldown(database, { phoneNumber, purpose, now });

  const otpCode = createOtpCode();
  const timestamps = createOtpTimestamps(now);
  const otpHash = hashOtpCode({
    code: otpCode,
    phoneNumber,
    purpose,
    pepper: env.otpPepper,
  });

  const pendingRegistrationId = randomUUID();
  const otpRequestId = randomUUID();
  const updateTimestamp = nowIso();

  const saveRequest = database.transaction(() => {
    database
      .prepare(
        `UPDATE otp_requests
         SET consumed_at = ?, updated_at = ?
         WHERE phone_number = ? AND purpose = ? AND consumed_at IS NULL`,
      )
      .run(updateTimestamp, updateTimestamp, phoneNumber, purpose);

    database
      .prepare(
        `INSERT INTO pending_registrations (id, username, phone_number, password_hash, expires_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(phone_number) DO UPDATE SET
           username = excluded.username,
           password_hash = excluded.password_hash,
           expires_at = excluded.expires_at,
           updated_at = excluded.updated_at`,
      )
      .run(pendingRegistrationId, username, phoneNumber, passwordHash, timestamps.expiresAt, updateTimestamp);

    database
      .prepare(
        `INSERT INTO otp_requests (id, phone_number, purpose, code_hash, expires_at, last_sent_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(otpRequestId, phoneNumber, purpose, otpHash, timestamps.expiresAt, timestamps.lastSentAt, updateTimestamp);
  });

  saveRequest();

  await smsProvider.sendOtp({ phoneNumber, code: otpCode, purpose });

  return {
    ok: true,
    message: 'verification_code_sent',
    phoneNumber,
    purpose,
    cooldownSeconds: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000),
    expiresInSeconds: Math.ceil(OTP_TTL_MS / 1000),
    defaultRole: DEFAULT_USER_ROLE,
  };
}
