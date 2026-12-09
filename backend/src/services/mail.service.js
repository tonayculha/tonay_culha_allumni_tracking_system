const mailtrapProvider = require('../providers/mailtrap.provider');
const config = require('../config/env');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Escapes HTML special characters for safe interpolation inside email templates.
 * @param {string} value
 * @returns {string}
 */
const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Validates a recipient email address and throws a 400 error if invalid.
 * @param {string} email
 * @returns {string} normalized email
 */
const validateRecipientEmail = (email) => {
  const normalized = typeof email === 'string' ? email.trim() : '';
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    const err = new Error('Please provide a valid recipient email address.');
    err.status = 400;
    err.name = 'ValidationError';
    throw err;
  }
  return normalized;
};

/**
 * Generic email dispatch wrapper that validates the recipient and delegates
 * raw transport to the external Mailtrap provider.
 *
 * @param {object} options
 * @param {string} options.to
 * @param {string} options.subject
 * @param {string} options.text
 * @param {string} options.html
 * @returns {Promise<object>}
 */
const sendEmail = async ({ to, subject, text, html }) => {
  const recipient = validateRecipientEmail(to);
  return mailtrapProvider.sendMail({
    to: recipient,
    subject,
    text,
    html,
  });
};

/**
 * Formats and dispatches a diagnostic test email from the Admin Control Panel.
 *
 * @param {object} options
 * @param {string} options.to - Target recipient email
 * @param {string} [options.requestedBy] - Admin email/name triggering the test
 * @returns {Promise<{ recipient: string, subject: string, mocked: boolean, messageId: string, accepted: string[], response: string }>}
 */
