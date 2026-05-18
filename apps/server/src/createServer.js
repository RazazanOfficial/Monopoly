import http from 'node:http';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import { env as defaultEnv, isAllowedOrigin as defaultIsAllowedOrigin } from './config/env.js';
import { openDatabase } from './db/connection.js';
import { runMigrations } from './db/migrations.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createSmsProvider } from './services/sms/index.js';
import { createSocketAuthMiddleware } from './socket/authenticateSocket.js';
import { registerSocketHandlers } from './socket/registerSocketHandlers.js';

const buildHealthPayload = (runtimeEnv = defaultEnv) => ({
  ok: true,
  service: 'monopoly-server',
  environment: runtimeEnv.nodeEnv,
  uptimeSeconds: Math.round(process.uptime()),
  serverTime: new Date().toISOString(),
});

export function createMonopolyServer(options = {}) {
  const runtimeEnv = options.env || defaultEnv;
  const isAllowedOrigin = options.isAllowedOrigin || defaultIsAllowedOrigin;
  const logger = options.logger || console;
  const database = options.database || openDatabase({ databasePath: runtimeEnv.databasePath });
  const smsProvider = options.smsProvider || createSmsProvider({ logger, env: runtimeEnv });

  const migrationResult = runMigrations(database, { logger });
  const app = express();

  const corsOptions = {
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin is not allowed: ${origin}`));
    },
    credentials: true,
  };

  app.use(cors(corsOptions));
  app.use(express.json());

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        callback(null, isAllowedOrigin(origin));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    allowRequest(request, callback) {
      callback(null, isAllowedOrigin(request.headers.origin));
    },
    connectionStateRecovery: {
      maxDisconnectionDuration: 120_000,
      skipMiddlewares: false,
    },
  });

  io.use(createSocketAuthMiddleware({ database, env: runtimeEnv, logger }));
  registerSocketHandlers(io, { logger });

  const healthPayload = () => buildHealthPayload(runtimeEnv);
  const statusPayload = () => ({
    ...healthPayload(),
    socket: {
      path: '/socket.io/',
      connectedClients: io.engine.clientsCount,
    },
  });

  app.get('/api/health', (_request, response) => response.json(healthPayload()));
  app.get('/api/status', (_request, response) => response.json(statusPayload()));
  app.use('/api/auth', createAuthRouter({ database, env: runtimeEnv, smsProvider, logger }));

  return { app, httpServer, io, env: runtimeEnv, database, migrationResult };
}
