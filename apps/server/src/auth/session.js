import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SESSION_COOKIE_NAME, SESSION_TTL_DAYS } from './constants.js';

const TOKEN_BYTE_LENGTH = 32;

function getSessionTtlMs(env = {}) {
  const days = Number(env.sessionTtlDays || SESSION_TTL_DAYS);
  return days * 24 * 60 * 60 * 1000;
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

export function setSessionCookie(response, session, env = {}) {
  response.cookie(env.sessionCookieName || SESSION_COOKIE_NAME, session.token, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    maxAge: session.maxAgeMs,
    path: '/',
  });
}
