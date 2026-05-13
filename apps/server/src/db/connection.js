import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';

export function openDatabase(options = {}) {
  const databasePath = options.databasePath;
  if (!databasePath) throw new Error('databasePath is required to open SQLite.');

  if (databasePath !== ':memory:') {
    mkdirSync(dirname(databasePath), { recursive: true });
  }

  const database = new Database(databasePath);
  database.pragma('foreign_keys = ON');
  database.pragma('busy_timeout = 5000');

  if (databasePath !== ':memory:') {
    database.pragma('journal_mode = WAL');
  }

  return database;
}

export function closeDatabase(database) {
  if (database?.open) database.close();
}
