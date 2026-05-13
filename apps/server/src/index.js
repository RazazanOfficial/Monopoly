import { closeDatabase } from './db/connection.js';
import { env } from './config/env.js';
import { createMonopolyServer } from './createServer.js';
import { color, printTable } from './utils/terminal.js';

const server = createMonopolyServer({ env });
const { httpServer } = server;

const shutdown = () => {
  server.io.close();
  httpServer.close(() => {
    closeDatabase(server.database);
    process.exit(0);
  });
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

httpServer.listen(env.port, () => {
  console.log(color.green('Monopoly backend is running'));
  printTable('', [
    { item: 'API', value: `http://localhost:${env.port}/api` },
    { item: 'Health', value: `http://localhost:${env.port}/api/health` },
    { item: 'Socket.IO', value: '/socket.io/' },
    { item: 'Environment', value: env.nodeEnv },
    { item: 'Database', value: env.databasePath },
    { item: 'Migrations applied now', value: String(server.migrationResult.applied.length) },
    { item: 'Allowed origins', value: env.clientOrigins.join(', ') },
  ]);
});
