
const DEFAULT_CLIENT_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:1420',
  'http://127.0.0.1:1420',
  'tauri://localhost',
  'http://tauri.localhost',
];

const parsePort = (value) => {
  const numeric = Number(value);
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > 65535) return 4000;
  return numeric;
};

const parseOrigins = (value) => {
  if (!value) return DEFAULT_CLIENT_ORIGINS;
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parsePort(process.env.PORT),
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGINS),
};

export const isAllowedOrigin = (origin) => {
  // Native clients, curl, health checks, and some local tooling may omit Origin.
  if (!origin) return true;
  if (env.clientOrigins.includes('*')) return true;
  return env.clientOrigins.includes(origin);
};
