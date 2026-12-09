const externalInsightProvider = require('../providers/externalInsight.provider');

const ROLE_GUIDANCE = {
  student: 'Apply this insight as you prepare your internship applications and portfolio.',
  alumni: 'Use this perspective when mentoring students or exploring senior career moves.',
  admin: 'Share relevant career insights in your next alumni bulletin.',
};

/**
 * Retrieves a career/resume insight from the external provider (with offline fallback)
 * and enriches it with domain metadata for the Alumni Hub UI.
 *
 * @param {object} [options]
 * @param {string} [options.role] - Optional user role ('student' | 'alumni' | 'admin')
 * @returns {Promise<{ category: string, tip: string, guidance: string, source: string, live: boolean, fetchedAt: string }>}
 */
const getCareerTip = async ({ role } = {}) => {
  const normalizedRole = typeof role === 'string' ? role.trim().toLowerCase() : 'student';
  const result = await externalInsightProvider.fetchCareerTip();

  return {
    category: 'Career & Resume Insight',
    tip: result.tip,
    guidance: ROLE_GUIDANCE[normalizedRole] || ROLE_GUIDANCE.student,
    source: result.source,
    live: Boolean(result.live),
    fetchedAt: new Date().toISOString(),
  };
};

module.exports = {
  getCareerTip,
};
