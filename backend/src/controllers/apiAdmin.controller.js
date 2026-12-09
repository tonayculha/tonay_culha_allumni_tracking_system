const { userModel } = require('../models/user.model');
const { jobPostingModel } = require('../models/jobPosting.model');
const mailService = require('../services/mail.service');

const ALLOWED_ROLES = ['student', 'alumni', 'admin'];

/**
 * GET /api/admin/users
 * Returns all registered users for administration.
 */
const getUsers = async (req, res, next) => {
  try {
    const users = await userModel.findAll();
    return res.status(200).json({
      status: 'success',
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/admin/users/:id/role
 * Updates a user's RBAC role ('student', 'alumni', 'admin').
 */
const updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const rawRole = req.body?.role;
    const role = typeof rawRole === 'string' ? rawRole.trim().toLowerCase() : '';

    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({
        status: 'error',
        error: 'ValidationError',
        message: `Invalid role. Allowed roles: ${ALLOWED_ROLES.join(', ')}.`,
      });
    }

    const updated = await userModel.update(id, { role });
    if (!updated) {
      return res.status(404).json({
        status: 'error',
        error: 'NotFoundError',
        message: `User with id "${id}" not found.`,
      });
    }

    return res.status(200).json({
      status: 'success',
      message: `User role updated to "${role}".`,
      user: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/admin/users/:id
 * Deletes a user account (prevents self-deletion).
 */
const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (req.user && req.user.id === id) {
      return res.status(400).json({
        status: 'error',
        error: 'ValidationError',
        message: 'Administrators cannot delete their own active account.',
      });
    }

    const deleted = await userModel.delete(id);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        error: 'NotFoundError',
        message: `User with id "${id}" not found.`,
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'User deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin/jobs
 * Returns all job postings for moderation.
 */
const getJobs = async (req, res, next) => {
  try {
    const jobs = await jobPostingModel.findAll();
    return res.status(200).json({
      status: 'success',
      count: jobs.length,
      jobs,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/admin/jobs/:id
 * Deletes a job posting by ID.
 */
const deleteJob = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await jobPostingModel.delete(id);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        error: 'NotFoundError',
        message: `Job posting with id "${id}" not found.`,
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Job posting deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/test-mail
 * Dispatches a live or mocked Mailtrap test email via mail.service.js.
 */
const sendTestMail = async (req, res, next) => {
  try {
    const recipient = req.body?.email || req.body?.to;
    const requestedBy = req.user?.email || req.user?.name || 'Administrator';

    const result = await mailService.sendTestEmail({
      to: recipient,
      requestedBy,
    });

    return res.status(200).json({
      status: 'success',
      message: result.mocked
        ? `Test email mocked for ${result.recipient} (Mailtrap credentials not configured or test mode).`
        : `Test email dispatched to ${result.recipient} via Mailtrap.`,
      data: result,
    });
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({
        status: 'error',
        error: 'ValidationError',
        message: error.message,
      });
    }
    next(error);
  }
};

module.exports = {
  getUsers,
  updateUserRole,
  deleteUser,
  getJobs,
  deleteJob,
  sendTestMail,
};
