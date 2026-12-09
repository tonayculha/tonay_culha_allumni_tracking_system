const crypto = require('crypto');
const config = require('../config/env');

const base64UrlEncode = (input) => {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
};

const base64UrlDecode = (str) => {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
};

/**
 * Hash a plaintext password using Node crypto.scryptSync with a random 16-byte salt.
 * @param {string} password
 * @returns {string} "<salt>:<hash>"
 */
const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
};

/**
 * Verify a plaintext password against a stored "<salt>:<hash>" string.
 * @param {string} password
 * @param {string|null} storedHash
 * @returns {boolean}
 */
const verifyPassword = (password, storedHash) => {
  if (!password || typeof password !== 'string' || !storedHash || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
};

/**
 * Sign an HS256 JWT token using Node crypto.
 * @param {Object} payload
 * @param {string} [secret]
 * @param {number} [expiresInSeconds]
 * @returns {string}
 */
const signJwt = (
  payload,
  secret = config.auth.jwtSecret,
  expiresInSeconds = config.auth.jwtExpiresInSeconds
) => {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + expiresInSeconds,
    })
  );
  const signingInput = `${header}.${body}`;
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(signingInput).digest()
  );
  return `${signingInput}.${signature}`;
};

/**
 * Verify an HS256 JWT token and return its decoded payload, or null if invalid/expired.
 * @param {string} token
 * @param {string} [secret]
 * @returns {Object|null}
 */
const verifyJwt = (token, secret = config.auth.jwtSecret) => {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, bodyB64, sigB64] = parts;
  const signingInput = `${headerB64}.${bodyB64}`;

  try {
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', secret).update(signingInput).digest()
    );
    const sigBuf = Buffer.from(sigB64, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(bodyB64));
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp === 'number' && payload.exp < now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
};

/**
 * Parse an HTTP Cookie header into a key/value object.
 * @param {string|undefined} cookieHeader
 * @returns {Object<string, string>}
 */
const parseCookies = (cookieHeader) => {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
};

/**
 * Extract JWT from Authorization Bearer header or httpOnly cookie.
 * @param {import('express').Request} req
 * @returns {string|null}
 */
const extractTokenFromRequest = (req) => {
  const authHeader = req.headers?.authorization;
  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const cookies = parseCookies(req.headers?.cookie);
  if (cookies[config.auth.cookieName]) {
    return cookies[config.auth.cookieName];
  }

  return null;
};

module.exports = {
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
  parseCookies,
  extractTokenFromRequest,
};
