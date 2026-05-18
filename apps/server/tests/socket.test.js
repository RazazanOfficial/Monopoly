import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, beforeEach, describe, it } from 'node:test';
import { io as createSocketClient } from 'socket.io-client';
import { createSession, getSessionCookieName, revokeSession } from '../src/auth/session.js';
import { hashPassword } from '../src/auth/password.js';
import { env } from '../src/config/env.js';
import { closeDatabase } from '../src/db/connection.js';
import { createMonopolyServer } from '../src/createServer.js';

const silentLogger = { log() {}, error() {}, warn() {} };
const TEST_TIMEOUT_MS = 4_000;
const testEnv = { ...env, databasePath: ':memory:', sessionTtlDays: 30 };

function waitForSocketEvent(socket, eventName) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for ${eventName}`));
    }, TEST_TIMEOUT_MS);

    const cleanup = () => {
      clearTimeout(timeout);
      socket.off(eventName, handleEvent);
      socket.off('connect_error', handleError);
    };

    const handleEvent = (payload) => {
      cleanup();
      resolve(payload);
    };

    const handleError = (error) => {
      cleanup();
      reject(error);
    };

    socket.once(eventName, handleEvent);
    socket.once('connect_error', handleError);
  });
}

function waitForConnectError(socket) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for connect_error'));
    }, TEST_TIMEOUT_MS);

    const cleanup = () => {
      clearTimeout(timeout);
      socket.off('connect', handleConnect);
      socket.off('connect_error', handleError);
    };

    const handleConnect = () => {
      cleanup();
      reject(new Error('Socket unexpectedly connected'));
    };

    const handleError = (error) => {
      cleanup();
      resolve(error);
    };

    socket.once('connect', handleConnect);
    socket.once('connect_error', handleError);
  });
}

function createSocket(baseUrl, options = {}) {
  return createSocketClient(baseUrl, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    timeout: TEST_TIMEOUT_MS,
    ...options,
  });
}

function createVerifiedUser(database, overrides = {}) {
  const user = {
    id: overrides.id || randomUUID(),
    username: overrides.username || 'SocketUser',
    phoneNumber: overrides.phoneNumber || '09123456789',
    passwordHash: overrides.passwordHash || hashPassword('Aa123!'),
    role: overrides.role || 'user',
    phoneVerifiedAt: overrides.phoneVerifiedAt || new Date().toISOString(),
  };

  database
    .prepare(
      `INSERT INTO users (id, username, phone_number, password_hash, role, phone_verified_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(user.id, user.username, user.phoneNumber, user.passwordHash, user.role, user.phoneVerifiedAt);

  return user;
}

function createSessionCookie(database, userId) {
  const session = createSession(database, {
    userId,
    env: testEnv,
    request: {
      get() {
        return 'socket-test';
      },
      ip: '127.0.0.1',
    },
  });

  return {
    session,
    cookieHeader: `${getSessionCookieName(testEnv)}=${encodeURIComponent(session.token)}`,
  };
}

describe('Socket.IO authentication', () => {
  let server;
  let baseUrl;

  beforeEach(async () => {
    if (server) {
      await new Promise((resolve) => server.io.close(resolve));
      await new Promise((resolve) => server.httpServer.close(resolve));
      closeDatabase(server.database);
    }

    server = createMonopolyServer({ logger: silentLogger, env: testEnv });

    await new Promise((resolve) => {
      server.httpServer.listen(0, '127.0.0.1', resolve);
    });

    const address = server.httpServer.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.io.close(resolve));
      await new Promise((resolve) => server.httpServer.close(resolve));
      closeDatabase(server.database);
    }
  });

  it('rejects unauthenticated socket connections', async () => {
    const client = createSocket(baseUrl);

    try {
      const error = await waitForConnectError(client);
      assert.equal(error.message, 'Login is required.');
      assert.equal(error.data.code, 'UNAUTHENTICATED');
    } finally {
      client.disconnect();
    }
  });

  it('welcomes an authenticated client and sets the socket user snapshot', async () => {
    const user = createVerifiedUser(server.database, {
      username: 'SocketPlayer',
      phoneNumber: '09120000001',
      role: 'developer',
    });
    const { cookieHeader } = createSessionCookie(server.database, user.id);

    const client = createSocket(baseUrl, {
      extraHeaders: {
        Cookie: cookieHeader,
      },
    });

    try {
      const welcome = await waitForSocketEvent(client, 'server:welcome');
      assert.equal(typeof welcome.socketId, 'string');
      assert.equal(welcome.message, 'Monopoly realtime server connected.');
      assert.deepEqual(welcome.user, {
        id: user.id,
        username: 'SocketPlayer',
        role: 'developer',
      });

      const response = await client.timeout(TEST_TIMEOUT_MS).emitWithAck('client:ping', {
        clientTime: new Date().toISOString(),
      });

      assert.equal(response.ok, true);
      assert.equal(response.event, 'server:pong');
      assert.equal(response.socketId, welcome.socketId);
      assert.deepEqual(response.user, undefined);
    } finally {
      client.disconnect();
    }
  });

  it('rejects revoked sessions', async () => {
    const user = createVerifiedUser(server.database, { phoneNumber: '09120000002' });
    const { session, cookieHeader } = createSessionCookie(server.database, user.id);
    revokeSession(server.database, { sessionId: session.id });

    const client = createSocket(baseUrl, {
      extraHeaders: {
        Cookie: cookieHeader,
      },
    });

    try {
      const error = await waitForConnectError(client);
      assert.equal(error.data.code, 'UNAUTHENTICATED');
    } finally {
      client.disconnect();
    }
  });
});
