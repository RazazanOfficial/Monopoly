import { env } from './config/env.js';
import { createMonopolyServer } from './createServer.js';

const { httpServer } = createMonopolyServer({ env });

httpServer.listen(env.port, () => {
  console.log(`[server] Monopoly realtime server listening on http://localhost:${env.port}`);
  console.log(`[server] Allowed origins: ${env.clientOrigins.join(', ')}`);
});
