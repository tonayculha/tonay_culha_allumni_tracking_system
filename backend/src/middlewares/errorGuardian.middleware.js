/**
 * errorGuardian.middleware.js
 *
 * Task 5: 5xx Guardian Middleware (Global Error Handler)
 *
 * Registered as the absolute LAST middleware in Express with exactly 4 parameters (err, req, res, next).
 * Catches all unhandled synchronous/asynchronous runtime errors, database query failures,
 * and exceptions forwarded via next(err).
 *
 * Security Invariant:
 * - In production (NODE_ENV === 'production'), 5xx responses NEVER leak err.message or err.stack
 *   in JSON or HTML. Production 5xx JSON returns strictly: {"status":"error","error":"internal error"}.
 * - Full error details and stack traces are always persisted server-side to console.error and logs/error.log.
 */

const logger = require('../utils/logger');
const config = require('../config/env');
const { appendErrorLog } = require('../utils/fileLogger');

/**
 * Escapes HTML special characters to prevent reflected/stored XSS in error pages.
 * @param {unknown} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 5xx Guardian Middleware (Global Error Handler)
 *
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function errorGuardian(err, req, res, next) {
  const rawStatus = err.status || err.statusCode;
  const statusCode =
    typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500;

  const isProduction = process.env.NODE_ENV === 'production';
  const method = req.method || 'GET';
  const path = req.originalUrl || req.url || '/';
  const timestamp = new Date().toISOString();

  // Always log full unhandled 5xx error details server-side
  if (statusCode >= 500) {
    console.error(
      `[${timestamp}] 5xx Server Error [${statusCode}] on ${method} ${path}:`,
      err.stack || err.message || err
    );
    appendErrorLog({
      method,
      route: path,
      statusCode,
      err,
      timestamp,
    }).catch(() => {});
  } else if (config.env !== 'test') {
    logger.warn(`Client operational error [${statusCode}] on ${method} ${path}: ${err.message}`);
  }

  // Gracefully handle body-parser / express.json SyntaxError (malformed JSON payloads)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      status: 'error',
      error: 'Validation failed',
      message: 'Malformed JSON payload in request body',
      details: ['Invalid JSON syntax in request body'],
    });
  }

  const isJsonExpected =
    path.startsWith('/api') ||
    Boolean(req.xhr) ||
    Boolean(typeof req.is === 'function' && req.is('json')) ||
    Boolean(req.headers?.['content-type']?.includes('application/json')) ||
    Boolean(req.headers?.accept && req.headers.accept.includes('application/json')) ||
    Boolean(typeof req.accepts === 'function' && !req.accepts('html'));

  // 1. JSON / API client error responses
  if (isJsonExpected) {
    if (statusCode >= 500) {
      if (isProduction) {
        return res.status(statusCode).json({
          status: 'error',
          error: 'internal error',
        });
      }

      const responsePayload = {
        status: 'error',
        error: 'Internal Server Error',
        message: 'A server-side error occurred while processing your request.',
        reason: err.message || 'Unexpected server error',
        path,
        method,
      };

      if (err.stack) {
        responsePayload.stack = err.stack;
      }

      return res.status(statusCode).json(responsePayload);
    }

    // Preserve 4xx client errors (ValidationError, ForbiddenError, NotFoundError, ConflictError)
    return res.status(statusCode).json({
      status: 'error',
      error: err.name || 'Error',
      message: err.message || 'An operational error occurred',
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // 2. Regular Browser / HTML client error responses
  const safeStatus = escapeHtml(statusCode);
  const safeTitle = statusCode >= 500 ? 'Internal Server Error' : 'An error occurred';
  const safeDescription =
    statusCode >= 500
      ? 'A server-side error occurred while processing your request.'
      : escapeHtml(err.message || 'Your request could not be completed.');
  const safeReasonBlock =
    statusCode >= 500 && isProduction
      ? '<div class="error-reason">Internal error. Please try again later.</div>'
      : `<div class="error-reason">${escapeHtml(err.message || 'Unexpected server error')}</div>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(statusCode).send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Error ${safeStatus} | Alumni System</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
      <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
      <link rel="stylesheet" href="/css/tokens.css">
      <link rel="stylesheet" href="/css/style.css">
    </head>
    <body>
      <header>
        <div class="nav-container">
          <a href="/home" class="brand" aria-label="Alumni Hub Home">
            <span class="brand-wordmark">Alumni Hub</span>
            <span class="brand-badge brand-badge-danger">Error ${safeStatus}</span>
          </a>
          <nav id="primary-nav" class="primary-nav" aria-label="Primary navigation">
            <ul class="nav-center-list">
              <li><a href="/users">Directory</a></li>
              <li><a href="/jobs">Jobs</a></li>
              <li><a href="/announcements">Announcements</a></li>
              <li><a href="/about">About</a></li>
            </ul>
          </nav>
        </div>
      </header>
      <main>
        <div class="error-shell">
          <section class="error-card">
            <span class="badge badge-priority-urgent">System Guardian</span>
            <h1 class="error-code">Error ${safeStatus}</h1>
            <h2 class="error-title">${safeTitle}</h2>
            <p class="error-desc">
              ${safeDescription}
            </p>
            ${safeReasonBlock}
            <div class="btn-group" style="justify-content: center;">
              <a href="/home" class="btn btn-primary">Return to Home</a>
              <a href="/jobs" class="btn btn-secondary">Browse Jobs</a>
            </div>
          </section>
        </div>
      </main>
      <footer>
        <div class="footer-inner">
          <div class="footer-brand">
            <span class="footer-brand-name">Alumni Hub</span>
            <span class="footer-tagline">Istanbul University &middot; MIS Alumni Tracking System</span>
          </div>
          <div class="footer-copy">
            <span>&copy; 2026 Alumni Hub &middot; System Guardian</span>
            <span>HearthCode Ember Light</span>
          </div>
        </div>
      </footer>
      <script src="/js/nav.js"></script>
    </body>
    </html>
  `);
}

errorGuardian.escapeHtml = escapeHtml;

module.exports = errorGuardian;
