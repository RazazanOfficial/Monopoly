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

describe('forgot password API', () => {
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

  async function createVerifiedUser() {
    await request(server.app)
      .post('/api/auth/register/request-otp')
      .send({
        username: 'ResetUser',
        phoneNumber: '09123456789',
        password: 'Aa123!',
        confirmPassword: 'Aa123!',
      })
      .expect(201);

    const code = sentMessages.at(-1).code;
    await request(server.app)
      .post('/api/auth/register/verify')
      .send({ phoneNumber: '09123456789', code })
      .expect(201);
  }

  it('requests password reset OTP, resets password, and revokes existing sessions', async () => {
    await createVerifiedUser();
    const agent = request.agent(server.app);

    await agent.post('/api/auth/login').send({ phoneNumber: '09123456789', password: 'Aa123!' }).expect(200);
    await agent.get('/api/auth/me').expect(200);

    const otpResponse = await request(server.app)
      .post('/api/auth/password/forgot/request-otp')
      .send({ phoneNumber: '9123456789' })
      .expect(200);

    assert.equal(otpResponse.body.ok, true);
    assert.equal(otpResponse.body.message, 'password_reset_code_sent_if_account_exists');
    assert.equal(otpResponse.body.phoneNumber, '09123456789');
    assert.equal(otpResponse.body.purpose, 'password_reset');

    const resetCode = sentMessages.at(-1).code;
    assert.match(resetCode, /^\d{5}$/);

    const reset = await request(server.app)
      .post('/api/auth/password/forgot/reset')
      .send({
        phoneNumber: '09123456789',
        code: resetCode,
        newPassword: 'Bb123!',
        confirmPassword: 'Bb123!',
      })
      .expect(200);

    assert.equal(reset.body.ok, true);
    assert.equal(reset.body.message, 'password_reset_successful');

    await agent.get('/api/auth/me').expect(401);

    await request(server.app)
      .post('/api/auth/login')
      .send({ phoneNumber: '09123456789', password: 'Aa123!' })
      .expect(401);

    await request(server.app)
      .post('/api/auth/login')
      .send({ phoneNumber: '09123456789', password: 'Bb123!' })
      .expect(200);
  });

  it('applies server-side cooldown to password reset OTP requests', async () => {
    await createVerifiedUser();

    await request(server.app)
      .post('/api/auth/password/forgot/request-otp')
      .send({ phoneNumber: '09123456789' })
      .expect(200);

    const response = await request(server.app)
      .post('/api/auth/password/forgot/request-otp')
      .send({ phoneNumber: '09123456789' })
      .expect(429);

    assert.equal(response.body.error.code, 'OTP_COOLDOWN');
    assert.equal(typeof response.body.error.details.cooldownSeconds, 'number');
  });

  it('returns a generic response for unknown phones without sending an OTP', async () => {
    const response = await request(server.app)
      .post('/api/auth/password/forgot/request-otp')
      .send({ phoneNumber: '09129999999' })
      .expect(200);

    assert.equal(response.body.ok, true);
    assert.equal(response.body.message, 'password_reset_code_sent_if_account_exists');
    assert.equal(sentMessages.length, 0);
  });

  it('rejects invalid reset OTP and weak new passwords', async () => {
    await createVerifiedUser();

    await request(server.app)
      .post('/api/auth/password/forgot/request-otp')
      .send({ phoneNumber: '09123456789' })
      .expect(200);

    const invalidOtp = await request(server.app)
      .post('/api/auth/password/forgot/reset')
      .send({
        phoneNumber: '09123456789',
        code: '00000',
        newPassword: 'Bb123!',
        confirmPassword: 'Bb123!',
      })
      .expect(400);

    assert.equal(invalidOtp.body.error.code, 'INVALID_OTP_CODE');

    const actualCode = sentMessages.at(-1).code;
    const weakPassword = await request(server.app)
      .post('/api/auth/password/forgot/reset')
      .send({
        phoneNumber: '09123456789',
        code: actualCode,
        newPassword: 'weak12',
        confirmPassword: 'weak12',
      })
      .expect(400);

    assert.equal(weakPassword.body.error.code, 'INVALID_PASSWORD');
  });
});
