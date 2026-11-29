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

export interface RecipientConfig {
  id: string;
  name: string;
  secret: string;
}

// Default demo recipient key for the scholarship portal
const DEFAULT_DEMO_RECIPIENTS: RecipientConfig[] = [
  {
    id: 'state-merit-scholarship',
    name: 'State Higher Education Merit Scholarship Portal',
    secret: process.env.RECIPIENT_SECRET_STATE_MERIT || 'demo-recipient-key-state-merit-2026',
  },
  {
    id: 'apex-financial-technologies',
    name: 'Apex Financial Technologies Global',
    secret: process.env.RECIPIENT_SECRET_APEX || 'demo-recipient-key-apex-fintech-2026',
  },
];

let recipients: RecipientConfig[] = DEFAULT_DEMO_RECIPIENTS;
if (process.env.RECIPIENTS) {
  try {
    recipients = JSON.parse(process.env.RECIPIENTS);
  } catch (err) {
    console.warn('[CONFIG WARN]: Failed to parse RECIPIENTS env JSON, falling back to default demo recipients.');
  }
}

const allowedCallbackOrigins = (process.env.ALLOWED_CALLBACK_ORIGINS || 'http://localhost:5173,http://localhost:5174,http://localhost:5175')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const config = {
  port: parseInt(process.env.PORT || '5001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret,
  dataDir,
  storageDir,
  recipients,
  allowedCallbackOrigins,
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
};

export function validateStartupConfig(): void {
  if (!config.jwtSecret || config.jwtSecret.length < 16) {
    throw new Error('[STARTUP ERROR]: JWT_SECRET is insufficient or missing.');
  }
}
