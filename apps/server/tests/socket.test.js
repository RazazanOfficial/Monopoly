import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { io as createSocketClient } from 'socket.io-client';
import { env } from '../src/config/env.js';
import { closeDatabase } from '../src/db/connection.js';
import { createMonopolyServer } from '../src/createServer.js';

const silentLogger = { log() {}, error() {}, warn() {} };
const TEST_TIMEOUT_MS = 4_000;
const testEnv = { ...env, databasePath: ':memory:' };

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

describe('Socket.IO diagnostics', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = createMonopolyServer({ logger: silentLogger, env: testEnv });

    await new Promise((resolve) => {
      server.httpServer.listen(0, '127.0.0.1', resolve);
    });

    const address = server.httpServer.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.io.close(resolve));
    await new Promise((resolve) => server.httpServer.close(resolve));
    closeDatabase(server.database);
  });

  it('welcomes a connected client and responds to ping acknowledgements', async () => {
    const client = createSocketClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });

    try {
      const welcome = await waitForSocketEvent(client, 'server:welcome');
      assert.equal(typeof welcome.socketId, 'string');
      assert.equal(welcome.message, 'Monopoly realtime server connected.');

      const response = await client.timeout(TEST_TIMEOUT_MS).emitWithAck('client:ping', {
        clientTime: new Date().toISOString(),
      });

      assert.equal(response.ok, true);
      assert.equal(response.event, 'server:pong');
      assert.equal(response.socketId, welcome.socketId);
    } finally {
      client.disconnect();
    }
  });
});
