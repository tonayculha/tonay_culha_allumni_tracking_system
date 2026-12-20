const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

process.env.NODE_ENV = 'test';

const app = require('../src/app');
const mailtrapProvider = require('../src/providers/mailtrap.provider');
const mailService = require('../src/services/mail.service');
const { pool, query } = require('../src/config/db');
const { runMigrations } = require('../src/db/migrate');
const { seedDefaultAdmin } = require('../src/db/seed');

const TEST_STUDENT_EMAIL = 'mail.rbac.student@alumni.edu';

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
    }

    const req = http.request(url, { method, headers: reqHeaders }, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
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
    if (payload !== null) {
      req.write(payload);
    }
    req.end();
  });

describe('Milestone 2: Mailtrap Service -> Provider & Admin Test Mail', () => {
  let adminToken;
  let studentToken;

  before(async () => {
    await runMigrations();
    await query('DELETE FROM users WHERE LOWER(email) = $1', [TEST_STUDENT_EMAIL]);
    await seedDefaultAdmin();

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const adminLoginRes = await request('POST', '/api/auth/login', {
      email: process.env.ADMIN_EMAIL || process.env.ADMIN_SEED_EMAIL || 'tonay@alumni.edu',
      password: process.env.ADMIN_PASSWORD || process.env.ADMIN_SEED_PASSWORD || 'Admin123!',
    });
    assert.strictEqual(adminLoginRes.status, 200);
    adminToken = adminLoginRes.json.token;

    const studentRegRes = await request('POST', '/api/auth/register', {
      name: 'Mail RBAC Student',
      email: TEST_STUDENT_EMAIL,
      password: 'password123',
      role: 'student',
    });
    assert.strictEqual(studentRegRes.status, 201);
    studentToken = studentRegRes.json.token;
  });

  after(async () => {
    await query('DELETE FROM users WHERE LOWER(email) = $1', [TEST_STUDENT_EMAIL]);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  });

  describe('Provider & Service Layer (mailtrap.provider -> mail.service)', () => {
    it('mailtrap.provider.isSmtpConfigured() returns false in NODE_ENV=test and enforces 5s SMTP timeouts', () => {
      assert.strictEqual(mailtrapProvider.isSmtpConfigured(), false);
      const transportOpts = mailtrapProvider.getTransportOptions();
      assert.strictEqual(transportOpts.connectionTimeout, 5000);
      assert.strictEqual(transportOpts.greetingTimeout, 5000);
      assert.strictEqual(transportOpts.socketTimeout, 5000);
    });

    it('mailtrap.provider.sendMail() returns a mocked result without external network calls', async () => {
      const result = await mailtrapProvider.sendMail({
        to: 'recipient@alumni.edu',
        subject: 'Provider Unit Test',
        text: 'Hello',
        html: '<p>Hello</p>',
      });
      assert.strictEqual(result.mocked, true);
      assert.deepStrictEqual(result.accepted, ['recipient@alumni.edu']);
      assert.ok(result.messageId.includes('@mailtrap.local'));
    });

    it('mail.service.sendTestEmail() validates recipient email and delegates to provider', async () => {
      await assert.rejects(
        () => mailService.sendTestEmail({ to: 'not-an-email' }),
        (err) => err.status === 400
      );

      const res = await mailService.sendTestEmail({
        to: 'verify@alumni.edu',
        requestedBy: 'tonay@alumni.edu',
      });
      assert.strictEqual(res.recipient, 'verify@alumni.edu');
      assert.strictEqual(res.mocked, true);
      assert.ok(res.subject.includes('Mailtrap Integration Test'));
    });
  });

  describe('Admin Test Mail Endpoint & UI (POST /api/admin/test-mail & GET /admin)', () => {
    it('rejects unauthenticated callers with 401 Unauthorized', async () => {
      const res = await request('POST', '/api/admin/test-mail', {
        email: 'test@alumni.edu',
      });
      assert.strictEqual(res.status, 401);
    });

    it('rejects non-admin callers with 403 Forbidden', async () => {
      const res = await request(
        'POST',
        '/api/admin/test-mail',
        { email: 'test@alumni.edu' },
        { Authorization: `Bearer ${studentToken}` }
      );
      assert.strictEqual(res.status, 403);
    });

    it('returns 400 ValidationError for missing or invalid recipient email', async () => {
      const res = await request(
        'POST',
        '/api/admin/test-mail',
        { email: 'invalid-email' },
        { Authorization: `Bearer ${adminToken}` }
      );
      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.json.status, 'error');
    });

    it('allows admin to trigger mocked test email via POST /api/admin/test-mail', async () => {
      const res = await request(
        'POST',
        '/api/admin/test-mail',
        { email: 'admin.check@alumni.edu' },
        { Authorization: `Bearer ${adminToken}` }
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.json.status, 'success');
      assert.strictEqual(res.json.data.recipient, 'admin.check@alumni.edu');
      assert.strictEqual(res.json.data.mocked, true);
      assert.ok(res.json.data.messageId);
    });

    it('GET /admin renders the Send Test Email card and form', async () => {
      const res = await request('GET', '/admin', null, {
        Accept: 'text/html',
        Cookie: `alumni_token=${adminToken}`,
      });
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.includes('Send Test Email'));
      assert.ok(res.body.includes('admin-test-mail-form'));
      assert.ok(res.body.includes('/api/admin/test-mail'));
    });
  });
});
