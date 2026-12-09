const crypto = require('crypto');
const { userModel } = require('../models/user.model');
const { ValidationError, ConflictError } = require('./user.service');
const { hashPassword, verifyPassword, signJwt, verifyJwt } = require('../utils/auth');
const config = require('../config/env');
const mailService = require('./mail.service');
const logger = require('../utils/logger');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_PUBLIC_ROLES = ['student', 'alumni'];
const RESET_TOKEN_TTL_SECONDS = 900; // 15 minutes

const getResetSecret = () => `${config.auth.jwtSecret}:password-reset`;

const getPasswordFingerprint = (passwordHash) =>
  crypto.createHash('sha256').update(String(passwordHash || '')).digest('hex').slice(0, 16);

class UnauthorizedError extends Error {
  constructor(message = 'Invalid email or password.') {
    super(message);
    this.name = 'UnauthorizedError';
    this.statusCode = 401;
  }
}

class ForbiddenError extends Error {
  constructor(message = 'Forbidden: Insufficient permissions.') {
    super(message);
    this.name = 'ForbiddenError';
    this.statusCode = 403;
  }
}

/**
 * Register a new user account with salted scrypt password hashing.
 * Public registration restricts roles to 'student' (default) or 'alumni'.
 * @param {Object} payload
 * @returns {Promise<{ user: Object, token: string }>}
 */
const register = async ({ name, email, password, role }) => {
  const errors = [];

  if (typeof name !== 'string' || name.trim().length < 2) {
    errors.push('Field "name" is required and must be at least 2 characters long.');
  }
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('Field "email" is required and must be a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 6) {
    errors.push('Field "password" is required and must be at least 6 characters long.');
  }

  const normalizedRole =
    role !== undefined && role !== null && String(role).trim() !== ''
      ? String(role).trim().toLowerCase()
      : 'student';

  if (normalizedRole === 'admin') {
    throw new ForbiddenError('Self-registration as "admin" is not permitted.');
  }
  if (!ALLOWED_PUBLIC_ROLES.includes(normalizedRole)) {
    errors.push('Field "role" must be either "student" or "alumni".');
  }

  if (errors.length > 0) {
    throw new ValidationError('Validation failed for registration payload', errors);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await userModel.findByEmail(normalizedEmail);
  if (existing) {
    throw new ConflictError(`User with email "${normalizedEmail}" already exists.`);
  }

  const passwordHash = hashPassword(password);
  let user;
  try {
    user = await userModel.create({
      name: name.trim(),
      email: normalizedEmail,
      role: normalizedRole,
      passwordHash,
    });
  } catch (err) {
    if (err.code === '23505') {
      throw new ConflictError(`User with email "${normalizedEmail}" already exists.`);
    }
    throw err;
  }

  const token = signJwt({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  // Dispatch branded welcome email asynchronously so registration succeeds even if SMTP is offline
  mailService
    .sendWelcomeEmail({
      to: user.email,
      name: user.name,
      role: user.role,
    })
    .catch((err) => {
      logger.warn('Welcome email dispatch failed', {
        email: user.email,
        error: err.message,
      });
    });

  return { user, token };
};

/**
 * Authenticate an existing user by email and password.
 * @param {Object} payload
 * @returns {Promise<{ user: Object, token: string }>}
 */
const login = async ({ email, password }) => {
  const errors = [];
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('Field "email" is required and must be a valid email address.');
  }
  if (typeof password !== 'string' || password.length === 0) {
    errors.push('Field "password" is required.');
  }
  if (errors.length > 0) {
    throw new ValidationError('Validation failed for login payload', errors);
  }

  const userWithHash = await userModel.findByEmailWithPassword(email.trim().toLowerCase());
  if (!userWithHash || !verifyPassword(password, userWithHash.password_hash)) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  const { password_hash: _stripped, ...user } = userWithHash;
  const token = signJwt({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  // Dispatch branded welcome email asynchronously so registration succeeds even if SMTP is offline
  mailService
    .sendWelcomeEmail({
      to: user.email,
      name: user.name,
      role: user.role,
    })
    .catch((err) => {
      logger.warn('Welcome email dispatch failed', {
        email: user.email,
        error: err.message,
      });
    });

  return { user, token };
};

/**
 * Generates a short-lived, single-use password reset JWT bound to the user's current password hash.
 * @param {Object} userWithHash
 * @returns {string}
 */
const createPasswordResetToken = (userWithHash) =>
  signJwt(
    {
      sub: userWithHash.id,
      email: userWithHash.email,
      purpose: 'password_reset',
      fp: getPasswordFingerprint(userWithHash.password_hash),
    },
    getResetSecret(),
    RESET_TOKEN_TTL_SECONDS
  );

/**
 * Initiates a password reset flow by generating a reset link and emailing it via MailService.
 * Always returns a generic success message to prevent email enumeration.
 * @param {Object} payload
 * @param {string} payload.email
 * @param {string} [payload.baseUrl='http://localhost:3000']
 * @returns {Promise<{ message: string }>}
 */
const requestPasswordReset = async ({ email, baseUrl = 'http://localhost:3000' }) => {
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new ValidationError('Validation failed for password reset request', [
      'Field "email" is required and must be a valid email address.',
    ]);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const userWithHash = await userModel.findByEmailWithPassword(normalizedEmail);

  if (userWithHash) {
    const resetToken = createPasswordResetToken(userWithHash);
    const cleanBase = String(baseUrl || 'http://localhost:3000').replace(/\/$/, '');
    const resetUrl = `${cleanBase}/reset-password?token=${encodeURIComponent(resetToken)}`;

    mailService
      .sendPasswordResetEmail({
        to: userWithHash.email,
        name: userWithHash.name,
        resetUrl,
        expiresInMinutes: Math.round(RESET_TOKEN_TTL_SECONDS / 60),
      })
      .catch((err) => {
        logger.warn('Password reset email dispatch failed', {
          email: userWithHash.email,
          error: err.message,
        });
      });
  }

  return {
    message: 'If an account with that email exists, a password reset link has been sent.',
  };
};

/**
 * Verifies a password reset token and updates the user's password_hash in PostgreSQL.
 * @param {Object} payload
 * @param {string} payload.token
 * @param {string} payload.password
 * @returns {Promise<{ message: string }>}
 */
const resetPassword = async ({ token, password }) => {
  const errors = [];
  if (typeof token !== 'string' || token.trim().length === 0) {
    errors.push('Field "token" is required.');
  }
  if (typeof password !== 'string' || password.length < 6) {
    errors.push('Field "password" is required and must be at least 6 characters long.');
  }
  if (errors.length > 0) {
    throw new ValidationError('Validation failed for password reset', errors);
  }

  const payload = verifyJwt(token.trim(), getResetSecret());
  if (!payload || payload.purpose !== 'password_reset' || !payload.sub || !payload.email) {
    throw new ValidationError('Invalid or expired password reset token.');
  }

  const userWithHash = await userModel.findByEmailWithPassword(payload.email);
  if (
    !userWithHash ||
    userWithHash.id !== payload.sub ||
    payload.fp !== getPasswordFingerprint(userWithHash.password_hash)
  ) {
    throw new ValidationError('Invalid or expired password reset token.');
  }

  const newPasswordHash = hashPassword(password);
  await userModel.updatePassword(userWithHash.id, newPasswordHash);

  return {
    message: 'Your password has been reset successfully. You may now sign in.',
  };
};

module.exports = {
  register,
  login,
  createPasswordResetToken,
  requestPasswordReset,
  resetPassword,
  UnauthorizedError,
  ForbiddenError,
  ALLOWED_PUBLIC_ROLES,
};
