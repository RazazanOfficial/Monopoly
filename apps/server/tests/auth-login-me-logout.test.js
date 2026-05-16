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

describe('login, me, and logout API', () => {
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

  async function createVerifiedUser(payload = {}) {
    const registration = {
      username: 'MeriJ',
      phoneNumber: '09123456789',
      password: 'Aa123!',
      confirmPassword: 'Aa123!',
      ...payload,
    };

    await request(server.app).post('/api/auth/register/request-otp').send(registration).expect(201);
    const code = sentMessages.at(-1).code;
    await request(server.app)
      .post('/api/auth/register/verify')
      .send({ phoneNumber: registration.phoneNumber, code })
      .expect(201);

    return registration;
  }

  it('logs in with phone/password, reads the current user, and logs out', async () => {
    await createVerifiedUser();
    const agent = request.agent(server.app);

    const login = await agent
      .post('/api/auth/login')
      .send({ phoneNumber: '9123456789', password: 'Aa123!' })
      .expect(200);

    assert.equal(login.body.ok, true);
    assert.equal(login.body.message, 'login_successful');
    assert.equal(login.body.user.username, 'MeriJ');
    assert.equal(login.body.user.phoneNumber, '09123456789');
    assert.equal(login.body.user.role, 'user');

    const setCookie = login.headers['set-cookie']?.join('; ');
    assert.match(setCookie, /monopoly_session=/);
    assert.match(setCookie, /HttpOnly/i);

    const me = await agent.get('/api/auth/me').expect(200);
    assert.equal(me.body.ok, true);
    assert.equal(me.body.user.username, 'MeriJ');
    assert.equal(me.body.user.phoneNumber, '09123456789');

    const logout = await agent.post('/api/auth/logout').expect(200);
    assert.equal(logout.body.ok, true);
    assert.equal(logout.body.message, 'logout_successful');

    const revokedSession = server.database.prepare('SELECT revoked_at FROM sessions WHERE revoked_at IS NOT NULL LIMIT 1').get();
    assert.ok(revokedSession.revoked_at);

    const afterLogout = await agent.get('/api/auth/me').expect(401);
    assert.equal(afterLogout.body.error.code, 'UNAUTHENTICATED');
  });

  it('rejects invalid login credentials and unauthenticated me requests', async () => {
    await createVerifiedUser({ username: 'BadLoginUser', phoneNumber: '09121111111' });

    const badPassword = await request(server.app)
      .post('/api/auth/login')
      .send({ phoneNumber: '09121111111', password: 'Wrong123!' })
      .expect(401);

    assert.equal(badPassword.body.error.code, 'INVALID_CREDENTIALS');

    const unknownPhone = await request(server.app)
      .post('/api/auth/login')
      .send({ phoneNumber: '09122222222', password: 'Aa123!' })
      .expect(401);

    assert.equal(unknownPhone.body.error.code, 'INVALID_CREDENTIALS');

    const me = await request(server.app).get('/api/auth/me').expect(401);
    assert.equal(me.body.error.code, 'UNAUTHENTICATED');
  });
});
