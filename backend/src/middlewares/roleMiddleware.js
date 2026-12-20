const { jobPostingModel } = require('../models/jobPosting.model');
const { applicationModel } = require('../models/application.model');

const isSameId = (a, b) =>
  Boolean(a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase());

const isApiOrJsonRequest = (req) => {
  const path = req.originalUrl || req.url || '';
  return (
    path.startsWith('/api') ||
    Boolean(req.xhr) ||
    Boolean(req.headers?.['content-type']?.includes('application/json')) ||
    Boolean(req.headers?.accept && req.headers.accept.includes('application/json'))
  );
};

const sendUnauthorized = (req, res) => {
  if (isApiOrJsonRequest(req)) {
    return res.status(401).json({
      status: 'error',
      error: 'Unauthorized',
      message: 'Authentication required.',
    });
  }
  return res.redirect('/login');
};

const sendForbidden = (req, res, next, message = 'Access denied. Insufficient permissions.') => {
  if (isApiOrJsonRequest(req)) {
    return res.status(403).json({
      status: 'error',
      error: 'Forbidden',
      message,
    });
  }

  const err = new Error(message);
  err.status = 403;
  err.name = 'ForbiddenError';
  return next(err);
};

/**
 * Role-Based Access Control (RBAC) Middleware
 * Enforces that `req.user.role` matches one of the permitted roles.
 * Returns `403 Forbidden` if unauthorized.
 *
 * @param {...(string|string[])} roles
 * @returns {import('express').RequestHandler}
 */
const requireRole = (...roles) => {
  const allowedRoles = roles.flat().map((r) => String(r).toLowerCase());

  return (req, res, next) => {
    if (!req.user) {
      return sendUnauthorized(req, res);
    }

    const userRole = String(req.user.role || '').toLowerCase();
    if (!allowedRoles.includes(userRole)) {
      return sendForbidden(
        req,
        res,
        next,
        `Access denied. Required role: ${allowedRoles.join(' or ')}.`
      );
    }

    return next();
  };
};

/**
 * Blocks specific roles from accessing an endpoint (e.g. blocking 'admin' from applying to jobs).
 * @param {...(string|string[])} blocked
 * @returns {import('express').RequestHandler}
 */
const forbidRoles = (...blocked) => {
  const blockedRoles = blocked.flat().map((r) => String(r).toLowerCase());

  return (req, res, next) => {
    if (!req.user) {
      return sendUnauthorized(req, res);
    }

    const userRole = String(req.user.role || '').toLowerCase();
    if (blockedRoles.includes(userRole)) {
      return sendForbidden(
        req,
        res,
        next,
        `Access denied. Role "${userRole}" is not permitted to perform this action.`
      );
    }

    return next();
  };
};

/**
 * Enforces that the authenticated user owns the target `:paramName` resource OR has the `admin` role.
 * @param {string} [paramName='id']
 * @returns {import('express').RequestHandler}
 */
const requireSelfOrAdmin = (paramName = 'id') => (req, res, next) => {
  if (!req.user) {
    return sendUnauthorized(req, res);
  }

  const userRole = String(req.user.role || '').toLowerCase();
  if (userRole === 'admin' || isSameId(req.params?.[paramName], req.user.id)) {
    return next();
  }

  return sendForbidden(
    req,
    res,
    next,
    'Access denied. You may only perform this action on your own account.'
  );
};

/**
 * Enforces that the authenticated user authored the target job posting OR has the `admin` role.
 */
const requireJobOwnerOrAdmin = async (req, res, next) => {
  try {
    if (!req.user) {
      return sendUnauthorized(req, res);
    }

    const targetId = req.params?.id || req.body?.id || req.query?.id;
    if (!targetId) {
      return res.status(400).json({
        status: 'error',
        error: 'Validation failed',
        message: 'Job ID is required for update.',
        details: ['Job ID must be specified in the route path (/api/jobs/:id) or payload.'],
      });
    }

    const job = await jobPostingModel.findById(String(targetId));
    if (!job) {
      const notFoundErr = new Error(`Job posting with ID "${targetId}" not found`);
      notFoundErr.statusCode = 404;
      notFoundErr.name = 'NotFoundError';
      return next(notFoundErr);
    }

    const userRole = String(req.user.role || '').toLowerCase();
    if (userRole !== 'admin' && !isSameId(job.userId, req.user.id)) {
      return sendForbidden(
        req,
        res,
        next,
        'Access denied. Only the job posting author or an administrator may perform this action.'
      );
    }

    req.params.id = job.id;
    req.job = job;
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Enforces that the authenticated user owns the target application (candidate) OR has the `admin` role.
 */
const requireApplicationOwnerOrAdmin = async (req, res, next) => {
  try {
    if (!req.user) {
      return sendUnauthorized(req, res);
    }

    const appItem = await applicationModel.findById(req.params?.id);
    if (!appItem) {
      const notFoundErr = new Error(`Application with ID "${req.params?.id}" not found`);
      notFoundErr.statusCode = 404;
      notFoundErr.name = 'NotFoundError';
      return next(notFoundErr);
    }

    const userRole = String(req.user.role || '').toLowerCase();
    if (userRole !== 'admin' && !isSameId(appItem.userId, req.user.id)) {
      return sendForbidden(
        req,
        res,
        next,
        'Access denied. Only the applicant or an administrator may perform this action.'
      );
    }

    req.application = appItem;
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Enforces that the authenticated user is the applicant, the job posting author, OR has the `admin` role.
 */
const requireApplicationViewerOrAdmin = async (req, res, next) => {
  try {
    if (!req.user) {
      return sendUnauthorized(req, res);
    }

    const appItem = await applicationModel.findById(req.params?.id);
    if (!appItem) {
      const notFoundErr = new Error(`Application with ID "${req.params?.id}" not found`);
      notFoundErr.statusCode = 404;
      notFoundErr.name = 'NotFoundError';
      return next(notFoundErr);
    }

    const userRole = String(req.user.role || '').toLowerCase();
    if (userRole === 'admin' || isSameId(appItem.userId, req.user.id)) {
      req.application = appItem;
      return next();
    }

    const job = await jobPostingModel.findById(appItem.jobPostingId);
    if (job && isSameId(job.userId, req.user.id)) {
      req.application = appItem;
      return next();
    }

    return sendForbidden(
      req,
      res,
      next,
      'Access denied. You do not have permission to view this application.'
    );
  } catch (err) {
    return next(err);
  }
};

module.exports = requireRole;
module.exports.requireRole = requireRole;
module.exports.forbidRoles = forbidRoles;
module.exports.requireSelfOrAdmin = requireSelfOrAdmin;
module.exports.requireJobOwnerOrAdmin = requireJobOwnerOrAdmin;
module.exports.requireApplicationOwnerOrAdmin = requireApplicationOwnerOrAdmin;
module.exports.requireApplicationViewerOrAdmin = requireApplicationViewerOrAdmin;
module.exports.isSameId = isSameId;
