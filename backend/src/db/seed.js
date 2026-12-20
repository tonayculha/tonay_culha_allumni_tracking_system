const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pool, query } = require('../config/db');
const logger = require('../utils/logger');
const { hashPassword } = require('../utils/auth');
const { jobPostingFactory } = require('./factories/jobPostingFactory');

const DEFAULT_ADMIN_ID = '55555555-5555-4555-a555-555555555555';

const getAdminEmail = () =>
  (process.env.ADMIN_EMAIL || process.env.ADMIN_SEED_EMAIL || 'tonay@alumni.edu').trim().toLowerCase();
const getAdminName = () =>
  (process.env.ADMIN_NAME || process.env.ADMIN_SEED_NAME || 'Tonay Cula').trim();
const getAdminPassword = () =>
  process.env.ADMIN_PASSWORD || process.env.ADMIN_SEED_PASSWORD || 'Admin123!';

/**
 * Ensures the primary admin account exists with the 'admin' role and a valid password_hash.
 */
const seedDefaultAdmin = async () => {
  const adminEmail = getAdminEmail();
  const adminName = getAdminName();
  const adminPassword = getAdminPassword();
  const passwordHash = hashPassword(adminPassword);
  const explicitPasswordSet = Boolean(process.env.ADMIN_PASSWORD || process.env.ADMIN_SEED_PASSWORD);

  const existingByEmail = await query(
    'SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))',
    [adminEmail]
  );

  if (existingByEmail.rows && existingByEmail.rows.length > 0) {
    await query(
      `UPDATE users
       SET role = 'admin',
           password_hash = CASE WHEN $2 THEN $3 ELSE COALESCE(users.password_hash, $3) END,
           updated_at = NOW()
       WHERE id = $1`,
      [existingByEmail.rows[0].id, explicitPasswordSet, passwordHash]
    );
    logger.info(`Default admin account ensured: ${adminEmail}`);
    return;
  }

  const existingById = await query('SELECT id FROM users WHERE id = $1', [DEFAULT_ADMIN_ID]);
  const targetId =
    existingById.rows && existingById.rows.length > 0 ? crypto.randomUUID() : DEFAULT_ADMIN_ID;

  await query(
    `INSERT INTO users (id, name, email, role, password_hash, created_at, updated_at)
     VALUES ($1, $2, $3, 'admin', $4, NOW(), NOW())
     ON CONFLICT (email) DO UPDATE SET
       role = 'admin',
       password_hash = COALESCE(users.password_hash, EXCLUDED.password_hash),
       updated_at = NOW()`,
    [targetId, adminName, adminEmail, passwordHash]
  );
  logger.info(`Default admin account ensured: ${adminEmail}`);
};

/**
 * Seed Runner
 * Executes idempotent SQL seed scripts in src/db/seeds to populate
 * initial data for users and announcements.
 */
const runSeeds = async () => {
  const seedsDir = path.resolve(__dirname, 'seeds');
  const files = fs
    .readdirSync(seedsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  logger.info(`Running ${files.length} database seed script(s)...`);

  for (const file of files) {
    const filePath = path.join(seedsDir, file);
    const sql = fs.readFileSync(filePath, 'utf8');
    logger.info(`Executing seed: ${file}`);
    await query(sql);
    logger.info(`Seed applied successfully: ${file}`);
  }

  // Ensure default admin account is seeded with 'admin' role
  await seedDefaultAdmin();

  // Seed job postings linked to registered users via jobPostingFactory
  logger.info('Seeding job postings via jobPostingFactory...');
  const seededJobs = await jobPostingFactory.seed();
  logger.info(`Seeded ${seededJobs.length} job postings successfully.`);

  logger.info('All database seeds completed successfully.');
};

if (require.main === module) {
  runSeeds()
    .then(async () => {
      logger.info('Seed process finished.');
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error('Seed execution failed', { error: err.message, stack: err.stack });
      await pool.end();
      process.exit(1);
    });
}

module.exports = {
  runSeeds,
  seedDefaultAdmin,
  getAdminEmail,
  getAdminPassword,
};
