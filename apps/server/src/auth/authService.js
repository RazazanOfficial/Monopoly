import { ApiError } from '../http/errors.js';
import { DEFAULT_USER_ROLE, OTP_CODE_LENGTH, OTP_PURPOSES, OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS } from './constants.js';
import { createOtpCode, createOtpTimestamps, getOtpCooldownSeconds, hashOtpCode, verifyOtpCode } from './otp.js';
import { hashPassword, verifyPassword } from './password.js';
import { createSession, getSessionFromRequest, revokeSession, serializeUserSession } from './session.js';
import { normalizeIranPhoneNumber, validateOtpCode, validatePassword } from './validators.js';

const toIso = (date) => date.toISOString();
const INVALID_CREDENTIALS = new ApiError(401, 'INVALID_CREDENTIALS', 'Phone number or password is incorrect.');

function getUserByPhone(database, phoneNumber) {
  return database
    .prepare('SELECT id, username, phone_number, password_hash, role, phone_verified_at FROM users WHERE phone_number = ? LIMIT 1')
    .get(phoneNumber);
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

function assertOtpCooldown(database, { phoneNumber, purpose, now }) {
  const latestOtpRequest = getLatestOtpRequest(database, phoneNumber, purpose);
  const cooldownSeconds = getOtpCooldownSeconds(latestOtpRequest?.last_sent_at, now);

  if (cooldownSeconds > 0) {
    throw new ApiError(429, 'OTP_COOLDOWN', 'Please wait before requesting another OTP.', {
      cooldownSeconds,
    });
  }
}

function createPasswordResetOtp(database, { phoneNumber, purpose, codeHash, timestamps, now }) {
  const nowText = toIso(now);

  database
    .prepare(
      `UPDATE otp_requests
       SET consumed_at = ?, updated_at = ?
       WHERE phone_number = ? AND purpose = ? AND consumed_at IS NULL`,
    )
    .run(nowText, nowText, phoneNumber, purpose);

  database
    .prepare(
      `INSERT INTO otp_requests (id, phone_number, purpose, code_hash, expires_at, last_sent_at, updated_at)
       VALUES (lower(hex(randomblob(16))), ?, ?, ?, ?, ?, ?)`,
    )
    .run(phoneNumber, purpose, codeHash, timestamps.expiresAt, timestamps.lastSentAt, nowText);
}

function validatePasswordResetOtp(database, { env, phoneNumber, code, now }) {
  const purpose = OTP_PURPOSES.PASSWORD_RESET;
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
      .run(toIso(now), otpRequest.id);

    throw new ApiError(400, 'INVALID_OTP_CODE', 'OTP code is invalid.');
  }

  return otpRequest;
}

export function loginWithPassword(options = {}) {
  const { database, env, input, request, now = new Date() } = options;

  if (!database) throw new Error('database is required');
  if (!env) throw new Error('env is required');

  const phoneNumber = normalizeIranPhoneNumber(input?.phoneNumber);
  const password = String(input?.password ?? '');
  const user = getUserByPhone(database, phoneNumber);

  if (!user || !verifyPassword(password, user.password_hash)) {
    throw INVALID_CREDENTIALS;
  }

  const session = createSession(database, { userId: user.id, env, request, now });

  return {
    ok: true,
    message: 'login_successful',
    user: serializeUser(user),
    session,
  };
}

export function getAuthenticatedUser(options = {}) {
  const { database, env, request, now = new Date() } = options;

  if (!database) throw new Error('database is required');
  if (!env) throw new Error('env is required');

  const session = getSessionFromRequest(database, { env, request, now });
  if (!session) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Login is required.');
  }

  return {
    ok: true,
    user: serializeUserSession(session),
  };
}

export function logoutCurrentSession(options = {}) {
  const { database, env, request, now = new Date() } = options;

  if (!database) throw new Error('database is required');
  if (!env) throw new Error('env is required');

  const session = getSessionFromRequest(database, { env, request, now });
  if (session) {
    revokeSession(database, { sessionId: session.session_id, now });
  }

  return {
    ok: true,
    message: 'logout_successful',
  };
}

export async function requestPasswordResetOtp(options = {}) {
  const { database, env, smsProvider, input, now = new Date() } = options;

  if (!database) throw new Error('database is required');
  if (!env) throw new Error('env is required');
  if (!smsProvider) throw new Error('smsProvider is required');

  const phoneNumber = normalizeIranPhoneNumber(input?.phoneNumber);
  const purpose = OTP_PURPOSES.PASSWORD_RESET;
  const user = getUserByPhone(database, phoneNumber);

  if (!user) {
    return {
      ok: true,
      message: 'password_reset_code_sent_if_account_exists',
      phoneNumber,
      purpose,
      cooldownSeconds: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000),
      expiresInSeconds: Math.ceil(OTP_TTL_MS / 1000),
    };
  }

  assertOtpCooldown(database, { phoneNumber, purpose, now });

  const otpCode = createOtpCode();
  const timestamps = createOtpTimestamps(now);
  const codeHash = hashOtpCode({
    code: otpCode,
    phoneNumber,
    purpose,
    pepper: env.otpPepper,
  });

  const saveOtp = database.transaction(() => {
    createPasswordResetOtp(database, { phoneNumber, purpose, codeHash, timestamps, now });
  });

  saveOtp();
  await smsProvider.sendOtp({ phoneNumber, code: otpCode, purpose });

  return {
    ok: true,
    message: 'password_reset_code_sent_if_account_exists',
    phoneNumber,
    purpose,
    cooldownSeconds: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000),
    expiresInSeconds: Math.ceil(OTP_TTL_MS / 1000),
  };
}

export function resetPasswordWithOtp(options = {}) {
  const { database, env, input, now = new Date() } = options;

  if (!database) throw new Error('database is required');
  if (!env) throw new Error('env is required');

  const phoneNumber = normalizeIranPhoneNumber(input?.phoneNumber);
  const code = validateOtpCode(input?.code, OTP_CODE_LENGTH);
  const newPassword = validatePassword(input?.newPassword, input?.confirmPassword);
  const nowText = toIso(now);
  const user = getUserByPhone(database, phoneNumber);

  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'No user was found for this phone number.');
  }

  const otpRequest = validatePasswordResetOtp(database, { env, phoneNumber, code, now });
  const passwordHash = hashPassword(newPassword);

  const resetPassword = database.transaction(() => {
    database
      .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .run(passwordHash, nowText, user.id);

    database
      .prepare('UPDATE otp_requests SET consumed_at = ?, updated_at = ? WHERE id = ?')
      .run(nowText, nowText, otpRequest.id);

    database
      .prepare('UPDATE sessions SET revoked_at = ?, updated_at = ? WHERE user_id = ? AND revoked_at IS NULL')
      .run(nowText, nowText, user.id);
  });

  resetPassword();

  return {
    ok: true,
    message: 'password_reset_successful',
  };
}
