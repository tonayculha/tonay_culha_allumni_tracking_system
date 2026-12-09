const fs = require('fs');
const path = require('path');
const { pool, query } = require('../config/db');
const logger = require('../utils/logger');
const { hashPassword } = require('../utils/auth');
const { jobPostingFactory } = require('./factories/jobPostingFactory');

const DEFAULT_ADMIN_ID = '55555555-5555-4555-a555-555555555555';
const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL || 'tonay@alumni.edu';
const DEFAULT_ADMIN_NAME = process.env.ADMIN_SEED_NAME || 'Tonay Cula';
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || 'Admin123!';

/**
 * Ensures the primary admin account (Tonay) exists with the 'admin' role and a valid password_hash.
 */
const seedDefaultAdmin = async () => {
  const passwordHash = hashPassword(DEFAULT_ADMIN_PASSWORD);
  await query(
    `INSERT INTO users (id, name, email, role, password_hash, created_at, updated_at)
     VALUES ($1, $2, $3, 'admin', $4, NOW(), NOW())
     ON CONFLICT (email) DO UPDATE SET
       role = 'admin',
       password_hash = COALESCE(users.password_hash, EXCLUDED.password_hash),
       updated_at = NOW()`,
    [DEFAULT_ADMIN_ID, DEFAULT_ADMIN_NAME, DEFAULT_ADMIN_EMAIL.toLowerCase(), passwordHash]
  );
  logger.info(`Default admin account ensured: ${DEFAULT_ADMIN_EMAIL}`);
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

  // Ensure default admin account (Tonay) is seeded with 'admin' role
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
};
