import { env } from '../config/env.js';
import { openDatabase, closeDatabase } from './connection.js';
import { runMigrations } from './migrations.js';
import { color, printTable } from '../utils/terminal.js';

const database = openDatabase({ databasePath: env.databasePath });

try {
  const result = runMigrations(database);

  printTable('SQLite migration result', [
    { item: color.cyan('database'), value: env.databasePath },
    { item: color.cyan('applied now'), value: color.green(String(result.applied.length)) },
    { item: color.cyan('total migrations'), value: color.green(String(result.total)) },
  ]);
} finally {
  closeDatabase(database);
}
