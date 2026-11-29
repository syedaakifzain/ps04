import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

// Server package root (whether running under src via tsx or dist via node)
const SERVER_ROOT = path.resolve(__dirname, '../..');

const isProduction = process.env.NODE_ENV === 'production';
const oldDemoSecret = 'demo-super-secret-jwt-key-24hr-hackathon-fs-ps04';

let jwtSecret = process.env.JWT_SECRET;
if (isProduction) {
  if (!jwtSecret || jwtSecret === oldDemoSecret) {
    throw new Error('[FATAL CONFIG]: In production, JWT_SECRET must be set and cannot match the demo default.');
  }
} else {
  if (!jwtSecret || jwtSecret === oldDemoSecret) {
    jwtSecret = crypto.randomBytes(32).toString('hex');
    console.warn('[CONFIG WARN]: Development mode using an auto-generated random JWT_SECRET per boot.');
  }
}

const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(SERVER_ROOT, 'data');

const storageDir = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : path.resolve(SERVER_ROOT, 'vault_storage');

export const config = {
  port: parseInt(process.env.PORT || '5001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret,
  dataDir,
  storageDir,
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
};

export function validateStartupConfig(): void {
  if (!config.jwtSecret || config.jwtSecret.length < 16) {
    throw new Error('[STARTUP ERROR]: JWT_SECRET is insufficient or missing.');
  }
}
