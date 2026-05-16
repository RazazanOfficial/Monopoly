import { randomUUID } from 'node:crypto';
import { DEFAULT_USER_ROLE, OTP_CODE_LENGTH, OTP_PURPOSES, OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS } from './constants.js';
import { createOtpCode, createOtpTimestamps, getOtpCooldownSeconds, hashOtpCode, verifyOtpCode } from './otp.js';
import { hashPassword } from './password.js';
import { normalizeIranPhoneNumber, normalizeUsername, validateOtpCode, validatePassword } from './validators.js';
import { ApiError } from '../http/errors.js';
import { createSession } from './session.js';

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


function getPendingRegistration(database, phoneNumber, now) {
  return database
    .prepare(
      `SELECT id, username, phone_number, password_hash, expires_at
       FROM pending_registrations
       WHERE phone_number = ? AND expires_at > ?
       LIMIT 1`,
    )
    .get(phoneNumber, toIso(now));
}

function getLatestActiveOtpRequest(database, phoneNumber, purpose) {
  return database
    .prepare(
      `SELECT id, code_hash, expires_at, consumed_at, attempt_count
       FROM otp_requests
       WHERE phone_number = ? AND purpose = ? AND consumed_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
    )
    .get(phoneNumber, purpose);
}

function serializeUser(row) {
  return {
    id: row.id,
    username: row.username,
    phoneNumber: row.phone_number,
    role: row.role || DEFAULT_USER_ROLE,
    phoneVerifiedAt: row.phone_verified_at,
  };
}

export function verifyRegistrationOtp(options = {}) {
  const { database, env, input, request, now = new Date() } = options;

  if (!database) throw new Error('database is required');
  if (!env) throw new Error('env is required');

  const phoneNumber = normalizeIranPhoneNumber(input?.phoneNumber);
  const code = validateOtpCode(input?.code, OTP_CODE_LENGTH);
  const purpose = OTP_PURPOSES.REGISTER;
  const nowText = toIso(now);

  if (getUserByPhone(database, phoneNumber)) {
    throw new ApiError(409, 'PHONE_ALREADY_REGISTERED', 'Phone number is already registered.');
  }

  const pendingRegistration = getPendingRegistration(database, phoneNumber, now);
  if (!pendingRegistration) {
    throw new ApiError(404, 'PENDING_REGISTRATION_NOT_FOUND', 'No active pending registration was found for this phone number.');
  }

  if (getUserByUsername(database, pendingRegistration.username)) {
    throw new ApiError(409, 'USERNAME_ALREADY_TAKEN', 'Username is already taken.');
  }

  const otpRequest = getLatestActiveOtpRequest(database, phoneNumber, purpose);
  if (!otpRequest) {
    throw new ApiError(404, 'OTP_NOT_FOUND', 'No active OTP was found for this phone number.');
  }

  if (new Date(otpRequest.expires_at).getTime() <= now.getTime()) {
    throw new ApiError(410, 'OTP_EXPIRED', 'OTP code has expired.');
  }

  const isValidOtp = verifyOtpCode({
    code,
    phoneNumber,
    purpose,
    pepper: env.otpPepper,
    expectedHash: otpRequest.code_hash,
  });

  if (!isValidOtp) {
    database
      .prepare('UPDATE otp_requests SET attempt_count = attempt_count + 1, updated_at = ? WHERE id = ?')
      .run(nowText, otpRequest.id);

    throw new ApiError(400, 'INVALID_OTP_CODE', 'OTP code is invalid.');
  }

  const userId = randomUUID();
  let createdUser;
  let session;

  const finalizeRegistration = database.transaction(() => {
    database
      .prepare(
        `INSERT INTO users (id, phone_number, username, password_hash, phone_verified_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        userId,
        phoneNumber,
        pendingRegistration.username,
        pendingRegistration.password_hash,
        nowText,
        nowText,
      );

    database
      .prepare('UPDATE otp_requests SET consumed_at = ?, updated_at = ? WHERE id = ?')
      .run(nowText, nowText, otpRequest.id);

    database.prepare('DELETE FROM pending_registrations WHERE phone_number = ?').run(phoneNumber);

    session = createSession(database, { userId, env, request, now });

    createdUser = database
      .prepare('SELECT id, username, phone_number, role, phone_verified_at FROM users WHERE id = ?')
      .get(userId);
  });

  finalizeRegistration();

  return {
    ok: true,
    message: 'registration_verified',
    user: serializeUser(createdUser),
    session,
  };
}
