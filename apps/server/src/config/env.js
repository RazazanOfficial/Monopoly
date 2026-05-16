import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotEnv } from 'dotenv';
import { SESSION_COOKIE_NAME, SESSION_TTL_DAYS } from '../auth/constants.js';

const configDir = dirname(fileURLToPath(import.meta.url));
const serverRoot = resolve(configDir, '../..');

loadDotEnv({ path: resolve(serverRoot, '.env'), quiet: true });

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

const parsePositiveInt = (value, fallback) => {
  const numeric = Number(value);
  if (!Number.isInteger(numeric) || numeric < 1) return fallback;
  return numeric;
};

const parseOrigins = (value) => {
  if (!value) return DEFAULT_CLIENT_ORIGINS;
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const resolveDatabasePath = (value) => {
  if (!value) return resolve(serverRoot, 'data/monopoly.sqlite');
  if (value === ':memory:') return value;
  return resolve(serverRoot, value);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parsePort(process.env.PORT),
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGINS),
  databasePath: resolveDatabasePath(process.env.DATABASE_PATH),
  sessionCookieName: process.env.SESSION_COOKIE_NAME || SESSION_COOKIE_NAME,
  sessionTtlDays: parsePositiveInt(process.env.SESSION_TTL_DAYS, SESSION_TTL_DAYS),
  otpPepper: process.env.OTP_PEPPER || 'development-otp-pepper',
  serverRoot,
};

export const isAllowedOrigin = (origin) => {
  // Native clients, curl, health checks, and some local tooling may omit Origin.
  if (!origin) return true;
  if (env.clientOrigins.includes('*')) return true;
  return env.clientOrigins.includes(origin);
};
