const { userModel } = require('../models/user.model');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ROLES = ['student', 'alumni', 'admin'];
const ALLOWED_NON_ADMIN_ROLES = ['student', 'alumni'];

class AppError extends Error {
  constructor(message, statusCode, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

class ValidationError extends AppError {
  constructor(message, details = null) {
    super(message, 400, details);
    this.name = 'ValidationError';
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Forbidden: Insufficient permissions.') {
    super(message, 403);
    this.name = 'ForbiddenError';
  }
}

class NotFoundError extends AppError {
  constructor(message = 'User not found') {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

class ConflictError extends AppError {
  constructor(message = 'Conflict: Resource already exists') {
    super(message, 409);
    this.name = 'ConflictError';
  }
}

/**
 * Validate input fields for user creation/update
 * @param {Object} data
 * @param {boolean} isPartial
 */
function validateUserData(data, isPartial = false) {
  const errors = [];

  if (!isPartial || data.name !== undefined) {
    if (typeof data.name !== 'string' || data.name.trim().length < 2) {
      errors.push('Field "name" is required and must be at least 2 characters long.');
    }
  }

  if (!isPartial || data.email !== undefined) {
    if (typeof data.email !== 'string' || !EMAIL_REGEX.test(data.email.trim())) {
      errors.push('Field "email" is required and must be a valid email address.');
    }
  }

  if (!isPartial || data.role !== undefined) {
    if (typeof data.role !== 'string' || data.role.trim().length === 0) {
      errors.push('Field "role" is required and must be a non-empty string.');
    } else if (!ALLOWED_ROLES.includes(data.role.trim().toLowerCase())) {
      errors.push(`Field "role" must be one of: ${ALLOWED_ROLES.join(', ')}.`);
    }
  }

  if (errors.length > 0) {
    throw new ValidationError('Validation failed for user payload', errors);
  }
}

/**
 * Retrieve all users
 * @returns {Promise<Array<Object>>}
 */
const getAllUsers = async () => {
  return await userModel.findAll();
};

/**
 * Retrieve single user by ID
 * @param {string} id
 * @returns {Promise<Object>}
 */
const getUserById = async (id) => {
  const user = await userModel.findById(id);
  if (!user) {
    throw new NotFoundError(`User with id "${id}" not found.`);
  }
  return user;
};

/**
 * Create a new user with strict role escalation protection.
 * Non-admin or unauthenticated callers default to 'student' and are forbidden (403) from creating 'admin'.
 *
 * @param {Object} payload
 * @param {string} payload.name
 * @param {string} payload.email
 * @param {string} [payload.role]
 * @param {boolean} [payload.isAdmin=false]
 * @returns {Promise<Object>}
 */
const createUser = async ({ name, email, role, isAdmin = false }) => {
  const hasExplicitRole = role !== undefined && role !== null && String(role).trim() !== '';
  const normalizedRole = hasExplicitRole
    ? (typeof role === 'string' ? role.trim().toLowerCase() : '')
    : 'student';

  if (!isAdmin && normalizedRole === 'admin') {
    throw new ForbiddenError('Assigning the "admin" role requires administrator privileges.');
  }

  if (!isAdmin && hasExplicitRole && !ALLOWED_NON_ADMIN_ROLES.includes(normalizedRole)) {
    throw new ValidationError('Validation failed for user payload', [
      'Field "role" must be either "student" or "alumni".',
    ]);
  }

  validateUserData({ name, email, role: normalizedRole }, false);

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await userModel.findByEmail(normalizedEmail);
  if (existing) {
    throw new ConflictError(`User with email "${normalizedEmail}" already exists.`);
  }

  return await userModel.create({ name, email: normalizedEmail, role: normalizedRole });
};

/**
 * Full update of an existing user (PUT)
 * @param {string} id
 * @param {Object} payload
 * @param {Object} [options]
 * @param {boolean} [options.isAdmin=false]
 * @returns {Promise<Object>}
 */
const updateUser = async (id, { name, email, role }, { isAdmin = false } = {}) => {
  const existing = await userModel.findById(id);
  if (!existing) {
    throw new NotFoundError(`User with id "${id}" not found.`);
  }

  const existingRole = String(existing.role || 'student').trim().toLowerCase();
  let effectiveRole;

  if (role === undefined || role === null || String(role).trim() === '') {
    if (!isAdmin) {
      effectiveRole = existingRole;
    } else {
      effectiveRole = '';
    }
  } else {
    effectiveRole = typeof role === 'string' ? role.trim().toLowerCase() : '';
  }

  if (!isAdmin && effectiveRole !== existingRole) {
    throw new ForbiddenError('Non-admin users cannot change their own role.');
  }

  validateUserData({ name, email, role: effectiveRole }, false);

  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail !== existing.email.toLowerCase()) {
    const emailConflict = await userModel.findByEmail(normalizedEmail);
    if (emailConflict && emailConflict.id !== id) {
      throw new ConflictError(`User with email "${normalizedEmail}" already exists.`);
    }
  }

  return await userModel.update(id, { name, email: normalizedEmail, role: effectiveRole });
};

/**
 * Partial update of an existing user (PATCH)
 * @param {string} id
 * @param {Object} fields
 * @param {Object} [options]
 * @param {boolean} [options.isAdmin=false]
 * @returns {Promise<Object>}
 */
const patchUser = async (id, fields, { isAdmin = false } = {}) => {
  const existing = await userModel.findById(id);
  if (!existing) {
    throw new NotFoundError(`User with id "${id}" not found.`);
  }

  if (!fields || Object.keys(fields).length === 0) {
    throw new ValidationError('At least one field (name, email, role) must be provided for update.');
  }

  const allowedFields = ['name', 'email', 'role'];
  const updateData = {};

  for (const key of allowedFields) {
    if (fields[key] !== undefined) {
      updateData[key] = fields[key];
    }
  }

  if (Object.keys(updateData).length === 0) {
    throw new ValidationError('No valid updatable fields provided.');
  }

  if (updateData.role !== undefined) {
    const requestedRole = typeof updateData.role === 'string' ? updateData.role.trim().toLowerCase() : '';
    const existingRole = String(existing.role || 'student').trim().toLowerCase();
    if (!isAdmin && requestedRole !== existingRole) {
      throw new ForbiddenError('Non-admin users cannot change their own role.');
    }
    updateData.role = requestedRole;
  }

  validateUserData(updateData, true);

  if (updateData.email) {
    const normalizedEmail = updateData.email.trim().toLowerCase();
    if (normalizedEmail !== existing.email.toLowerCase()) {
      const emailConflict = await userModel.findByEmail(normalizedEmail);
      if (emailConflict && emailConflict.id !== id) {
        throw new ConflictError(`User with email "${normalizedEmail}" already exists.`);
      }
    }
    updateData.email = normalizedEmail;
  }

  return await userModel.update(id, updateData);
};

/**
 * Delete a user by ID
 * @param {string} id
 * @returns {Promise<boolean>}
 */
const deleteUser = async (id) => {
  const existing = await userModel.findById(id);
  if (!existing) {
    throw new NotFoundError(`User with id "${id}" not found.`);
  }

  return await userModel.delete(id);
};

/**
 * Reset store to seed data (useful for test isolation)
 * @returns {Promise<void>}
 */
const resetUsers = async () => {
  await userModel.reset();
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  patchUser,
  deleteUser,
  resetUsers,
  ValidationError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ALLOWED_ROLES,
};
