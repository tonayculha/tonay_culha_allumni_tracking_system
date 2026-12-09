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
      const path = req.originalUrl || req.url || '';
      if (path.startsWith('/api') || req.xhr || req.headers?.accept?.includes('application/json')) {
        return res.status(401).json({
          status: 'error',
          error: 'Unauthorized',
          message: 'Authentication required.',
        });
      }
      return res.redirect('/login');
    }

    const userRole = String(req.user.role || '').toLowerCase();
    if (!allowedRoles.includes(userRole)) {
      const path = req.originalUrl || req.url || '';
      if (path.startsWith('/api') || req.xhr || req.headers?.accept?.includes('application/json')) {
        return res.status(403).json({
          status: 'error',
          error: 'Forbidden',
          message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
        });
      }

      const err = new Error(`Access denied. Required role: ${allowedRoles.join(' or ')}.`);
      err.status = 403;
      err.name = 'ForbiddenError';
      return next(err);
    }

    return next();
  };
};

module.exports = requireRole;
module.exports.requireRole = requireRole;
