const path = require('path');
const dotenv = require('dotenv');

// Load .env from project root or current working directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config(); // fallback to local backend/.env if present

const isTest = process.env.NODE_ENV === 'test';

// Resolve host: fallback alumni_postgres to 127.0.0.1 when running tests on host machine
const resolveDbHost = () => {
  if (process.env.TEST_DB_HOST) return process.env.TEST_DB_HOST;
  if (isTest && (process.env.DB_HOST === 'alumni_postgres' || !process.env.DB_HOST)) {
    return '127.0.0.1';
  }
  return process.env.DB_HOST || 'alumni_postgres';
};

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  host: process.env.HOST || '0.0.0.0',
  appName: process.env.APP_NAME || 'Alumni Tracking System',
  appUrl: process.env.APP_URL || '',
  auth: {
    jwtSecret: process.env.JWT_SECRET || 'alumni_hub_dev_jwt_secret_change_in_prod',
    jwtExpiresInSeconds: parseInt(process.env.JWT_EXPIRES_IN_SECONDS || '86400', 10),
    cookieName: process.env.AUTH_COOKIE_NAME || 'alumni_token',
  },
  db: {
    connectionString: process.env.DATABASE_URL || null,
    host: resolveDbHost(),
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'alumni_user',
    password: process.env.DB_PASSWORD || 'alumni_secure_password',
    database: process.env.DB_NAME || 'alumni_db',
    ssl:
      process.env.DB_SSL === 'false'
        ? false
        : process.env.DB_SSL === 'true' ||
            (Boolean(process.env.DATABASE_URL) && process.env.NODE_ENV === 'production')
          ? { rejectUnauthorized: false }
          : false,
  },
  mail: {
    host: process.env.MAIL_HOST || 'sandbox.smtp.mailtrap.io',
    port: parseInt(process.env.MAIL_PORT || '2525', 10),
    user: process.env.MAIL_USER || '',
    pass: process.env.MAIL_PASS || '',
    from: process.env.MAIL_FROM || 'Alumni Hub <no-reply@alumnihub.edu>',
  },
  insight: {
    apiUrl: process.env.EXTERNAL_INSIGHT_API_URL || 'https://api.adviceslip.com/advice',
    timeoutMs: parseInt(process.env.EXTERNAL_INSIGHT_TIMEOUT_MS || '2500', 10),
    disabled: process.env.EXTERNAL_INSIGHT_DISABLED === 'true',
  },
};

module.exports = config;
