const authService = require('../services/auth.service');
const config = require('../config/env');
const { userModel } = require('../models/user.model');
const { applicationModel } = require('../models/application.model');
const { jobPostingModel } = require('../models/jobPosting.model');

const getCookieOptions = (req) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: Boolean(req?.secure || req?.headers?.['x-forwarded-proto'] === 'https'),
  path: '/',
  maxAge: config.auth.jwtExpiresInSeconds * 1000,
});

/**
 * POST /api/auth/register
 * Registers a new user, sets httpOnly JWT cookie, and returns 201 JSON.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body || {};
    const { user, token } = await authService.register({ name, email, password, role });

    res.cookie(config.auth.cookieName, token, getCookieOptions(req));
    return res.status(201).json({
      status: 'success',
      user,
      token,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticates credentials, sets httpOnly JWT cookie, and returns 200 JSON with token.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const { user, token } = await authService.login({ email, password });

    res.cookie(config.auth.cookieName, token, getCookieOptions(req));
    return res.status(200).json({
      status: 'success',
      user,
      token,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/logout
 * Clears the auth cookie and returns 200 JSON.
 */
const logout = (req, res) => {
  res.clearCookie(config.auth.cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req?.secure || req?.headers?.['x-forwarded-proto'] === 'https'),
    path: '/',
  });

  return res.status(200).json({
    status: 'success',
    message: 'Logged out successfully.',
  });
};

/**
 * GET /api/me
 * Strict authenticated user endpoint (returns 401 via authMiddleware when unauthenticated,
 * or 200 with { id, name, email, role } without password_hash when authenticated).
 */
const strictMe = async (req, res, next) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        status: 'error',
        error: 'Unauthorized',
        message: 'Authentication required.',
      });
    }

    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(401).json({
        status: 'error',
        error: 'Unauthorized',
        message: 'Authenticated user record not found.',
      });
    }

    return res.status(200).json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Returns current authenticated user info or { authenticated: false, user: null } for guests.
 */
const me = async (req, res, next) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(200).json({
        status: 'success',
        authenticated: false,
        user: null,
      });
    }

    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(200).json({
        status: 'success',
        authenticated: false,
        user: null,
      });
    }

    return res.status(200).json({
      status: 'success',
      authenticated: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/profile
 * Returns the authenticated user's profile, job applications, and posted jobs.
 */
const profile = async (req, res, next) => {
  try {
    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        status: 'error',
        error: 'Not Found',
        message: 'Authenticated user record not found.',
      });
    }

    const [applications, postedJobs] = await Promise.all([
      applicationModel.findByUserId(user.id),
      jobPostingModel.findByUserId(user.id),
    ]);

    return res.status(200).json({
      status: 'success',
      user,
      applications,
      postedJobs,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/forgot-password
 * Generates a time-limited reset token/link and dispatches a password reset email.
 */
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body || {};
    const host = req.get('host');
    const baseUrl = host ? `${req.protocol}://${host}` : undefined;
    const result = await authService.requestPasswordReset({ email, baseUrl });

    return res.status(200).json({
      status: 'success',
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/reset-password
 * Verifies a password reset token and updates the user's password_hash.
 */
const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    const result = await authService.resetPassword({ token, password });

    return res.status(200).json({
      status: 'success',
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  logout,
  me,
  strictMe,
  profile,
  forgotPassword,
  resetPassword,
};