const sendTestEmail = async ({ to, requestedBy = 'Administrator' }) => {
  const recipient = validateRecipientEmail(to);
  const timestamp = new Date().toISOString();
  const appName = config.appName || 'Alumni Tracking System';
  const subject = `[${appName}] Mailtrap Integration Test`;

  const text = [
    `${appName} — Mailtrap SMTP Integration Test`,
    '',
    'This test message confirms that the Controller -> Service -> Provider mailing pipeline is operational.',
    `Triggered by: ${requestedBy}`,
    `Timestamp (UTC): ${timestamp}`,
    `SMTP Host: ${config.mail.host}:${config.mail.port}`,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0B1120; color: #F8FAFC; padding: 32px; border-radius: 12px; max-width: 560px; margin: 0 auto; border: 1px solid #334155;">
      <div style="display: inline-block; background-color: #2563EB; color: #FFFFFF; font-weight: 700; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; padding: 4px 10px; border-radius: 999px; margin-bottom: 16px;">
        Alumni Hub &bull; Mailing Diagnostic
      </div>
      <h1 style="margin: 0 0 12px 0; font-size: 20px; color: #F8FAFC;">Mailtrap SMTP Integration Test</h1>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #CBD5E1;">
        This test message confirms that the <strong>Controller &rarr; Service &rarr; Provider</strong> mailing pipeline is operational.
      </p>
      <div style="background-color: #162033; border: 1px solid #334155; border-radius: 8px; padding: 14px 16px; font-size: 13px; color: #CBD5E1;">
        <p style="margin: 0 0 6px 0;"><strong style="color: #F8FAFC;">Triggered by:</strong> ${escapeHtml(requestedBy)}</p>
        <p style="margin: 0 0 6px 0;"><strong style="color: #F8FAFC;">Timestamp (UTC):</strong> ${escapeHtml(timestamp)}</p>
        <p style="margin: 0;"><strong style="color: #F8FAFC;">SMTP Target:</strong> ${escapeHtml(config.mail.host)}:${escapeHtml(config.mail.port)}</p>
      </div>
    </div>
  `.trim();

  const result = await sendEmail({ to: recipient, subject, text, html });

  return {
    recipient,
    subject,
    ...result,
  };
};

/**
 * Formats and dispatches a branded welcome email when a new user registers.
 *
 * @param {object} options
 * @param {string} options.to - New user's email address
 * @param {string} options.name - New user's display name
 * @param {string} [options.role='student'] - Assigned role
 * @returns {Promise<{ recipient: string, subject: string, mocked: boolean, messageId: string, accepted: string[], response: string }>}
 */
const sendWelcomeEmail = async ({ to, name, role = 'student' }) => {
  const recipient = validateRecipientEmail(to);
  const appName = config.appName || 'Alumni Tracking System';
  const displayName = name && String(name).trim() ? String(name).trim() : 'Member';
  const displayRole = role && String(role).trim() ? String(role).trim() : 'student';
  const subject = `Welcome to ${appName}, ${displayName}!`;

  const text = [
    `Welcome to ${appName}, ${displayName}!`,
    '',
    `Your account has been created with the "${displayRole}" role.`,
    'You can now explore alumni career opportunities, track job applications, and stay up to date with campus bulletins.',
    '',
    'Best regards,',
    `${appName} Team`,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0B1120; color: #F8FAFC; padding: 32px; border-radius: 12px; max-width: 560px; margin: 0 auto; border: 1px solid #334155;">
      <div style="display: inline-block; background-color: #2563EB; color: #FFFFFF; font-weight: 700; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; padding: 4px 10px; border-radius: 999px; margin-bottom: 16px;">
        Alumni Hub &bull; Welcome
      </div>
      <h1 style="margin: 0 0 12px 0; font-size: 20px; color: #F8FAFC;">Welcome to ${escapeHtml(appName)}, ${escapeHtml(displayName)}!</h1>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #CBD5E1;">
        Your Alumni Hub account is ready. You are registered as a <strong style="color: #F8FAFC;">${escapeHtml(displayRole)}</strong>.
      </p>
      <div style="background-color: #162033; border: 1px solid #334155; border-radius: 8px; padding: 14px 16px; font-size: 13px; color: #CBD5E1;">
        <p style="margin: 0 0 6px 0;">&bull; Browse verified job postings and internships</p>
        <p style="margin: 0 0 6px 0;">&bull; Track your submitted applications in your personal dashboard</p>
        <p style="margin: 0;">&bull; Read campus announcements and alumni milestones</p>
      </div>
    </div>
  `.trim();

  const result = await sendEmail({ to: recipient, subject, text, html });

  return {
    recipient,
    subject,
    ...result,
  };
};

/**
 * Formats and dispatches a time-limited password reset email.
 *
 * @param {object} options
 * @param {string} options.to - User's email address
 * @param {string} [options.name] - User's display name
 * @param {string} options.resetUrl - Full password reset link containing token
 * @param {number} [options.expiresInMinutes=15] - Token lifetime in minutes
 * @returns {Promise<{ recipient: string, subject: string, mocked: boolean, messageId: string, accepted: string[], response: string }>}
 */
const sendPasswordResetEmail = async ({ to, name, resetUrl, expiresInMinutes = 15 }) => {
  const recipient = validateRecipientEmail(to);
  const appName = config.appName || 'Alumni Tracking System';
  const displayName = name && String(name).trim() ? String(name).trim() : 'Member';
  const subject = `[${appName}] Password Reset Request`;

  const text = [
    `Hello ${displayName},`,
    '',
    `We received a request to reset your ${appName} password.`,
    `Use the link below within ${expiresInMinutes} minutes to set a new password:`,
    resetUrl,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0B1120; color: #F8FAFC; padding: 32px; border-radius: 12px; max-width: 560px; margin: 0 auto; border: 1px solid #334155;">
      <div style="display: inline-block; background-color: #2563EB; color: #FFFFFF; font-weight: 700; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; padding: 4px 10px; border-radius: 999px; margin-bottom: 16px;">
        Alumni Hub &bull; Security
      </div>
      <h1 style="margin: 0 0 12px 0; font-size: 20px; color: #F8FAFC;">Reset Your Password</h1>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #CBD5E1;">
        Hello ${escapeHtml(displayName)}, we received a request to reset your ${escapeHtml(appName)} password. This link expires in <strong style="color: #F8FAFC;">${escapeHtml(expiresInMinutes)} minutes</strong>.
      </p>
      <div style="margin: 20px 0;">
        <a href="${escapeHtml(resetUrl)}" style="display: inline-block; background-color: #2563EB; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 20px; border-radius: 8px;">
          Reset Password
        </a>
      </div>
      <p style="margin: 0; font-size: 12px; color: #94A3B8; word-break: break-all;">
        Or copy this link: ${escapeHtml(resetUrl)}
      </p>
    </div>
  `.trim();

  const result = await sendEmail({ to: recipient, subject, text, html });

  return {
    recipient,
    subject,
    ...result,
  };
};

module.exports = {
  sendEmail,
  sendTestEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
};
