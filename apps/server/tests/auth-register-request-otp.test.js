import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { env } from '../src/config/env.js';
import { closeDatabase } from '../src/db/connection.js';
import { createMonopolyServer } from '../src/createServer.js';

const silentLogger = { log() {}, error() {}, warn() {} };
const testEnv = { ...env, databasePath: ':memory:', otpPepper: 'test-otp-pepper' };

function createCapturingSmsProvider(sentMessages) {
  return {
    name: 'test-capture',
    async sendOtp(message) {
      sentMessages.push(message);
      return { ok: true, provider: 'test-capture' };
    },
  };
}

describe('registration OTP API', () => {
  let server;
  let sentMessages;

  before(() => {
    sentMessages = [];
    server = createMonopolyServer({
      logger: silentLogger,
      env: testEnv,
      smsProvider: createCapturingSmsProvider(sentMessages),
    });
  });

  after(async () => {
    await new Promise((resolve) => server.io.close(resolve));
    closeDatabase(server.database);
  });

  it('creates a pending registration and sends a 5-digit OTP', async () => {
    const response = await request(server.app)
      .post('/api/auth/register/request-otp')
      .send({
        username: 'MeriJ',
        phoneNumber: '9123456789',
        password: 'Aa123!',
        confirmPassword: 'Aa123!',
      })
      .expect(201);

    assert.equal(response.body.ok, true);
    assert.equal(response.body.message, 'verification_code_sent');
    assert.equal(response.body.phoneNumber, '09123456789');
    assert.equal(response.body.cooldownSeconds, 180);
    assert.equal(response.body.expiresInSeconds, 180);
    assert.equal(response.body.defaultRole, 'user');

    assert.equal(sentMessages.length, 1);
    assert.equal(sentMessages[0].phoneNumber, '09123456789');
    assert.equal(sentMessages[0].purpose, 'register');
    assert.match(sentMessages[0].code, /^\d{5}$/);

    const pending = server.database
      .prepare('SELECT username, phone_number, password_hash FROM pending_registrations WHERE phone_number = ?')
      .get('09123456789');

    assert.equal(pending.username, 'MeriJ');
    assert.equal(pending.phone_number, '09123456789');
    assert.equal(String(pending.password_hash).startsWith('scrypt$'), true);
  });

  it('keeps OTP cooldown on the server side', async () => {
    const response = await request(server.app)
      .post('/api/auth/register/request-otp')
      .send({
        username: 'MeriJ',
        phoneNumber: '09123456789',
        password: 'Aa123!',
        confirmPassword: 'Aa123!',
      })
      .expect(429);

    assert.equal(response.body.ok, false);
    assert.equal(response.body.error.code, 'OTP_COOLDOWN');
    assert.equal(typeof response.body.error.details.cooldownSeconds, 'number');
  });

  it('rejects invalid phones and weak passwords', async () => {
    const invalidPhone = await request(server.app)
      .post('/api/auth/register/request-otp')
      .send({
        username: 'PlayerTwo',
        phoneNumber: '+989123456789',
        password: 'Aa123!',
        confirmPassword: 'Aa123!',
      })
      .expect(400);

    assert.equal(invalidPhone.body.error.code, 'INVALID_PHONE_NUMBER');

    const weakPassword = await request(server.app)
      .post('/api/auth/register/request-otp')
      .send({
        username: 'PlayerTwo',
        phoneNumber: '09121111111',
        password: 'aa1234',
        confirmPassword: 'aa1234',
      })
      .expect(400);

    assert.equal(weakPassword.body.error.code, 'INVALID_PASSWORD');
  });

  it('does not allow choosing a role through the registration request API', async () => {
    const response = await request(server.app)
      .post('/api/auth/register/request-otp')
      .send({
        username: 'RoleAttempt',
        phoneNumber: '09122222222',
        password: 'Aa123!',
        confirmPassword: 'Aa123!',
        role: 'owner',
      })
      .expect(201);

    assert.equal(response.body.defaultRole, 'user');

    const pendingColumns = server.database.prepare('PRAGMA table_info(pending_registrations)').all();
    assert.equal(
      pendingColumns.some((column) => column.name === 'role'),
      false,
    );
  });
});
