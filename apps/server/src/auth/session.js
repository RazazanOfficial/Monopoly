import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SESSION_COOKIE_NAME, SESSION_TTL_DAYS } from './constants.js';

const TOKEN_BYTE_LENGTH = 32;

function getSessionTtlMs(env = {}) {
  const days = Number(env.sessionTtlDays || SESSION_TTL_DAYS);
  return days * 24 * 60 * 60 * 1000;
}

function parseCookieHeader(cookieHeader = '') {
  return String(cookieHeader)
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((cookies, part) => {
      const separatorIndex = part.indexOf('=');
      if (separatorIndex === -1) return cookies;

      const key = part.slice(0, separatorIndex).trim();
      const value = part.slice(separatorIndex + 1).trim();
      if (!key) return cookies;

      try {
        cookies[key] = decodeURIComponent(value);
      } catch {
        cookies[key] = value;
      }

      return cookies;
    }, {});
}

export function createSessionToken() {
  return randomBytes(TOKEN_BYTE_LENGTH).toString('base64url');
}

export function hashSessionToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function createSession(database, options = {}) {
  const { userId, env, request, now = new Date() } = options;
  if (!database) throw new Error('database is required');
  if (!userId) throw new Error('userId is required');

  const token = createSessionToken();
  const tokenHash = hashSessionToken(token);
  const sessionId = randomUUID();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + getSessionTtlMs(env)).toISOString();
  const userAgent = request?.get?.('user-agent') || null;
  const ipAddress = request?.ip || request?.socket?.remoteAddress || null;

  database
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip_address, expires_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(sessionId, userId, tokenHash, userAgent, ipAddress, expiresAt, createdAt);

  return {
    id: sessionId,
    token,
    tokenHash,
    expiresAt,
    maxAgeMs: getSessionTtlMs(env),
  };
}

export function getSessionCookieName(env = {}) {
  return env.sessionCookieName || SESSION_COOKIE_NAME;
}

export function getSessionTokenFromRequest(request, env = {}) {
  const cookieName = getSessionCookieName(env);
  const cookies = parseCookieHeader(request?.headers?.cookie);
  return cookies[cookieName] || null;
}

export function getSessionFromRequest(database, options = {}) {
  const { env, request, now = new Date() } = options;
  if (!database) throw new Error('database is required');

  const token = getSessionTokenFromRequest(request, env);
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const session = database
    .prepare(
      `SELECT
         sessions.id AS session_id,
         sessions.user_id,
         sessions.expires_at,
         sessions.revoked_at,
         users.id AS id,
         users.username,
         users.phone_number,
         users.role,
         users.phone_verified_at
       FROM sessions
       INNER JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ?
       LIMIT 1`,
    )
    .get(tokenHash);

  if (!session) return null;
  if (session.revoked_at) return null;
  if (new Date(session.expires_at).getTime() <= now.getTime()) return null;

  return session;
}

export function serializeUserSession(session) {
  return {
    id: session.id,
    username: session.username,
    phoneNumber: session.phone_number,
    role: session.role,
    phoneVerifiedAt: session.phone_verified_at,
  };
}

export function revokeSession(database, options = {}) {
  const { sessionId, now = new Date() } = options;
  if (!database) throw new Error('database is required');
  if (!sessionId) return { changes: 0 };

  const nowText = now.toISOString();
  return database
    .prepare('UPDATE sessions SET revoked_at = ?, updated_at = ? WHERE id = ? AND revoked_at IS NULL')
    .run(nowText, nowText, sessionId);
}

export function setSessionCookie(response, session, env = {}) {
  response.cookie(getSessionCookieName(env), session.token, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    maxAge: session.maxAgeMs,
    path: '/',
  });
}

export function clearSessionCookie(response, env = {}) {
  response.clearCookie(getSessionCookieName(env), {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
  });
}
