/**
 * notFoundGuardian.middleware.js
 *
 * Task 4 & Task 7: 404 Guardian & Generic 404 Page Middleware
 *
 * Captures any unmapped or non-existent routes across the Express application
 * and returns an HTTP 404 Not Found response containing an explicit reason.
 * Escapes request path/method before interpolating into HTML to prevent reflected XSS.
 */

const fs = require('fs');
const path = require('path');
const { appendErrorLog } = require('../utils/fileLogger');

const view404Path = path.resolve(__dirname, '../views/404.html');
const public404Path = path.resolve(__dirname, '../../public/404.html');

let cached404Template = null;

/**
 * Escapes HTML special characters to eliminate reflected XSS in 404 pages.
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
 * Load and hydrate the 404 HTML view with HTML-escaped request reason
 * @param {string} safeHtmlReason
 * @returns {string}
 */
function get404Html(safeHtmlReason) {
  if (!cached404Template) {
    if (fs.existsSync(view404Path)) {
      cached404Template = fs.readFileSync(view404Path, 'utf8');
    } else if (fs.existsSync(public404Path)) {
      cached404Template = fs.readFileSync(public404Path, 'utf8');
    }
  }

  if (cached404Template) {
    return cached404Template.replace(
      /<!-- REASON_PLACEHOLDER -->[\s\S]*?(?=<\/div>)/,
      () => safeHtmlReason
    );
  }

  // Resilient fallback template
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Page Not Found (404) | Alumni System</title>
  <meta http-equiv="refresh" content="5; url=/jobs">
  <link rel="stylesheet" href="/css/tokens.css">
  <link rel="stylesheet" href="/css/style.css">
</head>
<body>
  <main>
    <div class="error-shell">
      <section class="error-card">
        <span class="badge badge-priority-urgent">Navigation Error</span>
        <h1 class="error-code">404</h1>
        <h2 class="error-title">Page Not Found (404) &bull; Route Not Found</h2>
        <div class="error-reason">${safeHtmlReason}</div>
        <div class="btn-group" style="justify-content: center;">
          <a href="/home" class="btn btn-primary">Go Back to Home</a>
          <a href="/jobs" class="btn btn-secondary">Browse Jobs</a>
        </div>
      </section>
    </div>
  </main>
</body>
</html>`;
}

/**
 * 404 Guardian Middleware
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function notFoundGuardian(req, res, next) {
  const method = req.method || 'GET';
  const reqPath = req.originalUrl || req.url || '/';
  const reason = `The requested resource or endpoint '${method} ${reqPath}' does not exist on this server.`;
  const safeHtmlReason = `The requested resource or endpoint '${escapeHtml(method)} ${escapeHtml(reqPath)}' does not exist on this server.`;

  // Task 6: Persist 404 guardian catch to logs/error.log asynchronously
  appendErrorLog({
    method,
    route: reqPath,
    statusCode: 404,
    err: reason,
  }).catch(() => {});

  const isApiOrJson =
    reqPath.startsWith('/api') ||
    Boolean(req.xhr) ||
    Boolean(typeof req.is === 'function' && req.is('json')) ||
    Boolean(req.headers?.['content-type']?.includes('application/json')) ||
    Boolean(req.headers?.accept && req.headers.accept.includes('application/json')) ||
    Boolean(typeof req.accepts === 'function' && !req.accepts('html'));

  if (isApiOrJson) {
    return res.status(404).json({
      status: 'error',
      error: 'Not Found',
      reason,
      message: reason,
      path: reqPath,
      method,
    });
  }

  // Browser / HTML client request: render generic 404 page with escaped path
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(404).send(get404Html(safeHtmlReason));
}

notFoundGuardian.escapeHtml = escapeHtml;

module.exports = notFoundGuardian;
