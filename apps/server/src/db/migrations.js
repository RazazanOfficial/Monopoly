const migrationTimestamp = () => new Date().toISOString();

export const migrations = [
  {
    id: 1,
    name: 'create_phone_users_and_sessions',
    up: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        phone_number TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        phone_verified_at TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        user_agent TEXT,
        ip_address TEXT,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_users_phone_number ON users(phone_number);
      CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
      CREATE INDEX IF NOT EXISTS idx_sessions_revoked_at ON sessions(revoked_at);
    `,
  },
  {
    id: 2,
    name: 'add_phone_otp_auth_foundation',
    up: `
      ALTER TABLE users RENAME COLUMN display_name TO username;

      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username);

      CREATE TABLE IF NOT EXISTS pending_registrations (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        phone_number TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE TABLE IF NOT EXISTS otp_requests (
        id TEXT PRIMARY KEY,
        phone_number TEXT NOT NULL,
        purpose TEXT NOT NULL CHECK (purpose IN ('register', 'password_reset')),
        code_hash TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        last_sent_at TEXT NOT NULL,
        consumed_at TEXT,
        attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE INDEX IF NOT EXISTS idx_pending_registrations_phone_number ON pending_registrations(phone_number);
      CREATE INDEX IF NOT EXISTS idx_pending_registrations_username ON pending_registrations(username);
      CREATE INDEX IF NOT EXISTS idx_pending_registrations_expires_at ON pending_registrations(expires_at);
      CREATE INDEX IF NOT EXISTS idx_otp_requests_phone_purpose ON otp_requests(phone_number, purpose);
      CREATE INDEX IF NOT EXISTS idx_otp_requests_expires_at ON otp_requests(expires_at);
      CREATE INDEX IF NOT EXISTS idx_otp_requests_consumed_at ON otp_requests(consumed_at);
    `,
  },

  {
    id: 3,
    name: 'add_user_role',
    up: `
      ALTER TABLE users
        ADD COLUMN role TEXT NOT NULL DEFAULT 'user'
        CHECK (role IN ('user', 'developer', 'admin', 'owner'));

      CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    `,
  },
];

export function ensureMigrationTable(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
}

export function getAppliedMigrationIds(database) {
  ensureMigrationTable(database);
  return new Set(
    database
      .prepare('SELECT id FROM schema_migrations ORDER BY id ASC')
      .all()
      .map((row) => row.id),
  );
}

export function runMigrations(database, options = {}) {
  const logger = options.logger || console;
  ensureMigrationTable(database);

  const appliedIds = getAppliedMigrationIds(database);
  const pendingMigrations = migrations.filter((migration) => !appliedIds.has(migration.id));

  const applyMigration = database.transaction((migration) => {
    database.exec(migration.up);
    database
      .prepare('INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)')
      .run(migration.id, migration.name, migrationTimestamp());
  });

  for (const migration of pendingMigrations) {
    applyMigration(migration);
    logger.log?.(`[db] applied migration ${migration.id}: ${migration.name}`);
  }

  return {
    applied: pendingMigrations.map((migration) => ({ id: migration.id, name: migration.name })),
    total: migrations.length,
  };
}
