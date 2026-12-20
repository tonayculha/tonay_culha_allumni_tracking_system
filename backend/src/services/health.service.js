const os = require('os');
const { checkDatabaseHealth } = require('../config/db');
const config = require('../config/env');
const { hasMailCredentials } = require('../providers/mailtrap.provider');

const getHealthStatus = async () => {
  const uptimeSeconds = Math.floor(process.uptime());
  const dbConnected = await checkDatabaseHealth();
  const mailConfigured = hasMailCredentials();
  const insightDisabled = process.env.EXTERNAL_INSIGHT_DISABLED === 'true';

  return {
    status: dbConnected ? 'ok' : 'degraded',
    service: config.appName,
    environment: config.env,
    uptime: uptimeSeconds,
    uptimeHuman: formatUptime(uptimeSeconds),
    timestamp: new Date().toISOString(),
    system: {
      platform: os.platform(),
      nodeVersion: process.version,
      memoryUsageMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
    },
    database: {
      connected: dbConnected,
    },
    checks: {
      database: {
        connected: dbConnected,
        status: dbConnected ? 'up' : 'down',
      },
      mail: {
        configured: mailConfigured,
        host: config.mail.host,
        port: config.mail.port,
        status: mailConfigured ? 'configured' : 'mock_fallback',
      },
      insight: {
        configured: true,
        provider: 'adviceslip.com',
        status: insightDisabled ? 'fallback_only' : 'ready',
      },
    },
  };
};

function formatUptime(seconds) {
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);

  return parts.join(' ');
}

module.exports = {
  getHealthStatus,
};
