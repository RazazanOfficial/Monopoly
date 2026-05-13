import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { closeDatabase, openDatabase } from '../src/db/connection.js';
import { getAppliedMigrationIds, runMigrations } from '../src/db/migrations.js';

const silentLogger = { log() {}, error() {}, warn() {} };

describe('SQLite foundation', () => {
  let tempDir;
  let database;

  before(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'monopoly-db-'));
    database = openDatabase({ databasePath: join(tempDir, 'test.sqlite') });
    runMigrations(database, { logger: silentLogger });
  });

  after(() => {
    closeDatabase(database);
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('creates migration metadata', () => {
    const appliedMigrationIds = getAppliedMigrationIds(database);
    assert.equal(appliedMigrationIds.has(1), true);
  });

  it('creates users and sessions tables', () => {
    const tableNames = database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
      .all()
      .map((row) => row.name);

    assert.equal(tableNames.includes('users'), true);
    assert.equal(tableNames.includes('sessions'), true);
  });

  it('uses a phone-first users schema without email', () => {
    const columns = database.prepare('PRAGMA table_info(users)').all();
    const columnNames = columns.map((column) => column.name);

    assert.equal(columnNames.includes('phone_number'), true);
    assert.equal(columnNames.includes('phone_verified_at'), true);
    assert.equal(columnNames.includes('display_name'), true);
    assert.equal(columnNames.includes('password_hash'), true);
    assert.equal(columnNames.includes('email'), false);
  });

  it('enforces unique phone numbers', () => {
    const insertUser = database.prepare(`
      INSERT INTO users (id, phone_number, display_name, password_hash, phone_verified_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertUser.run('user-1', '+989121111111', 'Player One', 'hash-1', new Date().toISOString());

    assert.throws(() => {
      insertUser.run('user-2', '+989121111111', 'Player Two', 'hash-2', new Date().toISOString());
    }, /UNIQUE constraint failed: users.phone_number/);
  });

  it('enforces session foreign keys', () => {
    assert.throws(() => {
      database
        .prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
        .run('session-test', 'missing-user', 'hash-test', new Date(Date.now() + 60_000).toISOString());
    }, /FOREIGN KEY constraint failed/);
  });
});
