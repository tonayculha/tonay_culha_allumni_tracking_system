const userService = require('../services/user.service');

const isCallerAdmin = (req) =>
  Boolean(req.user && String(req.user.role || '').toLowerCase() === 'admin');

/**
 * GET /api/users
 * Returns array of all users as JSON (requires authentication; password_hash excluded)
 */
const getUsers = async (req, res, next) => {
  try {
    const users = await userService.getAllUsers();
    return res.status(200).json(users);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/users/:id
 * Returns single user by UUID or 404 (requires authentication; password_hash excluded)
 */
const getUserById = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.params.id);
    return res.status(200).json(user);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/users
 * Validates payload and creates a new user, returns 201 Created.
 * Non-admin / unauthenticated callers cannot escalate role to 'admin' (403).
 */
const createUser = async (req, res, next) => {
  try {
    const { name, email, role } = req.body || {};
    const newUser = await userService.createUser({
      name,
      email,
      role,
      isAdmin: isCallerAdmin(req),
    });
    return res.status(201).json(newUser);
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/users/:id
 * Full idempotent update of existing user, returns 200 OK
 */
const updateUser = async (req, res, next) => {
  try {
    const { name, email, role } = req.body || {};
    const updatedUser = await userService.updateUser(
      req.params.id,
      { name, email, role },
      { isAdmin: isCallerAdmin(req) }
    );
    return res.status(200).json(updatedUser);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/users/:id
 * Partial update of existing user fields, returns 200 OK
 */
const patchUser = async (req, res, next) => {
  try {
    const updatedUser = await userService.patchUser(
      req.params.id,
      req.body || {},
      { isAdmin: isCallerAdmin(req) }
    );
    return res.status(200).json(updatedUser);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/users/:id
 * Removes user from database, returns 200 with confirmation envelope
 */
const deleteUser = async (req, res, next) => {
  try {
    await userService.deleteUser(req.params.id);
    return res.status(200).json({
      status: 'success',
      message: 'User deleted successfully',
      id: req.params.id,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  patchUser,
  deleteUser,
};
