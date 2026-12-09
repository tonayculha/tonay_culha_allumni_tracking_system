const { extractTokenFromRequest, verifyJwt } = require('../utils/auth');

const isApiOrJsonRequest = (req) => {
  const path = req.originalUrl || req.url || '';
  return (
    path.startsWith('/api') ||
    Boolean(req.xhr) ||
    Boolean(req.headers?.['content-type']?.includes('application/json')) ||
    Boolean(req.headers?.accept && req.headers.accept.includes('application/json'))
  );
};

/**
 * Authentication Middleware
 * Verifies JWT from Authorization Bearer header or httpOnly cookie.
 * Attaches `req.user` on success; redirects browsers to `/login` or returns 401 for `/api/*`.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
const authenticate = (req, res, next) => {
  const token = extractTokenFromRequest(req);
  const payload = token ? verifyJwt(token) : null;

  if (!payload) {
    if (isApiOrJsonRequest(req)) {
      return res.status(401).json({
        status: 'error',
        error: 'Unauthorized',
        message: 'Authentication required. Please provide a valid token or sign in.',
      });
    }

    const redirectTarget = req.originalUrl && req.originalUrl.startsWith('/') ? req.originalUrl : '/home';
    return res.redirect(`/login?redirect=${encodeURIComponent(redirectTarget)}`);
  }

  req.user = {
    id: payload.sub,
    email: payload.email,
    name: payload.name,
    role: payload.role,
  };

  return next();
};

/**
 * Optional Authentication Middleware
 * Attaches `req.user` if a valid JWT is present, otherwise treats the caller as a guest (`req.user = null`).
 */
const optionalAuth = (req, res, next) => {
  const token = extractTokenFromRequest(req);
  const payload = token ? verifyJwt(token) : null;

  req.user = payload
    ? {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
      }
    : null;

  return next();
};

module.exports = authenticate;
module.exports.authenticate = authenticate;
module.exports.optionalAuth = optionalAuth;
