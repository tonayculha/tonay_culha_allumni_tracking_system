const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const http = require('http');

// Set test environment
process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.DB_HOST = process.env.TEST_DB_HOST || '127.0.0.1';

const { closePool } = require('../src/config/db');
const { runMigrations } = require('../src/db/migrate');
const { runSeeds } = require('../src/db/seed');
const app = require('../src/app');
const { resetUsers } = require('../src/services/user.service');
const { userModel, UserModel } = require('../src/models/user.model');
const { resetAnnouncements } = require('../src/services/announcement.service');
const { announcementModel, AnnouncementModel } = require('../src/models/announcement.model');
const { jobPostingFactory } = require('../src/db/factories/jobPostingFactory');
const { signJwt } = require('../src/utils/auth');

describe('Alumni Tracking System API Test Suite', () => {
  let server;
  const baseUrl = 'http://127.0.0.1:3001';

  const adminToken = signJwt({
    sub: '11111111-1111-4111-a111-111111111111',
    email: 'ada.lovelace@alumni.edu',
    name: 'Ada Lovelace',
    role: 'admin',
  });
  const turingToken = signJwt({
    sub: '22222222-2222-4222-a222-222222222222',
    email: 'alan.turing@alumni.edu',
    name: 'Alan Turing',
    role: 'alumni',
  });
  const hopperToken = signJwt({
    sub: '33333333-3333-4333-a333-333333333333',
    email: 'grace.hopper@alumni.edu',
    name: 'Grace Hopper',
    role: 'alumni',
  });
  const studentToken = signJwt({
    sub: '44444444-4444-4444-a444-444444444444',
    email: 'margaret.hamilton@alumni.edu',
    name: 'Margaret Hamilton',
    role: 'student',
  });

  const adminAuth = { Authorization: `Bearer ${adminToken}` };
  const turingAuth = { Authorization: `Bearer ${turingToken}` };
  const hopperAuth = { Authorization: `Bearer ${hopperToken}` };
  const studentAuth = { Authorization: `Bearer ${studentToken}` };

  const adminCookie = { Cookie: `alumni_token=${adminToken}` };
  const hopperCookie = { Cookie: `alumni_token=${hopperToken}` };

  before(async () => {
    await runMigrations();
    await runSeeds();
    await new Promise((resolve) => {
      server = app.listen(3001, '127.0.0.1', resolve);
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closePool();
  });

  const apiRequest = (method, path, data = null, headers = {}) => {
    return new Promise((resolve, reject) => {
      const url = new URL(path, baseUrl);
      const reqHeaders = { ...headers };
      let postData = null;

      if (data !== null) {
        postData = typeof data === 'string' ? data : JSON.stringify(data);
        reqHeaders['Content-Type'] = reqHeaders['Content-Type'] || 'application/json';
        reqHeaders['Content-Length'] = Buffer.byteLength(postData);
      }

      const req = http.request(
        url,
        {
          method,
          headers: reqHeaders,
        },
        (res) => {
          let body = '';
          res.on('data', (chunk) => {
            body += chunk;
          });
          res.on('end', () => {
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              body,
              json: () => (body ? JSON.parse(body) : null),
            });
          });
        }
      );

      req.on('error', reject);
      if (postData) {
        req.write(postData);
      }
      req.end();
    });
  };

  const request = (path, headers = {}) => apiRequest('GET', path, null, headers);

  // ==========================================
  // Week 1 & 2 Parity Tests
  // ==========================================
  describe('Health Check Endpoints & Default HTML Root', () => {
    test('GET / returns 200 HTML homepage by default (even with Accept: */* like curl -i)', async () => {
      const resWildcard = await request('/', { Accept: '*/*' });
      assert.strictEqual(resWildcard.statusCode, 200);
      assert.match(resWildcard.headers['content-type'], /text\/html/);
      assert.match(resWildcard.body, /<title>Alumni Tracking System \| Home<\/title>/);

      const resDefault = await request('/');
      assert.strictEqual(resDefault.statusCode, 200);
      assert.match(resDefault.headers['content-type'], /text\/html/);
    });

    test('GET /health returns 200 with status ok, uptime, and checks', async () => {
      const res = await request('/health');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /json/);

      const data = res.json();
      assert.strictEqual(data.status, 'ok');
      assert.strictEqual(typeof data.uptime, 'number');
      assert.ok(data.checks);
      assert.strictEqual(data.checks.database.connected, true);
    });
  });

  describe('Parametric Greeting Endpoint', () => {
    test('GET /hello/Alice returns personalized greeting', async () => {
      const res = await request('/hello/Alice');
      assert.strictEqual(res.statusCode, 200);

      const data = res.json();
      assert.strictEqual(data.status, 'success');
      assert.strictEqual(data.name, 'Alice');
      assert.match(data.message, /Hello, Alice!/);
    });

    test('GET /hello/Dr%20Smith handles URL-encoded parameter', async () => {
      const res = await request('/hello/Dr%20Smith');
      assert.strictEqual(res.statusCode, 200);

      const data = res.json();
      assert.strictEqual(data.name, 'Dr Smith');
      assert.match(data.message, /Hello, Dr Smith!/);
    });
  });

  describe('Calculation Endpoint', () => {
    test('GET /sum/15/27 correctly sums two positive integers', async () => {
      const res = await request('/sum/15/27');
      assert.strictEqual(res.statusCode, 200);

      const data = res.json();
      assert.strictEqual(data.status, 'success');
      assert.strictEqual(data.operation, 'sum');
      assert.strictEqual(data.number1, 15);
      assert.strictEqual(data.number2, 27);
      assert.strictEqual(data.result, 42);
    });

    test('GET /sum/-10/25 correctly handles negative numbers', async () => {
      const res = await request('/sum/-10/25');
      assert.strictEqual(res.statusCode, 200);

      const data = res.json();
      assert.strictEqual(data.result, 15);
    });

    test('GET /sum/3.14/2.86 correctly handles floating-point numbers', async () => {
      const res = await request('/sum/3.14/2.86');
      assert.strictEqual(res.statusCode, 200);

      const data = res.json();
      assert.strictEqual(data.result, 6);
    });

    test('GET /sum/abc/5 returns 400 Bad Request for non-numeric input', async () => {
      const res = await request('/sum/abc/5');
      assert.strictEqual(res.statusCode, 400);

      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'Invalid input');
      assert.strictEqual(data.received.number1, 'abc');
      assert.strictEqual(data.received.number2, '5');
    });

    test('GET /sum/12/xyz returns 400 Bad Request when second param is invalid', async () => {
      const res = await request('/sum/12/xyz');
      assert.strictEqual(res.statusCode, 400);

      const data = res.json();
      assert.strictEqual(data.status, 'error');
    });

    test('GET /sum/foo/bar returns 400 Bad Request when both params are invalid', async () => {
      const res = await request('/sum/foo/bar');
      assert.strictEqual(res.statusCode, 400);

      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.details.length, 2);
    });
  });

  describe('Static & Info Views', () => {
    test('GET / with Accept: text/html returns redesigned HTML homepage', async () => {
      const res = await request('/', { Accept: 'text/html,application/xhtml+xml' });
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /html/);
      assert.match(res.body, /<title>Alumni Tracking System \| Home<\/title>/);
      assert.match(res.body, /<header>/);
      assert.match(res.body, /<main>/);
      assert.match(res.body, /<footer>/);
    });

    test('GET /home returns semantic HTML view', async () => {
      const res = await request('/home');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /html/);
      assert.match(res.body, /<title>Alumni Tracking System \| Home<\/title>/);
      assert.match(res.body, /<header>/);
      assert.match(res.body, /<main>/);
      assert.match(res.body, /<footer>/);
    });

    test('GET /about returns semantic HTML view with architecture info', async () => {
      const res = await request('/about');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /html/);
      assert.match(res.body, /About the Project/);
      assert.match(res.body, /One-Command Rule/);
    });
  });

  describe('404 Handling', () => {
    test('GET /unknown-route with JSON accepts header returns 404 JSON', async () => {
      const res = await request('/unknown-route', { Accept: 'application/json' });
      assert.strictEqual(res.statusCode, 404);
      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'Not Found');
      assert.strictEqual(
        data.reason,
        "The requested resource or endpoint 'GET /unknown-route' does not exist on this server."
      );
      assert.strictEqual(data.path, '/unknown-route');
      assert.strictEqual(data.method, 'GET');
    });
  });

  // ==========================================
  // Week 3 Requirements: /api prefix endpoints
  // ==========================================
  describe('Week 3: Health Check Endpoint (/api/health)', () => {
    test('GET /api/health returns 200 with status, timestamp, uptime, and structured checks', async () => {
      const res = await request('/api/health');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /json/);

      const data = res.json();
      assert.strictEqual(data.status, 'ok');
      assert.strictEqual(typeof data.uptime, 'number');
      assert.ok(data.timestamp, 'timestamp must be present');
      assert.ok(data.service, 'service name must be present');
      assert.ok(data.system, 'system diagnostics must be present');
      assert.strictEqual(data.database.connected, true);
      assert.ok(data.checks, 'checks object must be present');
      assert.strictEqual(data.checks.database.connected, true);
      assert.strictEqual(typeof data.checks.mail.configured, 'boolean');
      assert.ok(data.checks.mail.host);
      assert.strictEqual(data.checks.mail.port, 2525);
      assert.ok(data.checks.mail.status);
      assert.strictEqual(data.checks.insight.configured, true);
      assert.strictEqual(data.checks.insight.provider, 'adviceslip.com');
    });

    test('GET /api/health returns HTTP 503 whenever database.connected is false', async () => {
      const healthService = require('../src/services/health.service');
      const origGetHealthStatus = healthService.getHealthStatus;
      healthService.getHealthStatus = async () => ({
        status: 'degraded',
        database: { connected: false },
        checks: {
          database: { connected: false, status: 'down' },
          mail: { configured: false, host: 'sandbox.smtp.mailtrap.io', port: 2525, status: 'mock_fallback' },
          insight: { configured: true, provider: 'adviceslip.com', status: 'ready' },
        },
      });

      try {
        const res = await request('/api/health');
        assert.strictEqual(res.statusCode, 503);
        assert.strictEqual(res.json().database.connected, false);
      } finally {
        healthService.getHealthStatus = origGetHealthStatus;
      }
    });
  });

  describe('Week 3: Swagger / OpenAPI Documentation', () => {
    test('GET /api/swagger/ returns 200 with interactive Swagger UI HTML', async () => {
      const res = await request('/api/swagger/');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /html/);
      assert.match(res.body, /swagger-ui/i);
    });

    test('GET /api/docs/ returns 200 with interactive Swagger UI HTML', async () => {
      const res = await request('/api/docs/');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /html/);
      assert.match(res.body, /swagger-ui/i);
    });

    test('GET /api/swagger redirects or resolves to documentation', async () => {
      const res = await request('/api/swagger');
      // Either 301 redirect to /api/swagger/ or 200 directly
      assert.ok([200, 301, 302].includes(res.statusCode));
    });

    test('GET /api/swagger.json returns valid OpenAPI 3.0 specification with user routes', async () => {
      const res = await request('/api/swagger.json');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /json/);

      const spec = res.json();
      assert.strictEqual(spec.openapi, '3.0.0');
      assert.strictEqual(spec.info.title, 'Alumni Tracking System API');
      assert.ok(spec.paths['/users'], 'paths must contain /users');
      assert.ok(spec.paths['/users/{id}'], 'paths must contain /users/{id}');
      assert.ok(spec.paths['/api/users'], 'paths must contain /api/users');
      assert.ok(spec.paths['/api/users/{id}'], 'paths must contain /api/users/{id}');
      assert.ok(spec.paths['/announcements'], 'paths must contain /announcements');
      assert.ok(spec.paths['/announcements/{id}'], 'paths must contain /announcements/{id}');
      assert.ok(spec.paths['/api/announcements'], 'paths must contain /api/announcements');
      assert.ok(spec.paths['/api/announcements/{id}'], 'paths must contain /api/announcements/{id}');
      assert.ok(spec.components.schemas.User, 'schemas must contain User model');
      assert.ok(spec.components.schemas.CreateUserInput, 'schemas must contain CreateUserInput');
      assert.ok(spec.components.schemas.Announcement, 'schemas must contain Announcement model');
      assert.ok(spec.components.schemas.CreateAnnouncementInput, 'schemas must contain CreateAnnouncementInput');
      const tagNames = spec.tags.map((t) => t.name);
      assert.ok(tagNames.includes('Users API (REST)'), 'tags must contain Users API (REST)');
      assert.ok(tagNames.includes('Users View (MVC)'), 'tags must contain Users View (MVC)');
      assert.ok(tagNames.includes('Announcements API (REST)'), 'tags must contain Announcements API (REST)');
      assert.ok(tagNames.includes('Announcements View (MVC)'), 'tags must contain Announcements View (MVC)');
    });
  });

  describe('Week 3: In-Memory User CRUD Operations (/api/users)', () => {
    beforeEach(async () => {
      await resetUsers();
    });

    test('GET /api/users returns initial seed users (at least 3-4 users) when authenticated and excludes password_hash', async () => {
      const res = await request('/api/users', adminAuth);
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /json/);

      const users = res.json();
      assert.ok(Array.isArray(users), 'Response should be a JSON array of users');
      assert.ok(users.length >= 3, `Expected at least 3 seed users, got ${users.length}`);

      for (const user of users) {
        assert.ok(user.id, 'User must have an id');
        assert.ok(user.name, 'User must have a name');
        assert.ok(user.email, 'User must have an email');
        assert.ok(user.role, 'User must have a role');
        assert.ok(user.createdAt, 'User must have a createdAt timestamp');
        assert.strictEqual(user.password_hash, undefined, 'password_hash must never be returned');
      }
    });

    test('POST /api/users creates a new user and returns 201 with generated UUID', async () => {
      const newUserPayload = {
        name: 'Grace Hopper Clone',
        email: 'grace.clone@alumni.edu',
        role: 'alumni',
      };

      const res = await apiRequest('POST', '/api/users', newUserPayload);
      assert.strictEqual(res.statusCode, 201);
      assert.match(res.headers['content-type'], /json/);

      const created = res.json();
      assert.ok(created.id, 'User must have a generated UUID');
      // UUID format check: 8-4-4-4-12 hex characters
      assert.match(created.id, /^[0-9a-fA-F-]{36}$/);
      assert.strictEqual(created.name, newUserPayload.name);
      assert.strictEqual(created.email, newUserPayload.email);
      assert.strictEqual(created.role, newUserPayload.role);
      assert.ok(created.createdAt);

      // Verify the user is now in the array
      const listRes = await request('/api/users', adminAuth);
      const allUsers = listRes.json();
      assert.ok(allUsers.some((u) => u.id === created.id));
    });

    test('POST /api/users returns 400 for invalid/missing fields and defaults omitted role to student', async () => {
      // Missing name
      let res = await apiRequest('POST', '/api/users', { email: 'bad@alumni.edu', role: 'student' });
      assert.strictEqual(res.statusCode, 400);

      // Invalid email
      res = await apiRequest('POST', '/api/users', { name: 'Bad Email', email: 'not-an-email', role: 'student' });
      assert.strictEqual(res.statusCode, 400);

      // Invalid role value
      res = await apiRequest('POST', '/api/users', { name: 'Bad Role', email: 'badrole@alumni.edu', role: 'superadmin' });
      assert.strictEqual(res.statusCode, 400);

      // Omitted role defaults safely to non-admin 'student'
      res = await apiRequest('POST', '/api/users', { name: 'Default Role User', email: 'norole@alumni.edu' });
      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(res.json().role, 'student');
    });

    test('POST /api/users returns 409 Conflict when creating with an already registered email', async () => {
      const res = await apiRequest('POST', '/api/users', {
        name: 'Duplicate Ada',
        email: 'ada.lovelace@alumni.edu', // Seed user email
        role: 'student',
      });

      assert.strictEqual(res.statusCode, 409);
      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'ConflictError');
    });

    test('GET /api/users/:id returns 200 with matching user', async () => {
      const seedId = '11111111-1111-4111-a111-111111111111';
      const res = await request(`/api/users/${seedId}`, adminAuth);
      assert.strictEqual(res.statusCode, 200);

      const user = res.json();
      assert.strictEqual(user.id, seedId);
      assert.strictEqual(user.name, 'Ada Lovelace');
      assert.strictEqual(user.email, 'ada.lovelace@alumni.edu');
      assert.strictEqual(user.password_hash, undefined);
    });

    test('GET /api/users/:id returns 404 for unknown user ID', async () => {
      const res = await request('/api/users/99999999-9999-9999-9999-999999999999', adminAuth);
      assert.strictEqual(res.statusCode, 404);
      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'NotFoundError');
    });

    test('PUT /api/users/:id updates full user and returns 200', async () => {
      const seedId = '22222222-2222-4222-a222-222222222222';
      const updatePayload = {
        name: 'Alan Mathison Turing',
        email: 'alan.turing.updated@alumni.edu',
        role: 'alumni',
      };

      const res = await apiRequest('PUT', `/api/users/${seedId}`, updatePayload, adminAuth);
      assert.strictEqual(res.statusCode, 200);

      const updated = res.json();
      assert.strictEqual(updated.id, seedId);
      assert.strictEqual(updated.name, updatePayload.name);
      assert.strictEqual(updated.email, updatePayload.email);
      assert.strictEqual(updated.role, updatePayload.role);
      assert.ok(updated.updatedAt);

      // Verify persistence in subsequent GET
      const getRes = await request(`/api/users/${seedId}`, adminAuth);
      assert.strictEqual(getRes.json().name, updatePayload.name);
    });

    test('PUT /api/users/:id returns 404 for non-existent ID', async () => {
      const res = await apiRequest('PUT', '/api/users/99999999-9999-9999-9999-999999999999', {
        name: 'Ghost User',
        email: 'ghost@alumni.edu',
        role: 'student',
      }, adminAuth);
      assert.strictEqual(res.statusCode, 404);
    });

    test('PATCH /api/users/:id partially updates user and returns 200', async () => {
      const seedId = '33333333-3333-4333-a333-333333333333';
      const res = await apiRequest('PATCH', `/api/users/${seedId}`, {
        role: 'student',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 200);
      const user = res.json();
      assert.strictEqual(user.id, seedId);
      assert.strictEqual(user.role, 'student');
      assert.strictEqual(user.name, 'Grace Hopper'); // unchanged

      // Verify persistence
      const getRes = await request(`/api/users/${seedId}`, adminAuth);
      assert.strictEqual(getRes.json().role, 'student');
    });

    test('PATCH /api/users/:id returns 404 for non-existent ID', async () => {
      const res = await apiRequest('PATCH', '/api/users/99999999-9999-9999-9999-999999999999', {
        role: 'student',
      }, adminAuth);
      assert.strictEqual(res.statusCode, 404);
    });

    test('DELETE /api/users/:id removes user from store and returns 200', async () => {
      const seedId = '44444444-4444-4444-a444-444444444444';
      const res = await apiRequest('DELETE', `/api/users/${seedId}`, null, adminAuth);
      assert.strictEqual(res.statusCode, 200);

      const data = res.json();
      assert.strictEqual(data.status, 'success');
      assert.strictEqual(data.id, seedId);

      // Verify subsequent GET returns 404
      const getRes = await request(`/api/users/${seedId}`, adminAuth);
      assert.strictEqual(getRes.statusCode, 404);

      // Verify user count decreased in list
      const listRes = await request('/api/users', adminAuth);
      const allUsers = listRes.json();
      assert.ok(!allUsers.some((u) => u.id === seedId));
    });

    test('DELETE /api/users/:id returns 404 when deleting non-existent ID', async () => {
      const res = await apiRequest('DELETE', '/api/users/99999999-9999-9999-9999-999999999999', null, adminAuth);
      assert.strictEqual(res.statusCode, 404);
    });

    test('In-memory store ensures immutability against external mutation', async () => {
      const res = await request('/api/users', adminAuth);
      const users = res.json();
      // Attempt to tamper with returned object directly
      users[0].name = 'Hacked Name In Memory';

      // Re-fetch to ensure internal store was not mutated
      const reFetch = await request(`/api/users/${users[0].id}`, adminAuth);
      assert.notStrictEqual(reFetch.json().name, 'Hacked Name In Memory');
    });
  });

  // ==========================================
  // Week 4 Requirements: MVC User Views & Dual Controller
  // ==========================================
  describe('Week 4: MVC User View Layer (/users)', () => {
    beforeEach(async () => {
      await resetUsers();
    });

    test('GET /users returns 200 with semantic HTML page and pre-hydrated users', async () => {
      const res = await request('/users', adminCookie);
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /html/);
      assert.match(res.body, /<title>Alumni Tracking System \| Users<\/title>/);
      assert.match(res.body, /User Directory &amp; Management|User Directory/);
      assert.match(res.body, /<table id="users-table">/);
      assert.match(res.body, /Ada Lovelace/);
      assert.match(res.body, /<header>/);
      assert.match(res.body, /<main>/);
      assert.match(res.body, /<footer>/);
    });

    test('POST /users with urlencoded form submission creates user and redirects (302)', async () => {
      const formPayload = 'name=Katherine+Johnson&email=katherine%40alumni.edu&role=alumni';
      const res = await apiRequest('POST', '/users', formPayload, {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/users\?status=created/);

      // Verify user was persisted
      const listRes = await request('/api/users', adminAuth);
      const users = listRes.json();
      assert.ok(users.some((u) => u.email === 'katherine@alumni.edu'));
    });

    test('POST /users with invalid form data redirects with error parameter (302)', async () => {
      const formPayload = 'name=A&email=invalid-email&role=student';
      const res = await apiRequest('POST', '/users', formPayload, {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/users\?error=/);
    });

    test('GET /users/:id with HTML accept header redirects to view query (302)', async () => {
      const seedId = '11111111-1111-4111-a111-111111111111';
      const res = await request(`/users/${seedId}`, { Accept: 'text/html', ...adminCookie });
      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, new RegExp(`/users\\?view=${seedId}`));
    });

    test('GET /users/:id with non-existent ID returns 404', async () => {
      const res = await request('/users/99999999-9999-9999-9999-999999999999', adminCookie);
      assert.strictEqual(res.statusCode, 404);
    });

    test('POST /users/:id/delete with form action deletes user and redirects (302)', async () => {
      const seedId = '33333333-3333-4333-a333-333333333333';
      const res = await apiRequest('POST', `/users/${seedId}/delete`, '', {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/users\?status=deleted/);

      // Verify user is deleted
      const checkRes = await request(`/api/users/${seedId}`, adminAuth);
      assert.strictEqual(checkRes.statusCode, 404);
    });
  });

  // ==========================================
  // Week 4 Requirements: In-Memory UserModel Specification
  // ==========================================
  describe('Week 4: In-Memory UserModel Specification', () => {
    beforeEach(async () => {
      await userModel.reset();
    });

    test('UserModel.findAll returns all seed users defensively cloned', async () => {
      const users = await userModel.findAll();
      assert.ok(Array.isArray(users));
      assert.ok(users.length >= 3);
      assert.strictEqual(users.length, await userModel.count());
    });

    test('UserModel.findById returns target user or null', async () => {
      const user = await userModel.findById('11111111-1111-4111-a111-111111111111');
      assert.ok(user);
      assert.strictEqual(user.name, 'Ada Lovelace');

      const nonExistent = await userModel.findById('non-existent-id');
      assert.strictEqual(nonExistent, null);
    });

    test('UserModel.findByEmail performs case-insensitive lookup', async () => {
      const user = await userModel.findByEmail('ADA.LOVELACE@ALUMNI.EDU');
      assert.ok(user);
      assert.strictEqual(user.id, '11111111-1111-4111-a111-111111111111');

      const notFound = await userModel.findByEmail('missing@alumni.edu');
      assert.strictEqual(notFound, null);
    });

    test('UserModel.create generates record and increments count', async () => {
      const initialCount = await userModel.count();
      const created = await userModel.create({
        name: 'John von Neumann',
        email: 'neumann@alumni.edu',
        role: 'faculty',
      });

      assert.ok(created.id);
      assert.strictEqual(created.name, 'John von Neumann');
      assert.strictEqual(await userModel.count(), initialCount + 1);

      const fetched = await userModel.findById(created.id);
      assert.strictEqual(fetched.name, 'John von Neumann');
    });

    test('UserModel.update modifies properties and updates timestamp', async () => {
      const updated = await userModel.update('22222222-2222-4222-a222-222222222222', {
        name: 'Alan M. Turing',
        role: 'fellow',
      });

      assert.ok(updated);
      assert.strictEqual(updated.name, 'Alan M. Turing');
      assert.strictEqual(updated.role, 'fellow');

      const fetched = await userModel.findById('22222222-2222-4222-a222-222222222222');
      assert.strictEqual(fetched.name, 'Alan M. Turing');
    });

    test('UserModel.delete removes record and decrements count', async () => {
      const initialCount = await userModel.count();
      const success = await userModel.delete('11111111-1111-4111-a111-111111111111');
      assert.strictEqual(success, true);
      assert.strictEqual(await userModel.count(), initialCount - 1);
      assert.strictEqual(await userModel.findById('11111111-1111-4111-a111-111111111111'), null);

      const failed = await userModel.delete('non-existent');
      assert.strictEqual(failed, false);
    });

    test('UserModel enforces strict immutability against external mutations', async () => {
      const users = await userModel.findAll();
      users[0].name = 'Tampered Directly In Memory';

      const verify = await userModel.findById(users[0].id);
      assert.notStrictEqual(verify.name, 'Tampered Directly In Memory');
    });

    test('UserModel static methods delegate properly to singleton instance', async () => {
      assert.strictEqual(typeof UserModel.findAll, 'function');
      const staticUsers = await UserModel.findAll();
      assert.ok(Array.isArray(staticUsers));
      assert.strictEqual(await UserModel.count(), await userModel.count());
    });
  });

  // ==========================================
  // Week 4 Homework: In-Memory Announcement Model Specification
  // ==========================================
  describe('Week 4 Homework: In-Memory Announcement Model Specification', () => {
    beforeEach(async () => {
      await resetAnnouncements();
    });

    test('AnnouncementModel.findAll returns all seed announcements (at least 3)', async () => {
      const items = await announcementModel.findAll();
      assert.ok(Array.isArray(items));
      assert.ok(items.length >= 3, `Expected at least 3 seed items, got ${items.length}`);
      assert.strictEqual(items.length, await announcementModel.count());

      for (const item of items) {
        assert.ok(item.id, 'Announcement must have an id');
        assert.ok(item.title, 'Announcement must have a title');
        assert.ok(item.content, 'Announcement must have content');
        assert.ok(['academic', 'career', 'social'].includes(item.category));
        assert.ok(item.author, 'Announcement must have an author');
        assert.ok(['low', 'normal', 'urgent'].includes(item.priority));
        assert.ok(item.createdAt, 'Announcement must have createdAt timestamp');
      }
    });

    test('AnnouncementModel.findById returns target announcement by UUID or null', async () => {
      const seedId = 'a1111111-1111-4111-a111-111111111111';
      const item = await announcementModel.findById(seedId);
      assert.ok(item);
      assert.strictEqual(item.title, 'Annual Alumni Homecoming 2026');

      const nonExistent = await announcementModel.findById('99999999-9999-9999-9999-999999999999');
      assert.strictEqual(nonExistent, null);
    });

    test('AnnouncementModel.create stores announcement with schema compliance and increments count', async () => {
      const initialCount = await announcementModel.count();
      const created = await announcementModel.create({
        title: 'Spring Research Symposium 2027',
        content: 'Call for undergraduate and graduate research papers across computing sciences.',
        category: 'academic',
        author: 'Dean of Research',
        priority: 'urgent',
      });

      assert.ok(created.id);
      assert.strictEqual(created.title, 'Spring Research Symposium 2027');
      assert.strictEqual(created.category, 'academic');
      assert.strictEqual(created.priority, 'urgent');
      assert.strictEqual(await announcementModel.count(), initialCount + 1);

      const fetched = await announcementModel.findById(created.id);
      assert.strictEqual(fetched.title, 'Spring Research Symposium 2027');
    });

    test('AnnouncementModel.update modifies properties and updates timestamp', async () => {
      const seedId = 'b2222222-2222-4222-a222-222222222222';
      const updated = await announcementModel.update(seedId, {
        title: 'Fall Career Fair 2026 (Updated Schedule)',
        priority: 'urgent',
      });

      assert.ok(updated);
      assert.strictEqual(updated.title, 'Fall Career Fair 2026 (Updated Schedule)');
      assert.strictEqual(updated.priority, 'urgent');
      assert.ok(updated.updatedAt);

      const fetched = await announcementModel.findById(seedId);
      assert.strictEqual(fetched.title, 'Fall Career Fair 2026 (Updated Schedule)');
    });

    test('AnnouncementModel.delete removes target record and decrements count', async () => {
      const seedId = 'c3333333-3333-4333-a333-333333333333';
      const initialCount = await announcementModel.count();
      const success = await announcementModel.delete(seedId);
      assert.strictEqual(success, true);
      assert.strictEqual(await announcementModel.count(), initialCount - 1);
      assert.strictEqual(await announcementModel.findById(seedId), null);

      const fail = await announcementModel.delete('non-existent');
      assert.strictEqual(fail, false);
    });

    test('AnnouncementModel enforces defensive cloning against external mutations', async () => {
      const items = await announcementModel.findAll();
      items[0].title = 'Tampered Directly In Memory';

      const verify = await announcementModel.findById(items[0].id);
      assert.notStrictEqual(verify.title, 'Tampered Directly In Memory');
    });

    test('AnnouncementModel static methods delegate properly to singleton instance', async () => {
      assert.strictEqual(typeof AnnouncementModel.findAll, 'function');
      const staticItems = await AnnouncementModel.findAll();
      assert.ok(Array.isArray(staticItems));
      assert.strictEqual(await AnnouncementModel.count(), await announcementModel.count());
    });
  });

  // ==========================================
  // Week 4 Homework: In-Memory Announcement CRUD Operations (/api/announcements)
  // ==========================================
  describe('Week 4 Homework: In-Memory Announcement CRUD Operations (/api/announcements)', () => {
    beforeEach(async () => {
      await resetAnnouncements();
    });

    test('GET /api/announcements returns initial seed announcements', async () => {
      const res = await request('/api/announcements');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /json/);

      const items = res.json();
      assert.ok(Array.isArray(items));
      assert.ok(items.length >= 3);
    });

    test('POST /api/announcements creates a new announcement and returns 201 with generated UUID', async () => {
      const payload = {
        title: 'Alumni Tech Talk: AI in Production',
        content: 'Engineering deep-dive on modern agentic workflows hosted by senior alumni.',
        category: 'academic',
        author: 'Computer Science Department',
        priority: 'urgent',
      };

      const res = await apiRequest('POST', '/api/announcements', payload, adminAuth);
      assert.strictEqual(res.statusCode, 201);
      assert.match(res.headers['content-type'], /json/);

      const created = res.json();
      assert.ok(created.id);
      assert.match(created.id, /^[0-9a-fA-F-]{36}$/);
      assert.strictEqual(created.title, payload.title);
      assert.strictEqual(created.category, payload.category);
      assert.strictEqual(created.priority, payload.priority);
      assert.ok(created.createdAt);

      // Verify presence in list
      const listRes = await request('/api/announcements');
      const allItems = listRes.json();
      assert.ok(allItems.some((a) => a.id === created.id));
    });

    test('POST /api/announcements returns 400 for invalid/missing fields', async () => {
      // Missing title
      let res = await apiRequest('POST', '/api/announcements', {
        content: 'Valid content long enough',
        category: 'career',
        author: 'Admin',
      }, adminAuth);
      assert.strictEqual(res.statusCode, 400);

      // Invalid category
      res = await apiRequest('POST', '/api/announcements', {
        title: 'Valid Title',
        content: 'Valid content long enough',
        category: 'invalid-category',
        author: 'Admin',
      }, adminAuth);
      assert.strictEqual(res.statusCode, 400);

      // Invalid priority
      res = await apiRequest('POST', '/api/announcements', {
        title: 'Valid Title',
        content: 'Valid content long enough',
        category: 'social',
        author: 'Admin',
        priority: 'super-urgent',
      }, adminAuth);
      assert.strictEqual(res.statusCode, 400);
    });

    test('GET /api/announcements/:id returns 200 with matching item', async () => {
      const seedId = 'a1111111-1111-4111-a111-111111111111';
      const res = await request(`/api/announcements/${seedId}`);
      assert.strictEqual(res.statusCode, 200);

      const item = res.json();
      assert.strictEqual(item.id, seedId);
      assert.strictEqual(item.title, 'Annual Alumni Homecoming 2026');
    });

    test('GET /api/announcements/:id returns 404 for unknown ID', async () => {
      const res = await request('/api/announcements/99999999-9999-9999-9999-999999999999');
      assert.strictEqual(res.statusCode, 404);
      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'NotFoundError');
    });

    test('PUT /api/announcements/:id updates full announcement and returns 200', async () => {
      const seedId = 'b2222222-2222-4222-a222-222222222222';
      const payload = {
        title: 'Updated Tech Career Fair Schedule',
        content: 'Now featuring over 100 enterprise tech exhibitors with on-site interviews.',
        category: 'career',
        author: 'Career Center',
        priority: 'urgent',
      };

      const res = await apiRequest('PUT', `/api/announcements/${seedId}`, payload, adminAuth);
      assert.strictEqual(res.statusCode, 200);

      const updated = res.json();
      assert.strictEqual(updated.id, seedId);
      assert.strictEqual(updated.title, payload.title);
      assert.strictEqual(updated.priority, 'urgent');

      // Verify persistence
      const getRes = await request(`/api/announcements/${seedId}`);
      assert.strictEqual(getRes.json().title, payload.title);
    });

    test('PUT /api/announcements/:id returns 404 for non-existent ID', async () => {
      const res = await apiRequest('PUT', '/api/announcements/99999999-9999-9999-9999-999999999999', {
        title: 'Ghost Announcement',
        content: 'Ghost details long enough',
        category: 'social',
        author: 'Ghost Author',
      }, adminAuth);
      assert.strictEqual(res.statusCode, 404);
    });

    test('PATCH /api/announcements/:id partially updates announcement and returns 200', async () => {
      const seedId = 'c3333333-3333-4333-a333-333333333333';
      const res = await apiRequest('PATCH', `/api/announcements/${seedId}`, {
        priority: 'urgent',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 200);
      const item = res.json();
      assert.strictEqual(item.id, seedId);
      assert.strictEqual(item.priority, 'urgent');

      // Verify persistence
      const getRes = await request(`/api/announcements/${seedId}`);
      assert.strictEqual(getRes.json().priority, 'urgent');
    });

    test('PATCH /api/announcements/:id returns 404 for non-existent ID', async () => {
      const res = await apiRequest('PATCH', '/api/announcements/99999999-9999-9999-9999-999999999999', {
        priority: 'urgent',
      }, adminAuth);
      assert.strictEqual(res.statusCode, 404);
    });

    test('DELETE /api/announcements/:id removes announcement and returns 200', async () => {
      const seedId = 'c3333333-3333-4333-a333-333333333333';
      const res = await apiRequest('DELETE', `/api/announcements/${seedId}`, null, adminAuth);
      assert.strictEqual(res.statusCode, 200);

      const data = res.json();
      assert.strictEqual(data.status, 'success');
      assert.strictEqual(data.id, seedId);

      // Verify subsequent GET returns 404
      const getRes = await request(`/api/announcements/${seedId}`);
      assert.strictEqual(getRes.statusCode, 404);
    });

    test('DELETE /api/announcements/:id returns 404 when deleting non-existent ID', async () => {
      const res = await apiRequest('DELETE', '/api/announcements/99999999-9999-9999-9999-999999999999', null, adminAuth);
      assert.strictEqual(res.statusCode, 404);
    });
  });

  // ==========================================
  // Week 4 Homework: Announcement View Layer (/announcements)
  // ==========================================
  describe('Week 4 Homework: Announcement View Layer (/announcements)', () => {
    beforeEach(async () => {
      await resetAnnouncements();
    });

    test('GET /announcements returns 200 with semantic HTML page and pre-hydrated bulletins', async () => {
      const res = await request('/announcements');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /html/);
      assert.match(res.body, /<title>Alumni Tracking System \| Announcements<\/title>/);
      assert.match(res.body, /Announcements &amp; Bulletins/);
      assert.match(res.body, /Annual Alumni Homecoming 2026/);
      assert.match(res.body, /<header>/);
      assert.match(res.body, /<main>/);
      assert.match(res.body, /<footer>/);
    });

    test('POST /announcements with urlencoded form submission creates announcement and redirects (302)', async () => {
      const formPayload = 'title=Campus+Hackathon+2026&content=Annual+48-hour+innovation+hackathon+with+cash+prizes.&category=academic&author=Hackathon+Club&priority=urgent';
      const res = await apiRequest('POST', '/announcements', formPayload, {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/announcements\?status=created/);

      // Verify announcement is persisted
      const listRes = await request('/api/announcements');
      const items = listRes.json();
      assert.ok(items.some((a) => a.title === 'Campus Hackathon 2026'));
    });

    test('POST /announcements with invalid form data redirects with error parameter (302)', async () => {
      const formPayload = 'title=Hi&content=Short&category=invalid&author=A';
      const res = await apiRequest('POST', '/announcements', formPayload, {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/announcements\?error=/);
    });

    test('GET /announcements/:id with HTML accept header redirects to view query (302)', async () => {
      const seedId = 'a1111111-1111-4111-a111-111111111111';
      const res = await request(`/announcements/${seedId}`, { Accept: 'text/html' });
      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, new RegExp(`/announcements\\?view=${seedId}`));
    });

    test('GET /announcements/:id with non-existent ID returns 404', async () => {
      const res = await request('/announcements/99999999-9999-9999-9999-999999999999');
      assert.strictEqual(res.statusCode, 404);
    });

    test('POST /announcements/:id/delete with form action deletes announcement and redirects (302)', async () => {
      const seedId = 'b2222222-2222-4222-a222-222222222222';
      const res = await apiRequest('POST', `/announcements/${seedId}/delete`, '', {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/announcements\?status=deleted/);

      // Verify announcement is deleted
      const checkRes = await request(`/api/announcements/${seedId}`);
      assert.strictEqual(checkRes.statusCode, 404);
    });
  });

  /* =========================================================================
   * WEEK 6: Job Postings & Nested Routing (/api/jobs, /api/users/:id/jobs)
   * ========================================================================= */
  describe('Week 6: Job Postings API & Nested Routing', () => {
    const seedUserId = '11111111-1111-4111-a111-111111111111'; // Ada Lovelace
    let createdJobId;

    before(async () => {
      await jobPostingFactory.seed();
    });

    test('POST /api/users/:id/jobs creates job posting strictly using param ID', async () => {
      const spoofedUserId = '22222222-2222-4222-a222-222222222222';
      const res = await apiRequest('POST', `/api/users/${seedUserId}/jobs`, {
        userId: spoofedUserId, // Should be ignored in favor of path param
        title: 'Staff Software Architect',
        company: 'Ada Research Labs',
        location: 'London, UK / Remote',
        description: 'Lead research in advanced computing paradigms.',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 201);
      const data = res.json();
      assert.strictEqual(data.title, 'Staff Software Architect');
      assert.strictEqual(data.company, 'Ada Research Labs');
      assert.strictEqual(data.userId, seedUserId); // Strict extraction from URL param
      assert.ok(data.id);
      createdJobId = data.id;
    });

    test('POST /api/users/:id/jobs returns 404 for non-existent user ID (when admin)', async () => {
      const nonExistentId = '99999999-9999-9999-9999-999999999999';
      const res = await apiRequest('POST', `/api/users/${nonExistentId}/jobs`, {
        title: 'Ghost Engineer',
        company: 'Phantom Corp',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 404);
    });

    test('POST /api/users/:id/jobs returns 400 for missing title or company', async () => {
      const res = await apiRequest('POST', `/api/users/${seedUserId}/jobs`, {
        title: '',
        company: 'Missing Title Inc.',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 400);
    });

    test('GET /api/users/:id/jobs returns list of jobs authored by user', async () => {
      const res = await request(`/api/users/${seedUserId}/jobs`, adminAuth);
      assert.strictEqual(res.statusCode, 200);
      const jobs = res.json();
      assert.ok(Array.isArray(jobs));
      assert.ok(jobs.some((j) => j.id === createdJobId && j.userId === seedUserId));
    });

    test('GET /api/jobs returns all job postings (public)', async () => {
      const res = await request('/api/jobs');
      assert.strictEqual(res.statusCode, 200);
      const jobs = res.json();
      assert.ok(Array.isArray(jobs));
      assert.ok(jobs.some((j) => j.id === createdJobId));
    });

    test('GET /api/jobs/:id returns single job posting details (public)', async () => {
      const res = await request(`/api/jobs/${createdJobId}`);
      assert.strictEqual(res.statusCode, 200);
      const job = res.json();
      assert.strictEqual(job.id, createdJobId);
      assert.strictEqual(job.title, 'Staff Software Architect');
    });

    test('PUT /api/jobs/:id updates job posting details', async () => {
      const res = await apiRequest('PUT', `/api/jobs/${createdJobId}`, {
        title: 'Principal Software Architect',
        company: 'Ada Research Labs',
        location: 'Oxford, UK',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 200);
      const job = res.json();
      assert.strictEqual(job.title, 'Principal Software Architect');
      assert.strictEqual(job.location, 'Oxford, UK');
    });

    test('GET /api/jobs/:id returns 404 for unknown ID', async () => {
      const res = await request('/api/jobs/99999999-9999-9999-9999-999999999999');
      assert.strictEqual(res.statusCode, 404);
    });
  });

  /* =========================================================================
   * WEEK 6: Applications, Direct/Nested Routing & 409 Conflict
   * ========================================================================= */
  describe('Week 6: Applications API, Nested Routing & 409 Conflict', () => {
    const authorUserId = '22222222-2222-4222-a222-222222222222'; // Alan Turing
    const candidateUserId = '44444444-4444-4444-a444-444444444444'; // Margaret Hamilton
    let jobId;
    let applicationId;

    before(async () => {
      // Create a test job posting for applications testing as Alan Turing (authorUserId)
      const jobRes = await apiRequest('POST', `/api/users/${authorUserId}/jobs`, {
        title: 'Apollo Systems Lead Engineer',
        company: 'NASA / MIT Instrumentation Lab',
        location: 'Cambridge, MA',
        description: 'Flight computer software development.',
      }, turingAuth);
      assert.strictEqual(jobRes.statusCode, 201);
      jobId = jobRes.json().id;
    });

    test('POST /api/jobs/:id/applications creates an application deriving applicant strictly from req.user.id', async () => {
      const res = await apiRequest('POST', `/api/jobs/${jobId}/applications`, {
        userId: authorUserId, // Spoofed body userId must be ignored in favor of authenticated candidate
        status: 'applied',
      }, studentAuth);

      assert.strictEqual(res.statusCode, 201);
      const app = res.json();
      assert.strictEqual(app.userId, candidateUserId);
      assert.strictEqual(app.jobPostingId, jobId);
      assert.strictEqual(app.status, 'applied');
      assert.ok(app.id);
      applicationId = app.id;
    });

    test('POST /api/jobs/:id/applications returns 409 Conflict on duplicate application', async () => {
      const res = await apiRequest('POST', `/api/jobs/${jobId}/applications`, {
        status: 'applied',
      }, studentAuth);

      assert.strictEqual(res.statusCode, 409);
      const errorData = res.json();
      assert.strictEqual(errorData.error, 'Conflict');
      assert.strictEqual(errorData.message, 'User has already applied for this job posting');
    });

    test('POST /api/jobs/:id/applications returns 404 when authenticated token user does not exist in DB', async () => {
      const ghostToken = signJwt({
        sub: '99999999-9999-4999-a999-999999999999',
        email: 'ghost@alumni.edu',
        name: 'Ghost Candidate',
        role: 'student',
      });
      const res = await apiRequest('POST', `/api/jobs/${jobId}/applications`, {}, {
        Authorization: `Bearer ${ghostToken}`,
      });

      assert.strictEqual(res.statusCode, 404);
    });

    test('POST /api/jobs/:id/applications returns 404 for non-existent job posting', async () => {
      const nonExistentJobId = '99999999-9999-9999-9999-999999999999';
      const res = await apiRequest('POST', `/api/jobs/${nonExistentJobId}/applications`, {}, studentAuth);

      assert.strictEqual(res.statusCode, 404);
    });

    test('GET /api/jobs/:id/applications lists all applications submitted for that job (job owner or admin)', async () => {
      const res = await request(`/api/jobs/${jobId}/applications`, turingAuth);
      assert.strictEqual(res.statusCode, 200);
      const apps = res.json();
      assert.ok(Array.isArray(apps));
      assert.ok(apps.some((a) => a.id === applicationId && a.userId === candidateUserId));
    });

    test('GET /api/users/:id/applications lists all applications submitted by candidate (self or admin)', async () => {
      const res = await request(`/api/users/${candidateUserId}/applications`, studentAuth);
      assert.strictEqual(res.statusCode, 200);
      const apps = res.json();
      assert.ok(Array.isArray(apps));
      assert.ok(apps.some((a) => a.id === applicationId && a.jobPostingId === jobId));
    });

    test('GET /api/applications returns all applications in the system (admin)', async () => {
      const res = await request('/api/applications', adminAuth);
      assert.strictEqual(res.statusCode, 200);
      const apps = res.json();
      assert.ok(Array.isArray(apps));
      assert.ok(apps.some((a) => a.id === applicationId));
    });

    test('DELETE /api/jobs/:id cascades and deletes all associated applications', async () => {
      // Delete the job posting as job author
      const delJobRes = await apiRequest('DELETE', `/api/jobs/${jobId}`, null, turingAuth);
      assert.strictEqual(delJobRes.statusCode, 200);

      // Verify job is gone
      const checkJobRes = await request(`/api/jobs/${jobId}`);
      assert.strictEqual(checkJobRes.statusCode, 404);

      // Verify cascaded deletion of application
      const checkAppRes = await request(`/api/applications/${applicationId}`, adminAuth);
      assert.strictEqual(checkAppRes.statusCode, 404);
    });

    test('Seeded job postings from jobPostingFactory are linked to existing users', async () => {
      const res = await request('/api/jobs');
      assert.strictEqual(res.statusCode, 200);
      const jobs = res.json();
      assert.ok(Array.isArray(jobs));
      // At least the 4 seed jobs from factory
      assert.ok(jobs.length >= 4);

      const turingJobsRes = await request(`/api/users/${authorUserId}/jobs`, turingAuth);
      assert.strictEqual(turingJobsRes.statusCode, 200);
      const turingJobs = turingJobsRes.json();
      assert.ok(Array.isArray(turingJobs));
      assert.ok(turingJobs.some((j) => j.company === 'Turing Quantum Systems'));
    });

    test('DELETE /api/users/:id cascades and deletes user job postings and applications', async () => {
      // 1. Create a transient user
      const tempUserRes = await apiRequest('POST', '/api/users', {
        name: 'Cascade Test User',
        email: 'cascade.test@alumni.edu',
        role: 'alumni',
      });
      assert.strictEqual(tempUserRes.statusCode, 201);
      const tempUserId = tempUserRes.json().id;
      const tempUserToken = signJwt({
        sub: tempUserId,
        email: 'cascade.test@alumni.edu',
        name: 'Cascade Test User',
        role: 'alumni',
      });

      // 2. Post a job under this user
      const tempJobRes = await apiRequest('POST', `/api/users/${tempUserId}/jobs`, {
        title: 'Cascade Systems Engineer',
        company: 'Cascade Corp',
      }, { Authorization: `Bearer ${tempUserToken}` });
      assert.strictEqual(tempJobRes.statusCode, 201);
      const tempJobId = tempJobRes.json().id;

      // 3. Create an application for this job by candidateUserId
      const tempAppRes = await apiRequest('POST', `/api/jobs/${tempJobId}/applications`, {}, studentAuth);
      assert.strictEqual(tempAppRes.statusCode, 201);
      const tempAppId = tempAppRes.json().id;

      // 4. Delete the author user (admin only)
      const delUserRes = await apiRequest('DELETE', `/api/users/${tempUserId}`, null, adminAuth);
      assert.strictEqual(delUserRes.statusCode, 200);

      // 5. Verify user is gone
      const checkUser = await request(`/api/users/${tempUserId}`, adminAuth);
      assert.strictEqual(checkUser.statusCode, 404);

      // 6. Verify job posting was cascade deleted
      const checkJob = await request(`/api/jobs/${tempJobId}`);
      assert.strictEqual(checkJob.statusCode, 404);

      // 7. Verify application was cascade deleted
      const checkApp = await request(`/api/applications/${tempAppId}`, adminAuth);
      assert.strictEqual(checkApp.statusCode, 404);
    });
  });

  /* =========================================================================
   * WEEK 6 HOMEWORK: Job Postings View Layer (/jobs)
   * ========================================================================= */
  describe('Week 6 Homework: Job Postings View Layer (/jobs)', () => {
    const seedUserId = '11111111-1111-4111-a111-111111111111';

    test('GET /jobs returns 200 with semantic HTML page and pre-hydrated jobs', async () => {
      const res = await request('/jobs');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /text\/html/);
      assert.match(res.body, /Career Opportunities &amp; Job Postings|Career Opportunities/);
      assert.match(res.body, /id="initial-jobs-data"/);
      assert.match(res.body, /id="initial-users-data"/);
    });

    test('POST /jobs with urlencoded form submission creates job and redirects (302)', async () => {
      const formPayload = new URLSearchParams({
        userId: seedUserId,
        title: 'Form Submission Engineer',
        company: 'Form Dynamics Inc.',
        location: 'Berlin, DE',
        description: 'Created through semantic HTML form submission.',
      }).toString();

      const res = await apiRequest('POST', '/jobs', formPayload, {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/jobs\?status=created/);
    });

    test('POST /jobs with invalid form data redirects with error parameter (302)', async () => {
      const formPayload = new URLSearchParams({
        userId: seedUserId,
        title: '', // Missing title
        company: 'Form Dynamics Inc.',
      }).toString();

      const res = await apiRequest('POST', '/jobs', formPayload, {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/jobs\?error=/);
    });

    test('GET /jobs/:id with HTML accept header redirects to view query (302)', async () => {
      const jobsListRes = await request('/api/jobs');
      const jobs = jobsListRes.json();
      assert.ok(jobs.length > 0);
      const targetJobId = jobs[0].id;

      const res = await request(`/jobs/${targetJobId}`, {
        Accept: 'text/html',
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, new RegExp(`/jobs\\?view=${targetJobId}`));
    });

    test('GET /jobs/:id with non-existent ID returns 404', async () => {
      const res = await request('/jobs/99999999-9999-9999-9999-999999999999');
      assert.strictEqual(res.statusCode, 404);
    });

    test('POST /jobs/:id/delete with form action deletes job and redirects (302)', async () => {
      // Create a transient job to delete
      const createRes = await apiRequest('POST', `/api/users/${seedUserId}/jobs`, {
        title: 'Delete Me Job',
        company: 'Ephemeral Co',
      }, adminAuth);
      assert.strictEqual(createRes.statusCode, 201);
      const toDeleteId = createRes.json().id;

      const res = await apiRequest('POST', `/jobs/${toDeleteId}/delete`, '', {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/jobs\?status=deleted/);

      // Verify deletion
      const checkRes = await request(`/api/jobs/${toDeleteId}`);
      assert.strictEqual(checkRes.statusCode, 404);
    });
  });

  /* =========================================================================
   * WEEK 6 HOMEWORK: Applications View Layer (/applications)
   * ========================================================================= */
  describe('Week 6 Homework: Applications View Layer (/applications)', () => {
    const candidateUserId = '33333333-3333-4333-a333-333333333333'; // Grace Hopper
    let targetJobId;

    before(async () => {
      const jobsRes = await request('/api/jobs');
      const jobs = jobsRes.json();
      assert.ok(jobs.length > 0);
      targetJobId = jobs[0].id;
    });

    test('GET /applications returns 200 with semantic HTML page and pre-hydrated applications', async () => {
      const res = await request('/applications', hopperCookie);
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /text\/html/);
      assert.match(res.body, /Candidate Applications &amp; Tracking|Candidate Applications/);
      assert.match(res.body, /id="initial-applications-data"/);
    });

    test('POST /applications with form submission creates application and redirects (302)', async () => {
      // Use candidate Grace Hopper (authenticated via hopperCookie) on a job
      const formPayload = new URLSearchParams({
        userId: '11111111-1111-4111-a111-111111111111', // ignored in favor of req.user.id
        jobId: targetJobId,
        status: 'applied',
      }).toString();

      const res = await apiRequest('POST', '/applications', formPayload, {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...hopperCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/applications\?status=created/);
    });

    test('POST /applications with duplicate submission redirects with Conflict error (302)', async () => {
      // Attempt duplicate application for same candidate & job
      const formPayload = new URLSearchParams({
        jobId: targetJobId,
      }).toString();

      const res = await apiRequest('POST', '/applications', formPayload, {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...hopperCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/applications\?error=/);
      assert.match(decodeURIComponent(res.headers.location), /already applied/i);
    });

    test('GET /applications/:id with HTML accept header redirects to view query (302)', async () => {
      const appsListRes = await request('/api/applications', adminAuth);
      const apps = appsListRes.json();
      assert.ok(apps.length > 0);
      const targetAppId = apps[0].id;

      const res = await request(`/applications/${targetAppId}`, {
        Accept: 'text/html',
        ...adminCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, new RegExp(`/applications\\?view=${targetAppId}`));
    });

    test('GET /applications/:id with non-existent ID returns 404', async () => {
      const res = await request('/applications/99999999-9999-9999-9999-999999999999', adminCookie);
      assert.strictEqual(res.statusCode, 404);
    });

    test('POST /applications/:id/delete with form action deletes application and redirects (302)', async () => {
      // Find an existing application to delete
      const appsListRes = await request('/api/applications', adminAuth);
      const apps = appsListRes.json();
      const appToDelete = apps.find(a => a.userId === candidateUserId && a.jobPostingId === targetJobId);
      assert.ok(appToDelete);

      const res = await apiRequest('POST', `/applications/${appToDelete.id}/delete`, '', {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...hopperCookie,
      });

      assert.strictEqual(res.statusCode, 302);
      assert.match(res.headers.location, /\/applications\?status=deleted/);

      // Verify deletion
      const checkRes = await request(`/api/applications/${appToDelete.id}`, adminAuth);
      assert.strictEqual(checkRes.statusCode, 404);
    });
  });

  /* =========================================================================
   * TASKS 1 & 2: Input Validation & Job Posting Rules
   * ========================================================================= */
  describe('Tasks 1 & 2: Input Validation & Job Posting Rules', () => {
    const validUserId = '11111111-1111-4111-a111-111111111111'; // Ada Lovelace
    let createdJobId;

    test('POST /api/jobs returns 400 Bad Request when "title" is missing', async () => {
      const res = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        company: 'Stripe',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
      assert.ok(Array.isArray(data.details));
      assert.ok(data.details.some((d) => d.includes('title')));
    });

    test('POST /api/jobs returns 400 Bad Request when "title" is an empty string or whitespace', async () => {
      const res = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: '   ',
        company: 'Stripe',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
      assert.ok(data.details.some((d) => d.includes('empty')));
    });

    test('POST /api/jobs returns 400 Bad Request when "title" is not a string (type mismatch)', async () => {
      const res = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: 12345,
        company: 'Stripe',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
      assert.ok(data.details.some((d) => d.includes('must be a string')));
    });

    test('POST /api/jobs returns 400 Bad Request when "title" exceeds 120 characters', async () => {
      const longTitle = 'A'.repeat(121);
      const res = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: longTitle,
        company: 'Stripe',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
      assert.ok(data.details.some((d) => d.includes('120 characters')));
    });

    test('POST /api/jobs succeeds when "title" is exactly 120 characters', async () => {
      const title120 = 'Engineering Lead - '.padEnd(120, 'X');
      const res = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: title120,
        company: 'Stripe Global',
        city: 'San Francisco',
        description: 'Lead engineering operations.',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 201);
      const data = res.json();
      assert.strictEqual(data.title.length, 120);
      assert.strictEqual(data.company, 'Stripe Global');
      assert.strictEqual(data.city, 'San Francisco');
      createdJobId = data.id;
    });

    test('POST /api/jobs returns 400 Bad Request when "company" is missing', async () => {
      const res = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: 'Backend Engineer',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
      assert.ok(data.details.some((d) => d.includes('company')));
    });

    test('POST /api/jobs returns 400 Bad Request when "company" is an empty string or whitespace', async () => {
      const res = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: 'Backend Engineer',
        company: '   ',
      }, adminAuth);

      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
      assert.ok(data.details.some((d) => d.includes('empty')));
    });

    test('POST /api/jobs returns 400 Bad Request when "company" is not a string', async () => {
      const res = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: 'Backend Engineer',
        company: true,
      }, adminAuth);

      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
      assert.ok(data.details.some((d) => d.includes('company') && d.includes('must be a string')));
    });

    test('POST /api/jobs handles optional "city" correctly (valid string vs invalid type)', async () => {
      // Non-string city should fail with 400
      const invalidRes = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: 'Cloud Architect',
        company: 'Google Cloud',
        city: 99999,
      }, adminAuth);
      assert.strictEqual(invalidRes.statusCode, 400);
      const invalidData = invalidRes.json();
      assert.ok(invalidData.details.some((d) => d.includes('city') && d.includes('must be a string')));

      // Valid string city should succeed
      const validRes = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: 'Cloud Architect',
        company: 'Google Cloud',
        city: 'Zurich, Switzerland',
      }, adminAuth);
      assert.strictEqual(validRes.statusCode, 201);
      assert.strictEqual(validRes.json().city, 'Zurich, Switzerland');
    });

    test('POST /api/jobs handles optional "description" correctly (valid string vs invalid type)', async () => {
      // Non-string description should fail with 400
      const invalidRes = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: 'Staff Engineer',
        company: 'Meta',
        description: { invalid: 'object' },
      }, adminAuth);
      assert.strictEqual(invalidRes.statusCode, 400);
      const invalidData = invalidRes.json();
      assert.ok(invalidData.details.some((d) => d.includes('description') && d.includes('must be a string')));

      // Valid string description should succeed
      const validRes = await apiRequest('POST', '/api/jobs', {
        userId: validUserId,
        title: 'Staff Engineer',
        company: 'Meta',
        description: 'Distributed cache systems and compilers.',
      }, adminAuth);
      assert.strictEqual(validRes.statusCode, 201);
      assert.strictEqual(validRes.json().description, 'Distributed cache systems and compilers.');
    });

    test('POST /api/jobs gracefully handles empty JSON body ({}) with 400 instead of 500 when authenticated', async () => {
      const res = await apiRequest('POST', '/api/jobs', {}, adminAuth);
      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
      assert.ok(Array.isArray(data.details));
      assert.ok(data.details.length >= 2);
    });

    test('POST /api/jobs gracefully handles malformed JSON body without crashing', async () => {
      const malformedPayload = '{"title": "Broken JSON';
      const res = await apiRequest('POST', '/api/jobs', malformedPayload, {
        'Content-Type': 'application/json',
      });

      assert.strictEqual(res.statusCode, 400);
      const data = res.json();
      assert.strictEqual(data.error, 'Validation failed');
    });

    test('PUT /api/jobs/:id enforces identical validation rules for updates', async () => {
      assert.ok(createdJobId, 'Precondition: createdJobId must exist');

      // 1. Missing title on update
      const resMissingTitle = await apiRequest('PUT', `/api/jobs/${createdJobId}`, {
        company: 'Updated Corp',
      }, adminAuth);
      assert.strictEqual(resMissingTitle.statusCode, 400);
      assert.strictEqual(resMissingTitle.json().error, 'Validation failed');

      // 2. Title exceeds 120 characters on update
      const resOver120 = await apiRequest('PUT', `/api/jobs/${createdJobId}`, {
        title: 'Z'.repeat(125),
        company: 'Updated Corp',
      }, adminAuth);
      assert.strictEqual(resOver120.statusCode, 400);

      // 3. Invalid city type on update
      const resInvalidCity = await apiRequest('PUT', `/api/jobs/${createdJobId}`, {
        title: 'Updated Title',
        company: 'Updated Corp',
        city: false,
      }, adminAuth);
      assert.strictEqual(resInvalidCity.statusCode, 400);

      // 4. Valid update succeeds
      const resValidUpdate = await apiRequest('PUT', `/api/jobs/${createdJobId}`, {
        title: 'Principal Lead Engineer',
        company: 'Updated Corp',
        city: 'New York, NY',
        description: 'New role scope.',
      }, adminAuth);
      assert.strictEqual(resValidUpdate.statusCode, 200);
      const updated = resValidUpdate.json();
      assert.strictEqual(updated.title, 'Principal Lead Engineer');
      assert.strictEqual(updated.city, 'New York, NY');
    });
  });

  /* =========================================================================
   * TASK 3: Custom Logger Middleware
   * ========================================================================= */
  describe('Task 3: Custom Logger Middleware', () => {
    const { getLocalTimeString, requestLogger } = require('../src/middlewares/requestLogger.middleware');

    test('getLocalTimeString returns HH:MM:SS format in 24-hour time', () => {
      const testDate = new Date(2026, 10, 11, 9, 5, 7);
      const formatted = getLocalTimeString(testDate);
      assert.match(formatted, /^\d{2}:\d{2}:\d{2}$/);
      assert.strictEqual(formatted, '09:05:07');
    });

    test('requestLogger measures execution duration from intake to finish and logs structure', (t, done) => {
      const originalLog = console.log;
      let capturedLog = null;

      console.log = (msg) => {
        capturedLog = msg;
      };

      const mockReq = {
        method: 'POST',
        originalUrl: '/jobs',
      };

      const finishCallbacks = [];
      const mockRes = {
        statusCode: 201,
        on: (event, cb) => {
          if (event === 'finish') finishCallbacks.push(cb);
        },
      };

      requestLogger(mockReq, mockRes, () => {
        // Trigger finish callback
        finishCallbacks.forEach((cb) => cb());

        console.log = originalLog;

        assert.ok(capturedLog, 'Logger should have emitted a log line');
        // Validate exact structure: <time> <method> <route> <restype> <duration>
        // Example: 10:20:32 POST /jobs 201 18ms
        const match = capturedLog.match(/^(\d{2}:\d{2}:\d{2})\s+([A-Z]+)\s+(\S+)\s+(\d{3})\s+(\d+ms)$/);
        assert.ok(match, `Log line did not match expected structure: "${capturedLog}"`);
        assert.strictEqual(match[2], 'POST');
        assert.strictEqual(match[3], '/jobs');
        assert.strictEqual(match[4], '201');
        assert.match(match[5], /^\d+ms$/);
        done();
      });
    });

    test('Custom logger captures real HTTP requests across top of pipeline', async () => {
      const originalLog = console.log;
      const logs = [];

      console.log = (msg) => {
        logs.push(msg);
      };

      try {
        await request('/health');
        await request('/css/style.css');
        await apiRequest('GET', '/api/health');
      } finally {
        console.log = originalLog;
      }

      // Verify that all 3 requests were captured by the top-mounted middleware
      assert.ok(logs.some((l) => l.includes('GET /health 200')));
      assert.ok(logs.some((l) => l.includes('GET /css/style.css 200')));
      assert.ok(logs.some((l) => l.includes('GET /api/health 200')));

      // Check log formatting on every captured line
      for (const logLine of logs) {
        assert.match(logLine, /^\d{2}:\d{2}:\d{2}\s+[A-Z]+\s+\S+\s+\d{3}\s+\d+ms$/);
      }
    });
  });

  /* =========================================================================
   * TASK 4: 404 Guardian Middleware
   * ========================================================================= */
  describe('Task 4: 404 Guardian Middleware', () => {
    test('Unmapped /api/* route returns 404 with exact structured JSON and reason', async () => {
      const res = await apiRequest('GET', '/api/nonexistent-service');
      assert.strictEqual(res.statusCode, 404);
      assert.match(res.headers['content-type'], /application\/json/);
      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'Not Found');
      assert.strictEqual(
        data.reason,
        "The requested resource or endpoint 'GET /api/nonexistent-service' does not exist on this server."
      );
      assert.strictEqual(data.path, '/api/nonexistent-service');
      assert.strictEqual(data.method, 'GET');
    });

    test('POST to unmapped route returns 404 with method and path in reason', async () => {
      const res = await apiRequest('POST', '/api/v2/jobs/invalid', { test: true });
      assert.strictEqual(res.statusCode, 404);
      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'Not Found');
      assert.strictEqual(
        data.reason,
        "The requested resource or endpoint 'POST /api/v2/jobs/invalid' does not exist on this server."
      );
      assert.strictEqual(data.method, 'POST');
      assert.strictEqual(data.path, '/api/v2/jobs/invalid');
    });

    test('Browser HTML request returns 404 formatted HTML view with explicit reason', async () => {
      const res = await request('/missing-page', { Accept: 'text/html' });
      assert.strictEqual(res.statusCode, 404);
      assert.match(res.headers['content-type'], /text\/html/);
      assert.match(res.body, /<h1[^>]*>404<\/h1>/);
      assert.match(res.body, /Route Not Found/);
      assert.match(
        res.body,
        /The requested resource or endpoint 'GET \/missing-page' does not exist on this server\./
      );
    });

    test('Unit test notFoundGuardian middleware with mock JSON and HTML flows', () => {
      const notFoundGuardian = require('../src/middlewares/notFoundGuardian.middleware');

      let jsonPayload = null;
      let statusCode = null;
      const mockJsonRes = {
        status: (code) => {
          statusCode = code;
          return {
            json: (payload) => {
              jsonPayload = payload;
              return payload;
            },
          };
        },
      };

      notFoundGuardian(
        { method: 'DELETE', originalUrl: '/api/unknown', xhr: true },
        mockJsonRes,
        () => {}
      );

      assert.strictEqual(statusCode, 404);
      assert.strictEqual(jsonPayload.status, 'error');
      assert.strictEqual(jsonPayload.error, 'Not Found');
      assert.strictEqual(
        jsonPayload.reason,
        "The requested resource or endpoint 'DELETE /api/unknown' does not exist on this server."
      );
      assert.strictEqual(jsonPayload.method, 'DELETE');
      assert.strictEqual(jsonPayload.path, '/api/unknown');
    });
  });

  /* =========================================================================
   * TASK 5: 5xx Guardian Middleware (Global Error Handler)
   * ========================================================================= */
  describe('Task 5: 5xx Guardian Middleware (Global Error Handler)', () => {
    const errorGuardian = require('../src/middlewares/errorGuardian.middleware');

    test('errorGuardian middleware function has exactly 4 parameters (err, req, res, next)', () => {
      assert.strictEqual(typeof errorGuardian, 'function');
      assert.strictEqual(errorGuardian.length, 4, 'Express requires error middleware to declare exactly 4 arguments');
    });

    test('Unhandled error in API route triggers 5xx Guardian with standardized JSON payload', async () => {
      const res = await apiRequest('GET', '/api/error-test');
      assert.strictEqual(res.statusCode, 500);
      assert.match(res.headers['content-type'], /application\/json/);

      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'Internal Server Error');
      assert.strictEqual(data.message, 'A server-side error occurred while processing your request.');
      assert.strictEqual(data.reason, 'Simulated runtime server crash');
      assert.strictEqual(data.path, '/api/error-test');
      assert.strictEqual(data.method, 'GET');
      // Stack trace should be present in non-production
      assert.strictEqual(typeof data.stack, 'string');
    });

    test('Unhandled error with custom 5xx status code (e.g. 503) respects statusCode', async () => {
      const res = await apiRequest('GET', '/api/error-test?status=503&message=Database+cluster+unreachable');
      assert.strictEqual(res.statusCode, 503);
      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'Internal Server Error');
      assert.strictEqual(data.reason, 'Database cluster unreachable');
    });

    test('Browser HTML request encountering 5xx returns formatted HTML error page', async () => {
      const res = await request('/error-test?message=View+rendering+fault', { Accept: 'text/html' });
      assert.strictEqual(res.statusCode, 500);
      assert.match(res.headers['content-type'], /text\/html/);
      assert.match(res.body, /<h1[^>]*>Error 500<\/h1>/);
      assert.match(res.body, /Internal Server Error/);
      assert.match(res.body, /A server-side error occurred while processing your request\./);
      assert.match(res.body, /View rendering fault/);
    });

    test('errorGuardian logs timestamped error details to console.error', () => {
      const originalConsoleError = console.error;
      let loggedOutput = null;

      console.error = (...args) => {
        loggedOutput = args.join(' ');
      };

      try {
        const mockReq = { method: 'POST', originalUrl: '/api/test-crash' };
        const mockRes = {
          status: () => ({ json: () => {} }),
          setHeader: () => {},
        };
        const sampleErr = new Error('Fatal database disconnection');

        errorGuardian(sampleErr, mockReq, mockRes, () => {});

        assert.ok(loggedOutput, 'console.error should have been called');
        assert.match(loggedOutput, /5xx Server Error \[500\] on POST \/api\/test-crash/);
        assert.match(loggedOutput, /Fatal database disconnection/);
      } finally {
        console.error = originalConsoleError;
      }
    });

    test('errorGuardian hides err.message and stack trace in JSON and HTML when NODE_ENV is "production"', () => {
      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      let jsonResult = null;
      const mockReq = { method: 'GET', originalUrl: '/api/secure-fail' };
      const mockRes = {
        status: (code) => {
          assert.strictEqual(code, 500);
          return {
            json: (payload) => {
              jsonResult = payload;
              return payload;
            },
          };
        },
      };

      let htmlResult = null;
      const mockHtmlReq = {
        method: 'GET',
        originalUrl: '/secure-html-fail',
        headers: { accept: 'text/html' },
        accepts: (t) => t === 'html',
      };
      const mockHtmlRes = {
        setHeader: () => {},
        status: (code) => {
          assert.strictEqual(code, 500);
          return {
            send: (html) => {
              htmlResult = html;
              return html;
            },
          };
        },
      };

      const originalConsoleError = console.error;
      console.error = () => {};

      try {
        const errorWithStack = new Error('Secret database password <script>alert(1)</script>');
        errorGuardian(errorWithStack, mockReq, mockRes, () => {});

        assert.deepStrictEqual(jsonResult, {
          status: 'error',
          error: 'internal error',
        });
        assert.strictEqual(jsonResult.reason, undefined, 'err.message must be hidden in production JSON');
        assert.strictEqual(jsonResult.stack, undefined, 'Stack trace must be hidden in production JSON');

        errorGuardian(errorWithStack, mockHtmlReq, mockHtmlRes, () => {});
        assert.ok(htmlResult);
        assert.ok(!htmlResult.includes('Secret database password'), 'err.message must be hidden in production HTML');
        assert.ok(!htmlResult.includes('<script>alert(1)</script>'), 'XSS payload must never appear unescaped');
      } finally {
        process.env.NODE_ENV = prevEnv;
        console.error = originalConsoleError;
      }
    });

    test('Server remains operational after catching a 5xx error without crashing', async () => {
      // 1. Trigger a 500 error
      const crashRes = await apiRequest('GET', '/api/error-test');
      assert.strictEqual(crashRes.statusCode, 500);

      // 2. Immediately issue subsequent valid request to verify process is healthy and responsive
      const healthRes = await request('/health');
      assert.strictEqual(healthRes.statusCode, 200);
      assert.strictEqual(healthRes.json().status, 'ok');
    });
  });

  /* =========================================================================
   * TASK 6: File-Based Persistent Error Logging
   * ========================================================================= */
  describe('Task 6: File-Based Persistent Error Logging', () => {
    const fs = require('fs');
    const {
      appendErrorLog,
      formatErrorEntry,
      readErrorLog,
      clearErrorLog,
      getErrorLogPath,
      getLogsDir,
    } = require('../src/utils/fileLogger');

    beforeEach(async () => {
      await clearErrorLog();
    });

    test('logs directory is dynamically created at startup', () => {
      const logsDir = getLogsDir();
      assert.ok(fs.existsSync(logsDir), `Logs directory "${logsDir}" should exist`);
    });

    test('formatErrorEntry formats log entry with exact required structure', () => {
      const testErr = new Error('Database pool exhaustion');
      testErr.stack = 'Error: Database pool exhaustion\n    at query (/src/db.js:12:3)';

      const entry = formatErrorEntry({
        method: 'POST',
        route: '/api/jobs',
        statusCode: 500,
        err: testErr,
        timestamp: '2026-11-11T10:00:00.000Z',
      });

      // Structure: [<ISO-Timestamp / HH:MM:SS>] [<METHOD>] [<ROUTE>] [<STATUS_CODE>] Error: <message> | Stack: <stack trace>
      assert.match(
        entry,
        /^\[2026-11-11T10:00:00\.000Z\]\s+\[POST\]\s+\[\/api\/jobs\]\s+\[500\]\s+Error:\s+Database pool exhaustion\s+\|\s+Stack:\s+Error:\s+Database pool exhaustion -> at query/
      );
    });

    test('Simulated 500 error in API triggers append to logs/error.log', async () => {
      // 1. Trigger simulated 500 error via HTTP
      const uniqueMsg = `Simulated crash token ${Date.now()}`;
      const res = await apiRequest('GET', `/api/error-test?message=${encodeURIComponent(uniqueMsg)}`);
      assert.strictEqual(res.statusCode, 500);

      // Wait brief moment for non-blocking file write to complete
      await new Promise((resolve) => setTimeout(resolve, 50));

      // 2. Read log contents
      const logContent = await readErrorLog();
      assert.ok(logContent.length > 0, 'error.log should not be empty');
      assert.ok(logContent.includes('[GET]'), 'Log entry should include HTTP method');
      assert.ok(logContent.includes('[500]'), 'Log entry should include status code 500');
      assert.ok(logContent.includes('/api/error-test'), 'Log entry should include route path');
      assert.ok(logContent.includes(uniqueMsg), 'Log entry should include unique error message');
      assert.ok(logContent.includes('Stack:'), 'Log entry should include stack section');
    });

    test('404 guardian catch appends 404 entry to logs/error.log', async () => {
      const uniquePath = `/non-existent-guard-test-${Date.now()}`;
      const res = await apiRequest('GET', uniquePath);
      assert.strictEqual(res.statusCode, 404);

      await new Promise((resolve) => setTimeout(resolve, 50));

      const logContent = await readErrorLog();
      assert.ok(logContent.includes('[404]'), 'Log entry should include status code 404');
      assert.ok(logContent.includes(uniquePath), 'Log entry should include the unmapped route');
      assert.ok(logContent.includes('Error:'), 'Log entry should record error details');
    });

    test('appendErrorLog gracefully catches file system errors without crashing', async () => {
      const originalAppendFile = fs.promises.appendFile;
      const originalConsoleError = console.error;
      console.error = () => {};

      try {
        // Mock write failure (e.g. disk full or EACCES permission denied)
        fs.promises.appendFile = async () => {
          throw new Error('EACCES: permission denied, open logs/error.log');
        };

        const result = await appendErrorLog({
          method: 'GET',
          route: '/fail',
          statusCode: 500,
          err: new Error('Simulated failure during disk crash'),
        });

        // Must return null and NOT throw or crash
        assert.strictEqual(result, null);
      } finally {
        fs.promises.appendFile = originalAppendFile;
        console.error = originalConsoleError;
      }
    });
  });

  /* =========================================================================
   * TASK 7: Generic 404 Page & Invalid Request Redirection
   * ========================================================================= */
  describe('Task 7: Generic 404 Page & Invalid Request Redirection', () => {
    test('Browser/HTML requests to unknown route return 404 and rendered 404 HTML page', async () => {
      const res = await request('/unknown-web-page-test', {
        Accept: 'text/html',
      });

      assert.strictEqual(res.statusCode, 404);
      assert.match(res.headers['content-type'], /text\/html/);
      assert.match(res.body, /<title>Page Not Found \(404\) \| Alumni System<\/title>/);
      assert.match(res.body, /Page Not Found \(404\) &bull; Route Not Found/);
      assert.match(res.body, /Go Back to Home/);
      assert.match(res.body, /Browse Jobs/);
      assert.match(res.body, /meta http-equiv="refresh" content="5; url=\/jobs"/);
      assert.match(res.body, /countdown-seconds/);
      assert.match(res.body, /The requested resource or endpoint 'GET \/unknown-web-page-test' does not exist on this server\./);
    });

    test('Static 404 page is directly accessible via static middleware at /404.html', async () => {
      const res = await request('/404.html');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /text\/html/);
      assert.match(res.body, /Page Not Found \(404\)/);
      assert.match(res.body, /Browse Jobs/);
    });

    test('API requests to /api/unknown strictly preserve REST semantics and return 404 JSON', async () => {
      const res = await apiRequest('GET', '/api/unknown');
      assert.strictEqual(res.statusCode, 404);
      assert.match(res.headers['content-type'], /application\/json/);

      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'Not Found');
      assert.strictEqual(
        data.reason,
        "The requested resource or endpoint 'GET /api/unknown' does not exist on this server."
      );
      assert.strictEqual(data.path, '/api/unknown');
      assert.strictEqual(data.method, 'GET');
      // Ensure it is JSON and does NOT return HTML
      assert.ok(!res.body.includes('<!DOCTYPE html>'));
    });

    test('Requests with X-Requested-With / req.xhr or Accept: application/json receive JSON 404', async () => {
      const res = await request('/unmapped-client-path', {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      });

      assert.strictEqual(res.statusCode, 404);
      assert.match(res.headers['content-type'], /application\/json/);
      const data = res.json();
      assert.strictEqual(data.status, 'error');
      assert.strictEqual(data.error, 'Not Found');
      assert.strictEqual(data.path, '/unmapped-client-path');
    });
  });

  /* =========================================================================
   * Milestone 2 (Tasks 5 & 6): Transactional Auth Emails & External Insight Service
   * ========================================================================= */
  describe('Milestone 2: Transactional Auth Emails & Second External Provider', () => {
    const mailService = require('../src/services/mail.service');
    const authService = require('../src/services/auth.service');
    const externalInsightProvider = require('../src/providers/externalInsight.provider');
    const insightService = require('../src/services/insight.service');
    const { query } = require('../src/config/db');
    const resetTestEmail = 'reset.flow.test@alumni.edu';

    before(async () => {
      await query('DELETE FROM users WHERE LOWER(email) = $1', [resetTestEmail]);
    });

    after(async () => {
      await query('DELETE FROM users WHERE LOWER(email) = $1', [resetTestEmail]);
    });

    test('mail.service formats and mocks welcome and password reset emails', async () => {
      const welcomeRes = await mailService.sendWelcomeEmail({
        to: 'welcome.check@alumni.edu',
        name: 'Grace Hopper',
        role: 'alumni',
      });
      assert.strictEqual(welcomeRes.recipient, 'welcome.check@alumni.edu');
      assert.strictEqual(welcomeRes.mocked, true);
      assert.ok(welcomeRes.subject.includes('Welcome'));

      const resetMailRes = await mailService.sendPasswordResetEmail({
        to: 'reset.check@alumni.edu',
        name: 'Grace Hopper',
        resetUrl: 'http://localhost:3000/reset-password?token=sample-token',
        expiresInMinutes: 15,
      });
      assert.strictEqual(resetMailRes.recipient, 'reset.check@alumni.edu');
      assert.strictEqual(resetMailRes.mocked, true);
      assert.ok(resetMailRes.subject.includes('Password Reset'));
    });

    test('POST /api/auth/forgot-password validates email and returns 200 without leaking user existence', async () => {
      const invalidRes = await apiRequest('POST', '/api/auth/forgot-password', {
        email: 'not-an-email',
      });
      assert.strictEqual(invalidRes.statusCode, 400);

      const unknownRes = await apiRequest('POST', '/api/auth/forgot-password', {
        email: 'nonexistent.user@alumni.edu',
      });
      assert.strictEqual(unknownRes.statusCode, 200);
      assert.strictEqual(unknownRes.json().status, 'success');
    });

    test('Full password reset flow updates password_hash, enforces single-use token, and renders reset-password.html', async () => {
      // 1. Register a fresh user (triggers async welcome email safely offline)
      const regRes = await apiRequest('POST', '/api/auth/register', {
        name: 'Reset Flow Tester',
        email: resetTestEmail,
        password: 'OldPassword123',
        role: 'student',
      });
      assert.strictEqual(regRes.statusCode, 201);

      // 2. Request password reset via API
      const forgotRes = await apiRequest('POST', '/api/auth/forgot-password', {
        email: resetTestEmail,
      });
      assert.strictEqual(forgotRes.statusCode, 200);
      assert.strictEqual(forgotRes.json().status, 'success');

      // 3. Reject invalid/tampered reset token
      const badResetRes = await apiRequest('POST', '/api/auth/reset-password', {
        token: 'invalid.jwt.token',
        password: 'NewPassword456',
      });
      assert.strictEqual(badResetRes.statusCode, 400);

      // 4. Generate valid reset token for the user and reset password
      const userWithHash = await userModel.findByEmailWithPassword(resetTestEmail);
      const resetToken = authService.createPasswordResetToken(userWithHash);

      const resetRes = await apiRequest('POST', '/api/auth/reset-password', {
        token: resetToken,
        password: 'NewPassword456',
      });
      assert.strictEqual(resetRes.statusCode, 200);
      assert.strictEqual(resetRes.json().status, 'success');

      // 5. Verify old password fails and new password succeeds
      const oldLoginRes = await apiRequest('POST', '/api/auth/login', {
        email: resetTestEmail,
        password: 'OldPassword123',
      });
      assert.strictEqual(oldLoginRes.statusCode, 401);

      const newLoginRes = await apiRequest('POST', '/api/auth/login', {
        email: resetTestEmail,
        password: 'NewPassword456',
      });
      assert.strictEqual(newLoginRes.statusCode, 200);
      assert.ok(newLoginRes.json().token);

      // 6. Verify single-use: reusing the same reset token fails
      const reuseRes = await apiRequest('POST', '/api/auth/reset-password', {
        token: resetToken,
        password: 'AnotherPassword789',
      });
      assert.strictEqual(reuseRes.statusCode, 400);

      // 7. Verify /reset-password view and /login link
      const resetViewRes = await request('/reset-password', { Accept: 'text/html' });
      assert.strictEqual(resetViewRes.statusCode, 200);
      assert.ok(resetViewRes.body.includes('forgot-password-form'));
      assert.ok(resetViewRes.body.includes('reset-password-form'));

      const loginViewRes = await request('/login', { Accept: 'text/html' });
      assert.strictEqual(loginViewRes.statusCode, 200);
      assert.ok(loginViewRes.body.includes('/reset-password'));
    });

    test('Second External Service (externalInsight.provider -> insight.service -> GET /api/insights/career-tip)', async () => {
      const providerRes = await externalInsightProvider.fetchCareerTip();
      assert.strictEqual(providerRes.live, false);
      assert.ok(typeof providerRes.tip === 'string' && providerRes.tip.length > 0);

      const serviceRes = await insightService.getCareerTip({ role: 'alumni' });
      assert.strictEqual(serviceRes.category, 'Career & Resume Insight');
      assert.ok(serviceRes.guidance.includes('mentoring'));

      const apiRes = await apiRequest('GET', '/api/insights/career-tip?role=student');
      assert.strictEqual(apiRes.statusCode, 200);
      const body = apiRes.json();
      assert.strictEqual(body.status, 'success');
      assert.strictEqual(body.data.category, 'Career & Resume Insight');
      assert.strictEqual(body.data.live, false);
      assert.ok(typeof body.data.tip === 'string' && body.data.tip.length > 0);
    });
  });

  /* =========================================================================
   * Pre-Flight Audit Security & RBAC Regression Suite
   * ========================================================================= */
  describe('Security Audit Regression Suite (Auth Order, RBAC, XSS, Logout)', () => {
    const adminId = '11111111-1111-4111-a111-111111111111';
    const turingId = '22222222-2222-4222-a222-222222222222';
    const hopperId = '33333333-3333-4333-a333-333333333333';
    const studentId = '44444444-4444-4444-a444-444444444444';

    before(async () => {
      await resetUsers();
      await resetAnnouncements();
      await jobPostingFactory.seed();
    });

    test('POST /api/users/1/jobs and POST /api/jobs with {} and NO token return 401 (NOT 400)', async () => {
      const nestedRes = await apiRequest('POST', '/api/users/1/jobs', {});
      assert.strictEqual(nestedRes.statusCode, 401);

      const directRes = await apiRequest('POST', '/api/jobs', {});
      assert.strictEqual(directRes.statusCode, 401);
    });

    test('GET /api/users and GET /api/users/:id without token return 401', async () => {
      const listRes = await request('/api/users');
      assert.strictEqual(listRes.statusCode, 401);

      const detailRes = await request(`/api/users/${adminId}`);
      assert.strictEqual(detailRes.statusCode, 401);
    });

    test('POST /api/users blocks role escalation to admin (403) for unauthenticated and non-admin callers', async () => {
      const guestEscalate = await apiRequest('POST', '/api/users', {
        name: 'Guest Escalate',
        email: 'guest.escalate@alumni.edu',
        role: 'admin',
      });
      assert.strictEqual(guestEscalate.statusCode, 403);

      const studentEscalate = await apiRequest('POST', '/api/users', {
        name: 'Student Escalate',
        email: 'student.escalate@alumni.edu',
        role: 'admin',
      }, studentAuth);
      assert.strictEqual(studentEscalate.statusCode, 403);
    });

    test('Non-admin PATCH/PUT/DELETE /api/users/:otherId or self-role escalation or POST /api/users/:otherId/jobs return 403', async () => {
      const patchOther = await apiRequest('PATCH', `/api/users/${hopperId}`, { name: 'Tampered' }, studentAuth);
      assert.strictEqual(patchOther.statusCode, 403);

      const putOther = await apiRequest('PUT', `/api/users/${hopperId}`, {
        name: 'Tampered',
        email: 'grace.hopper@alumni.edu',
        role: 'alumni',
      }, studentAuth);
      assert.strictEqual(putOther.statusCode, 403);

      const deleteOther = await apiRequest('DELETE', `/api/users/${hopperId}`, null, studentAuth);
      assert.strictEqual(deleteOther.statusCode, 403);

      const deleteSelf = await apiRequest('DELETE', `/api/users/${studentId}`, null, studentAuth);
      assert.strictEqual(deleteSelf.statusCode, 403);

      const selfRoleChange = await apiRequest('PATCH', `/api/users/${studentId}`, { role: 'admin' }, studentAuth);
      assert.strictEqual(selfRoleChange.statusCode, 403);

      const postJobForOther = await apiRequest('POST', `/api/users/${hopperId}/jobs`, {
        title: 'Spoofed Posting',
        company: 'Spoof Corp',
      }, studentAuth);
      assert.strictEqual(postJobForOther.statusCode, 403);
    });

    test('Non-owner non-admin cannot PUT/PATCH/DELETE another user job posting (403) and POST /api/jobs derives owner from req.user.id', async () => {
      const createRes = await apiRequest('POST', '/api/jobs', {
        userId: hopperId, // Spoofed userId should be ignored for non-admin Turing
        title: 'Turing Owned Role',
        company: 'Bletchley Labs',
      }, turingAuth);
      assert.strictEqual(createRes.statusCode, 201);
      const turingJob = createRes.json();
      assert.strictEqual(turingJob.userId, turingId);

      const putByOther = await apiRequest('PUT', `/api/jobs/${turingJob.id}`, {
        title: 'Hijacked Role',
        company: 'Evil Corp',
      }, hopperAuth);
      assert.strictEqual(putByOther.statusCode, 403);

      const patchByOther = await apiRequest('PATCH', `/api/jobs/${turingJob.id}`, {
        title: 'Hijacked Role',
      }, hopperAuth);
      assert.strictEqual(patchByOther.statusCode, 403);

      const delByOther = await apiRequest('DELETE', `/api/jobs/${turingJob.id}`, null, hopperAuth);
      assert.strictEqual(delByOther.statusCode, 403);
    });

    test('POST /api/jobs/:id/applications and POST /api/applications ignore body userId, block admin (403), and enforce ownership on GET/DELETE', async () => {
      const jobRes = await apiRequest('POST', '/api/jobs', {
        title: 'Application RBAC Target Job',
        company: 'RBAC Systems',
      }, turingAuth);
      assert.strictEqual(jobRes.statusCode, 201);
      const targetJob = jobRes.json();

      // Unauthenticated -> 401
      const unauthApply = await apiRequest('POST', `/api/jobs/${targetJob.id}/applications`, {});
      assert.strictEqual(unauthApply.statusCode, 401);

      // Admin blocked -> 403
      const adminNestedApply = await apiRequest('POST', `/api/jobs/${targetJob.id}/applications`, {
        userId: studentId,
      }, adminAuth);
      assert.strictEqual(adminNestedApply.statusCode, 403);

      const adminDirectApply = await apiRequest('POST', '/api/applications', {
        jobId: targetJob.id,
        userId: studentId,
      }, adminAuth);
      assert.strictEqual(adminDirectApply.statusCode, 403);

      // Student applies with spoofed userId -> body userId ignored, studentId recorded
      const studentApply = await apiRequest('POST', `/api/jobs/${targetJob.id}/applications`, {
        userId: hopperId,
      }, studentAuth);
      assert.strictEqual(studentApply.statusCode, 201);
      const createdApp = studentApply.json();
      assert.strictEqual(createdApp.userId, studentId);

      // Unrelated user (Hopper) cannot view all apps, student's apps, Turing's job apps, or delete student's app -> 403
      assert.strictEqual((await request('/api/applications', hopperAuth)).statusCode, 403);
      assert.strictEqual((await request(`/api/users/${studentId}/applications`, hopperAuth)).statusCode, 403);
      assert.strictEqual((await request(`/api/jobs/${targetJob.id}/applications`, hopperAuth)).statusCode, 403);
      assert.strictEqual((await request(`/api/applications/${createdApp.id}`, hopperAuth)).statusCode, 403);
      assert.strictEqual((await apiRequest('DELETE', `/api/applications/${createdApp.id}`, null, hopperAuth)).statusCode, 403);
    });

    test('Mutating /api/announcements endpoints require admin (401 unauthenticated, 403 non-admin)', async () => {
      const payload = {
        title: 'Unauthorized Bulletin',
        content: 'Attempted announcement injection.',
        category: 'academic',
        author: 'Intruder',
        priority: 'normal',
      };
      assert.strictEqual((await apiRequest('POST', '/api/announcements', payload)).statusCode, 401);
      assert.strictEqual((await apiRequest('POST', '/api/announcements', payload, studentAuth)).statusCode, 403);
      assert.strictEqual(
        (await apiRequest('DELETE', '/api/announcements/a1111111-1111-4111-a111-111111111111', null, studentAuth)).statusCode,
        403
      );
    });

    test('404 HTML page escapes reflected XSS payloads in reqPath', async () => {
      const xssRes = await new Promise((resolve, reject) => {
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port: 3001,
            method: 'GET',
            path: '/<script>alert("xss")</script>',
            headers: { Accept: 'text/html' },
          },
          (res) => {
            let body = '';
            res.on('data', (chunk) => { body += chunk; });
            res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body }));
          }
        );
        req.on('error', reject);
        req.end();
      });

      assert.strictEqual(xssRes.statusCode, 404);
      assert.match(xssRes.headers['content-type'], /text\/html/);
      assert.ok(!xssRes.body.includes('<script>alert("xss")</script>'));
      assert.ok(xssRes.body.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    });

    test('GET /logout returns 404 and POST /logout clears auth cookie and redirects', async () => {
      const getLogout = await request('/logout', { Accept: 'text/html' });
      assert.strictEqual(getLogout.statusCode, 404);

      const postLogout = await apiRequest('POST', '/logout', '', {
        'Content-Type': 'application/x-www-form-urlencoded',
      });
      assert.strictEqual(postLogout.statusCode, 302);
      assert.match(postLogout.headers.location, /^\/login/);
    });
  });
});

