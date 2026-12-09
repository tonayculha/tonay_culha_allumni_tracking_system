const { userModel } = require('../models/user.model');
const { ValidationError, ConflictError } = require('./user.service');
const { hashPassword, verifyPassword, signJwt } = require('../utils/auth');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_PUBLIC_ROLES = ['student', 'alumni'];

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

  return { user, token };
};

module.exports = {
  register,
  login,
  UnauthorizedError,
  ForbiddenError,
  ALLOWED_PUBLIC_ROLES,
};
