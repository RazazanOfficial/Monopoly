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
    assert.equal(appliedMigrationIds.has(2), true);
    assert.equal(appliedMigrationIds.has(3), true);
  });

  it('creates auth-related tables', () => {
    const tableNames = database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
      .all()
      .map((row) => row.name);

    assert.equal(tableNames.includes('users'), true);
    assert.equal(tableNames.includes('sessions'), true);
    assert.equal(tableNames.includes('pending_registrations'), true);
    assert.equal(tableNames.includes('otp_requests'), true);
  });

  it('uses a phone-first users schema with username and without email/display_name', () => {
    const columns = database.prepare('PRAGMA table_info(users)').all();
    const columnNames = columns.map((column) => column.name);

    assert.equal(columnNames.includes('phone_number'), true);
    assert.equal(columnNames.includes('phone_verified_at'), true);
    assert.equal(columnNames.includes('username'), true);
    assert.equal(columnNames.includes('password_hash'), true);
    assert.equal(columnNames.includes('role'), true);
    assert.equal(columnNames.includes('display_name'), false);
    assert.equal(columnNames.includes('email'), false);
  });

  it('enforces unique phone numbers and usernames', () => {
    const insertUser = database.prepare(`
      INSERT INTO users (id, phone_number, username, password_hash, phone_verified_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertUser.run('user-1', '09121111111', 'PlayerOne', 'hash-1', new Date().toISOString());

    const createdUser = database.prepare('SELECT role FROM users WHERE id = ?').get('user-1');
    assert.equal(createdUser.role, 'user');

    assert.throws(() => {
      insertUser.run('user-2', '09121111111', 'PlayerTwo', 'hash-2', new Date().toISOString());
    }, /UNIQUE constraint failed: users.phone_number/);

    assert.throws(() => {
      insertUser.run('user-3', '09122222222', 'PlayerOne', 'hash-3', new Date().toISOString());
    }, /UNIQUE constraint failed: users.username/);
  });

  it('restricts user roles to server-owned values', () => {
    assert.throws(() => {
      database
        .prepare(
          `INSERT INTO users (id, phone_number, username, password_hash, phone_verified_at, role)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run('user-role-test', '09129999999', 'RoleTester', 'hash-role', new Date().toISOString(), 'superuser');
    }, /CHECK constraint failed/);
  });

  it('creates pending registrations with unique phone and username', () => {
    const insertPendingRegistration = database.prepare(`
      INSERT INTO pending_registrations (id, username, phone_number, password_hash, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertPendingRegistration.run(
      'pending-1',
      'PendingOne',
      '09123333333',
      'hash-1',
      new Date(Date.now() + 180_000).toISOString(),
    );

    assert.throws(() => {
      insertPendingRegistration.run(
        'pending-2',
        'PendingOne',
        '09124444444',
        'hash-2',
        new Date(Date.now() + 180_000).toISOString(),
      );
    }, /UNIQUE constraint failed: pending_registrations.username/);
  });

  it('creates OTP requests with supported purposes only', () => {
    const insertOtp = database.prepare(`
      INSERT INTO otp_requests (id, phone_number, purpose, code_hash, expires_at, last_sent_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const now = new Date().toISOString();
    insertOtp.run('otp-1', '09125555555', 'register', 'hash-1', now, now);
    insertOtp.run('otp-2', '09125555555', 'password_reset', 'hash-2', now, now);

    assert.throws(() => {
      insertOtp.run('otp-3', '09125555555', 'login', 'hash-3', now, now);
    }, /CHECK constraint failed/);
  });

  it('enforces session foreign keys', () => {
    assert.throws(() => {
      database
        .prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
        .run('session-test', 'missing-user', 'hash-test', new Date(Date.now() + 60_000).toISOString());
    }, /FOREIGN KEY constraint failed/);
  });
});
