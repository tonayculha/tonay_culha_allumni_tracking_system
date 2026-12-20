const nodemailer = require('nodemailer');
const config = require('../config/env');

const SMTP_TIMEOUT_MS = 5000;
let cachedTransporter = null;

/**
 * Checks whether non-placeholder Mailtrap SMTP credentials are present in configuration.
 * @returns {boolean}
 */
const hasMailCredentials = () => {
  const { user, pass } = config.mail;
  if (!user || !pass) {
    return false;
  }

  if (user === 'your_mailtrap_username' || pass === 'your_mailtrap_password') {
    return false;
  }

  return true;
};

/**
 * Determines whether real SMTP credentials are configured and safe to use.
 * Always returns false during automated tests (NODE_ENV === 'test') so no
 * external network calls are ever made during `npm test`.
 * @returns {boolean}
 */
const isSmtpConfigured = () => {
  if (process.env.NODE_ENV === 'test') {
    return false;
  }

  return hasMailCredentials();
};

/**
 * Builds Nodemailer SMTP transport options with explicit 5-second timeouts.
 * @returns {object}
 */
const getTransportOptions = () => ({
  host: config.mail.host,
  port: config.mail.port,
  connectionTimeout: SMTP_TIMEOUT_MS,
  greetingTimeout: SMTP_TIMEOUT_MS,
  socketTimeout: SMTP_TIMEOUT_MS,
  auth: {
    user: config.mail.user,
    pass: config.mail.pass,
  },
});

/**
 * Lazily creates and caches the Nodemailer SMTP transporter for Mailtrap.
 * @returns {import('nodemailer').Transporter}
 */
const getTransporter = () => {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport(getTransportOptions());
  }
  return cachedTransporter;
};

/**
 * Dispatches a raw email via Mailtrap SMTP, or returns a safe mock result
 * when running in test mode or when SMTP credentials are not configured.
 *
 * @param {object} payload
 * @param {string} payload.to - Recipient email address
 * @param {string} payload.subject - Email subject line
 * @param {string} [payload.text] - Plain-text body
 * @param {string} [payload.html] - HTML body
 * @param {string} [payload.from] - Optional sender override
 * @returns {Promise<{ mocked: boolean, messageId: string, accepted: string[], rejected: string[], response: string }>}
 */
const sendMail = async ({ to, subject, text, html, from }) => {
  const sender = from || config.mail.from;

  if (!isSmtpConfigured()) {
    return {
      mocked: true,
      messageId: `mock-${Date.now()}@mailtrap.local`,
      accepted: [to],
      rejected: [],
      response: '250 Mocked Mailtrap dispatch (credentials unconfigured or test mode)',
    };
  }

  const transporter = getTransporter();
  const info = await transporter.sendMail({
    from: sender,
    to,
    subject,
    text,
    html,
  });

  return {
    mocked: false,
    messageId: info.messageId,
    accepted: info.accepted || [to],
    rejected: info.rejected || [],
    response: info.response || '250 OK',
  };
};

module.exports = {
  SMTP_TIMEOUT_MS,
  hasMailCredentials,
  isSmtpConfigured,
  getTransportOptions,
  sendMail,
};
