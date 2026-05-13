import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { env } from '../src/config/env.js';
import { closeDatabase } from '../src/db/connection.js';
import { createMonopolyServer } from '../src/createServer.js';

const silentLogger = { log() {}, error() {}, warn() {} };
const testEnv = { ...env, databasePath: ':memory:' };

describe('HTTP API', () => {
  let server;

  before(() => {
    server = createMonopolyServer({ logger: silentLogger, env: testEnv });
  });

  after(async () => {
    await new Promise((resolve) => server.io.close(resolve));
    closeDatabase(server.database);
  });

  it('returns health information under the API prefix', async () => {
    const response = await request(server.app).get('/api/health').expect(200);

    assert.equal(response.body.ok, true);
    assert.equal(response.body.service, 'monopoly-server');
    assert.equal(typeof response.body.serverTime, 'string');
  });

  it('does not expose the legacy root health endpoint', async () => {
    await request(server.app).get('/health').expect(404);
  });

  it('returns API status with socket diagnostics', async () => {
    const response = await request(server.app).get('/api/status').expect(200);

    assert.equal(response.body.ok, true);
    assert.equal(response.body.socket.path, '/socket.io/');
    assert.equal(typeof response.body.socket.connectedClients, 'number');
  });

  it('does not expose Swagger or OpenAPI endpoints', async () => {
    await request(server.app).get('/api/docs').expect(404);
    await request(server.app).get('/api/openapi.json').expect(404);
  });
});
