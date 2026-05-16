import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { env } from '../src/config/env.js';
import { closeDatabase } from '../src/db/connection.js';
import { createMonopolyServer } from '../src/createServer.js';

const silentLogger = { log() {}, error() {}, warn() {} };
const testEnv = { ...env, databasePath: ':memory:', otpPepper: 'test-otp-pepper', sessionTtlDays: 30 };

function createCapturingSmsProvider(sentMessages) {
  return {
    name: 'test-capture',
    async sendOtp(message) {
      sentMessages.push(message);
      return { ok: true, provider: 'test-capture' };
    },
  };
}

describe('registration OTP verification API', () => {
  let server;
  let sentMessages;

  beforeEach(async () => {
    if (server) {
      await new Promise((resolve) => server.io.close(resolve));
      closeDatabase(server.database);
    }

    sentMessages = [];
    server = createMonopolyServer({
      logger: silentLogger,
      env: testEnv,
      smsProvider: createCapturingSmsProvider(sentMessages),
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.io.close(resolve));
      closeDatabase(server.database);
    }
  });

  async function requestOtp(payload = {}) {
    await request(server.app)
      .post('/api/auth/register/request-otp')
      .send({
        username: 'MeriJ',
        phoneNumber: '9123456789',
        password: 'Aa123!',
        confirmPassword: 'Aa123!',
        ...payload,
      })
      .expect(201);

    return sentMessages.at(-1).code;
  }

  it('verifies OTP, creates a user with role=user, and signs in with an HttpOnly cookie', async () => {
    const code = await requestOtp();

    const response = await request(server.app)
      .post('/api/auth/register/verify')
      .send({ phoneNumber: '09123456789', code })
      .expect(201);

    assert.equal(response.body.ok, true);
    assert.equal(response.body.message, 'registration_verified');
    assert.equal(response.body.user.username, 'MeriJ');
    assert.equal(response.body.user.phoneNumber, '09123456789');
    assert.equal(response.body.user.role, 'user');
    assert.match(response.body.user.phoneVerifiedAt, /^\d{4}-\d{2}-\d{2}T/);

    const setCookie = response.headers['set-cookie']?.join('; ');
    assert.match(setCookie, /monopoly_session=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);

    const user = server.database
      .prepare('SELECT username, phone_number, role, phone_verified_at FROM users WHERE phone_number = ?')
      .get('09123456789');

    assert.equal(user.username, 'MeriJ');
    assert.equal(user.role, 'user');
    assert.ok(user.phone_verified_at);

    const pending = server.database
      .prepare('SELECT id FROM pending_registrations WHERE phone_number = ?')
      .get('09123456789');
    assert.equal(pending, undefined);

    const consumedOtp = server.database
      .prepare('SELECT consumed_at FROM otp_requests WHERE phone_number = ?')
      .get('09123456789');
    assert.ok(consumedOtp.consumed_at);

    const session = server.database
      .prepare('SELECT user_id, token_hash, revoked_at FROM sessions LIMIT 1')
      .get();
    assert.equal(session.user_id, response.body.user.id);
    assert.match(session.token_hash, /^[a-f0-9]{64}$/);
    assert.equal(session.revoked_at, null);
  });

  it('rejects an invalid OTP and increments attempt_count', async () => {
    await requestOtp({ phoneNumber: '09121111111', username: 'WrongOtpUser' });

    const response = await request(server.app)
      .post('/api/auth/register/verify')
      .send({ phoneNumber: '09121111111', code: '00000' })
      .expect(400);

    assert.equal(response.body.ok, false);
    assert.equal(response.body.error.code, 'INVALID_OTP_CODE');

    const otp = server.database
      .prepare('SELECT attempt_count, consumed_at FROM otp_requests WHERE phone_number = ?')
      .get('09121111111');

    assert.equal(otp.attempt_count, 1);
    assert.equal(otp.consumed_at, null);
  });

  it('rejects verification when no active pending registration exists', async () => {
    const response = await request(server.app)
      .post('/api/auth/register/verify')
      .send({ phoneNumber: '09129999999', code: '12345' })
      .expect(404);

    assert.equal(response.body.error.code, 'PENDING_REGISTRATION_NOT_FOUND');
  });
});
