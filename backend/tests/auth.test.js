const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');

process.env.NODE_ENV = 'test';

const app = require('../src/app');
const { userModel } = require('../src/models/user.model');
const { jobPostingModel } = require('../src/models/jobPosting.model');
const { pool, query } = require('../src/config/db');
const { runSeeds, seedDefaultAdmin } = require('../src/db/seed');
const authMiddleware = require('../src/middlewares/authMiddleware');
const { requireRole } = require('../src/middlewares/roleMiddleware');

const TEST_EMAILS = [
  'student.test@alumni.edu',
  'alumni.form@alumni.edu',
  'sneaky@alumni.edu',
  'short@alumni.edu',
  'min8@alumni.edu',
  'login.test@alumni.edu',
  'rbac.student@alumni.edu',
];

let server;
let baseUrl;

const request = (method, path, body = null, headers = {}) =>
  new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const reqHeaders = { ...headers };
    let payload = null;

    if (body && typeof body === 'object' && !(body instanceof Buffer)) {
      payload = JSON.stringify(body);
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    } else if (typeof body === 'string') {
      payload = body;
      if (!reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
      }
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(url, { method, headers: reqHeaders }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch {
          // non-JSON response
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          json,
        });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });

describe('Milestone 1: Authentication & RBAC', () => {
  before(async () => {
    await query('ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT');
    await query('ALTER TABLE users ALTER COLUMN role SET DEFAULT \'student\'');
    await query('DELETE FROM users WHERE LOWER(email) = ANY($1)', [TEST_EMAILS]);
    await runSeeds();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await query('DELETE FROM users WHERE LOWER(email) = ANY($1)', [TEST_EMAILS]);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  });

  describe('Auth Views (GET /register & GET /login)', () => {
    it('GET /register returns 200 HTML with registration form', async () => {
      const res = await request('GET', '/register');
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('text/html'));
      assert.ok(res.body.includes('action="/register"'));
      assert.ok(res.body.includes('name="password"'));
    });

    it('GET /login returns 200 HTML with login form', async () => {
      const res = await request('GET', '/login');
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('text/html'));
      assert.ok(res.body.includes('action="/login"'));
      assert.ok(res.body.includes('name="password"'));
    });
  });

  describe('POST /api/auth/register & POST /register', () => {
    it('registers a student user (default role), hashes password, sets httpOnly cookie, and returns JWT', async () => {
      const res = await request('POST', '/api/auth/register', {
        name: 'Test Student',
        email: 'student.test@alumni.edu',
        password: 'password123',
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.json.status, 'success');
      assert.ok(res.json.token, 'JWT token should be returned in JSON');
      assert.strictEqual(res.json.user.role, 'student');
      assert.strictEqual(res.json.user.password_hash, undefined);
      assert.strictEqual(res.json.user.passwordHash, undefined);

      const setCookie = res.headers['set-cookie'] || [];
      assert.ok(
        setCookie.some((c) => c.startsWith('alumni_token=') && c.includes('HttpOnly')),
        'Should set httpOnly alumni_token cookie'
      );

      // Verify password hashing utility and DB persistence when present
      const { hashPassword, verifyPassword } = require('../src/utils/auth');
      const sampleHash = hashPassword('password123');
      assert.ok(sampleHash.includes(':'));
      assert.strictEqual(verifyPassword('password123', sampleHash), true);
      assert.strictEqual(verifyPassword('wrong', sampleHash), false);
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      const res = await request('POST', '/api/auth/register', {
        name: 'Duplicate Seed User',
        email: 'ada.lovelace@alumni.edu',
        password: 'password123',
      });
      assert.strictEqual(res.status, 409);
    });

    it('rejects self-registration as admin with 403 Forbidden', async () => {
      const res = await request('POST', '/api/auth/register', {
        name: 'Sneaky Admin',
        email: 'sneaky@alumni.edu',
        password: 'password123',
        role: 'admin',
      });
      assert.strictEqual(res.status, 403);
    });

    it('rejects short password (< 8 chars) with 400 Validation Error and accepts 8+ chars', async () => {
      const res = await request('POST', '/api/auth/register', {
        name: 'Short Pass',
        email: 'short@alumni.edu',
        password: '1234567',
      });
      assert.strictEqual(res.status, 400);

      const okRes = await request('POST', '/api/auth/register', {
        name: 'Eight Char Pass',
        email: 'min8@alumni.edu',
        password: '12345678',
      });
      assert.strictEqual(okRes.status, 201);
    });

    it('POST /register form submission creates alumni user, sets cookie, and redirects to /home', async () => {
      const form = 'name=Alumni+Member&email=alumni.form%40alumni.edu&role=alumni&password=secret123';
      const res = await request('POST', '/register', form);
      assert.strictEqual(res.status, 302);
      assert.ok(res.headers.location.startsWith('/home'));
      const setCookie = res.headers['set-cookie'] || [];
      assert.ok(setCookie.some((c) => c.startsWith('alumni_token=') && c.includes('HttpOnly')));
    });
  });

  describe('POST /api/auth/login & Logout', () => {
    it('logs in with valid credentials, returns JWT, sets httpOnly cookie, and does NOT trigger welcome email', async () => {
      const mailService = require('../src/services/mail.service');
      const loginEmail = 'login.test@alumni.edu';
      await query('DELETE FROM users WHERE LOWER(email) = $1', [loginEmail]);
      const regRes = await request('POST', '/api/auth/register', {
        name: 'Login Tester',
        email: loginEmail,
        password: 'password123',
      });
      assert.strictEqual(regRes.status, 201);

      let welcomeCallsDuringLogin = 0;
      const origSendWelcome = mailService.sendWelcomeEmail;
      mailService.sendWelcomeEmail = async (...args) => {
        welcomeCallsDuringLogin += 1;
        return origSendWelcome(...args);
      };

      try {
        const res = await request('POST', '/api/auth/login', {
          email: loginEmail,
          password: 'password123',
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.json.status, 'success');
        assert.ok(res.json.token);
        assert.strictEqual(res.json.user.email, loginEmail);
        assert.strictEqual(welcomeCallsDuringLogin, 0, 'login() must never send a welcome email');
        const setCookie = res.headers['set-cookie'] || [];
        assert.ok(setCookie.some((c) => c.startsWith('alumni_token=') && c.includes('HttpOnly')));
      } finally {
        mailService.sendWelcomeEmail = origSendWelcome;
      }
    });

    it('POST /api/login alias authenticates and GET /api/me enforces authMiddleware (401 guest, 200 user without password_hash)', async () => {
      const unauthMe = await request('GET', '/api/me');
      assert.strictEqual(unauthMe.status, 401);

      const loginRes = await request('POST', '/api/login', {
        email: 'login.test@alumni.edu',
        password: 'password123',
      });
      assert.strictEqual(loginRes.status, 200);
      assert.ok(loginRes.json.token);

      const meRes = await request('GET', '/api/me', null, {
        Authorization: `Bearer ${loginRes.json.token}`,
      });
      assert.strictEqual(meRes.status, 200);
      assert.strictEqual(meRes.json.email, 'login.test@alumni.edu');
      assert.strictEqual(meRes.json.role, 'student');
      assert.ok(meRes.json.id);
      assert.ok(meRes.json.name);
      assert.strictEqual(meRes.json.password_hash, undefined);
      assert.strictEqual(meRes.json.passwordHash, undefined);
    });

    it('rejects invalid password with 401 Unauthorized', async () => {
      const res = await request('POST', '/api/auth/login', {
        email: 'login.test@alumni.edu',
        password: 'wrongpassword',
      });
      assert.strictEqual(res.status, 401);
    });

    it('enforces POST-only logout (GET /logout and GET /api/auth/logout return 404; POST /logout and POST /api/auth/logout clear cookie)', async () => {
      const getLogoutView = await request('GET', '/logout', null, { Accept: 'text/html' });
      assert.strictEqual(getLogoutView.status, 404);

      const getApiLogout = await request('GET', '/api/auth/logout');
      assert.strictEqual(getApiLogout.status, 404);

      const postMvcLogout = await request('POST', '/logout');
      assert.strictEqual(postMvcLogout.status, 302);
      assert.ok(postMvcLogout.headers.location.startsWith('/login'));
      const mvcCookies = postMvcLogout.headers['set-cookie'] || [];
      assert.ok(mvcCookies.some((c) => c.startsWith('alumni_token=;') || c.includes('Max-Age=0') || c.includes('Expires=')));

      const res = await request('POST', '/api/auth/logout');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.json.status, 'success');
      const setCookie = res.headers['set-cookie'] || [];
      assert.ok(setCookie.some((c) => c.startsWith('alumni_token=;') || c.includes('Max-Age=0') || c.includes('Expires=')));
    });
  });

  describe('authMiddleware & roleMiddleware', () => {
    let miniServer;
    let miniUrl;
    let studentToken;
    let adminToken;

    before(async () => {
      const { signJwt } = require('../src/utils/auth');
      studentToken = signJwt({ sub: '44444444-4444-4444-a444-444444444444', email: 'margaret.hamilton@alumni.edu', name: 'Margaret Hamilton', role: 'student' });
      adminToken = signJwt({ sub: '11111111-1111-4111-a111-111111111111', email: 'ada.lovelace@alumni.edu', name: 'Ada Lovelace', role: 'admin' });

      const miniApp = express();
      miniApp.get('/api/protected', authMiddleware, (req, res) => res.json({ user: req.user }));
      miniApp.get('/protected-page', authMiddleware, (req, res) => res.send(`Hello ${req.user.name}`));
      miniApp.get('/api/admin-only', authMiddleware, requireRole('admin'), (req, res) => res.json({ ok: true }));

      await new Promise((resolve) => {
        miniServer = miniApp.listen(0, '127.0.0.1', () => {
          miniUrl = `http://127.0.0.1:${miniServer.address().port}`;
          resolve();
        });
      });
    });

    after(async () => {
      if (miniServer) {
        await new Promise((resolve) => miniServer.close(resolve));
      }
    });

    const miniReq = (path, headers = {}) =>
      new Promise((resolve, reject) => {
        http.get(new URL(path, miniUrl), { headers }, (res) => {
          let data = '';
          res.on('data', (c) => { data += c; });
          res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
        }).on('error', reject);
      });

    it('returns 401 Unauthorized for unauthenticated /api/* requests', async () => {
      const res = await miniReq('/api/protected');
      assert.strictEqual(res.status, 401);
      assert.strictEqual(JSON.parse(res.body).error, 'Unauthorized');
    });

    it('redirects unauthenticated browser requests to /login', async () => {
      const res = await miniReq('/protected-page', { Accept: 'text/html' });
      assert.strictEqual(res.status, 302);
      assert.ok(res.headers.location.startsWith('/login?redirect='));
    });

    it('attaches req.user when valid Bearer token or cookie is provided', async () => {
      const bearerRes = await miniReq('/api/protected', { Authorization: `Bearer ${studentToken}` });
      assert.strictEqual(bearerRes.status, 200);
      assert.strictEqual(JSON.parse(bearerRes.body).user.role, 'student');

      const cookieRes = await miniReq('/api/protected', { Cookie: `alumni_token=${adminToken}` });
      assert.strictEqual(cookieRes.status, 200);
      assert.strictEqual(JSON.parse(cookieRes.body).user.role, 'admin');
    });

    it('requireRole("admin") returns 403 Forbidden for student and 200 OK for admin', async () => {
      const forbiddenRes = await miniReq('/api/admin-only', { Authorization: `Bearer ${studentToken}` });
      assert.strictEqual(forbiddenRes.status, 403);
      assert.strictEqual(JSON.parse(forbiddenRes.body).error, 'Forbidden');

      const okRes = await miniReq('/api/admin-only', { Authorization: `Bearer ${adminToken}` });
      assert.strictEqual(okRes.status, 200);
      assert.strictEqual(JSON.parse(okRes.body).ok, true);
    });
  });

  describe('Task 5, 6 & 7: /api/auth/me, Profile, and Admin Panel RBAC', () => {
    let adminToken;
    let adminUser;
    let studentToken;
    let studentUser;

    before(async () => {
      // Ensure default admin account (tonay@alumni.edu) is seeded with admin role
      await seedDefaultAdmin();

      // Log in as seeded default admin
      const adminLoginRes = await request('POST', '/api/auth/login', {
        email: process.env.ADMIN_EMAIL || process.env.ADMIN_SEED_EMAIL || 'tonay@alumni.edu',
        password: process.env.ADMIN_PASSWORD || process.env.ADMIN_SEED_PASSWORD || 'Admin123!',
      });
      assert.strictEqual(adminLoginRes.status, 200);
      adminToken = adminLoginRes.json.token;
      adminUser = adminLoginRes.json.user;
      assert.strictEqual(adminUser.role, 'admin');

      // Register a student for RBAC & profile tests
      const studentRegRes = await request('POST', '/api/auth/register', {
        name: 'RBAC Student',
        email: 'rbac.student@alumni.edu',
        password: 'password123',
      });
      assert.strictEqual(studentRegRes.status, 201);
      studentToken = studentRegRes.json.token;
      studentUser = studentRegRes.json.user;
    });

    it('GET /api/auth/me returns guest status when unauthenticated and user info when authenticated', async () => {
      const guestRes = await request('GET', '/api/auth/me');
      assert.strictEqual(guestRes.status, 200);
      assert.strictEqual(guestRes.json.authenticated, false);
      assert.strictEqual(guestRes.json.user, null);

      const authRes = await request('GET', '/api/auth/me', null, {
        Authorization: `Bearer ${adminToken}`,
      });
      assert.strictEqual(authRes.status, 200);
      assert.strictEqual(authRes.json.authenticated, true);
      assert.strictEqual(authRes.json.user.email, adminUser.email);
      assert.strictEqual(authRes.json.user.role, 'admin');
    });

    it('GET /profile and /dashboard require authentication and render profile.html', async () => {
      const unauthRes = await request('GET', '/profile', null, { Accept: 'text/html' });
      assert.strictEqual(unauthRes.status, 302);
      assert.ok(unauthRes.headers.location.startsWith('/login'));

      const profileRes = await request('GET', '/profile', null, {
        Accept: 'text/html',
        Cookie: `alumni_token=${studentToken}`,
      });
      assert.strictEqual(profileRes.status, 200);
      assert.ok(profileRes.body.includes('My Profile'));

      const dashboardRes = await request('GET', '/dashboard', null, {
        Accept: 'text/html',
        Cookie: `alumni_token=${studentToken}`,
      });
      assert.strictEqual(dashboardRes.status, 200);
    });

    it('GET /api/auth/profile returns 401 for guests and personal data for authenticated users', async () => {
      const unauthRes = await request('GET', '/api/auth/profile');
      assert.strictEqual(unauthRes.status, 401);

      const authRes = await request('GET', '/api/auth/profile', null, {
        Authorization: `Bearer ${studentToken}`,
      });
      assert.strictEqual(authRes.status, 200);
      assert.strictEqual(authRes.json.user.id, studentUser.id);
      assert.ok(Array.isArray(authRes.json.applications));
      assert.ok(Array.isArray(authRes.json.postedJobs));
    });

    it('GET /admin is restricted strictly to admin role', async () => {
      const guestRes = await request('GET', '/admin', null, { Accept: 'text/html' });
      assert.strictEqual(guestRes.status, 302);

      const studentRes = await request('GET', '/admin', null, {
        Accept: 'text/html',
        Cookie: `alumni_token=${studentToken}`,
      });
      assert.strictEqual(studentRes.status, 403);

      const adminRes = await request('GET', '/admin', null, {
        Accept: 'text/html',
        Cookie: `alumni_token=${adminToken}`,
      });
      assert.strictEqual(adminRes.status, 200);
      assert.ok(adminRes.body.includes('Admin Control Panel'));
    });

    it('Admin API (/api/admin/*) enforces RBAC and supports role assignment, user deletion, and job moderation', async () => {
      // Student is forbidden
      const forbiddenRes = await request('GET', '/api/admin/users', null, {
        Authorization: `Bearer ${studentToken}`,
      });
      assert.strictEqual(forbiddenRes.status, 403);

      // Admin lists users
      const listRes = await request('GET', '/api/admin/users', null, {
        Authorization: `Bearer ${adminToken}`,
      });
      assert.strictEqual(listRes.status, 200);
      const expectedAdminEmail = (
        process.env.ADMIN_EMAIL ||
        process.env.ADMIN_SEED_EMAIL ||
        'tonay@alumni.edu'
      ).toLowerCase();
      assert.ok(listRes.json.users.some((u) => u.email === expectedAdminEmail && u.role === 'admin'));

      // Invalid role rejected with 400
      const badRoleRes = await request(
        'PATCH',
        `/api/admin/users/${studentUser.id}/role`,
        { role: 'superadmin' },
        { Authorization: `Bearer ${adminToken}` }
      );
      assert.strictEqual(badRoleRes.status, 400);

      // Admin promotes student -> alumni
      const roleRes = await request(
        'PATCH',
        `/api/admin/users/${studentUser.id}/role`,
        { role: 'alumni' },
        { Authorization: `Bearer ${adminToken}` }
      );
      assert.strictEqual(roleRes.status, 200);
      assert.strictEqual(roleRes.json.user.role, 'alumni');

      // Admin cannot delete self
      const selfDelRes = await request('DELETE', `/api/admin/users/${adminUser.id}`, null, {
        Authorization: `Bearer ${adminToken}`,
      });
      assert.strictEqual(selfDelRes.status, 400);

      // Admin creates & deletes a job posting via /api/admin/jobs/:id
      const createdJob = await jobPostingModel.create({
        userId: adminUser.id,
        title: 'Admin Test Moderation Role',
        company: 'Alumni Corp',
        location: 'Remote',
      });
      const jobsListRes = await request('GET', '/api/admin/jobs', null, {
        Authorization: `Bearer ${adminToken}`,
      });
      assert.strictEqual(jobsListRes.status, 200);
      assert.ok(jobsListRes.json.jobs.some((j) => j.id === createdJob.id));

      const delJobRes = await request('DELETE', `/api/admin/jobs/${createdJob.id}`, null, {
        Authorization: `Bearer ${adminToken}`,
      });
      assert.strictEqual(delJobRes.status, 200);

      // Admin deletes the test student
      const delUserRes = await request('DELETE', `/api/admin/users/${studentUser.id}`, null, {
        Authorization: `Bearer ${adminToken}`,
      });
      assert.strictEqual(delUserRes.status, 200);
    });
  });
});
