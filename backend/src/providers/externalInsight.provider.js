const FALLBACK_CAREER_TIPS = [
  'Quantify your impact on your resume with concrete metrics (e.g., "Reduced API latency by 35%") rather than listing duties alone.',
  'Tailor the top third of your resume to mirror the core technical skills and outcomes emphasized in the target job description.',
  'Reach out to two alumni in your target industry each month for a 15-minute informational chat rather than asking directly for a referral.',
  'Document one architecture decision or post-mortem from a recent project so you can walk interviewers through trade-offs clearly.',
  'Keep a running "brag document" of shipped features, bug fixes, and mentorship wins to make performance reviews and resume updates effortless.',
];

const config = require('../config/env');

const DEFAULT_API_URL = config.insight?.apiUrl || 'https://api.adviceslip.com/advice';
const DEFAULT_TIMEOUT_MS = config.insight?.timeoutMs || 2500;

/**
 * Returns a deterministic or rotated fallback career tip when offline or in test mode.
 * @param {number} [seedIndex]
 * @returns {{ tip: string, source: string, live: boolean }}
 */
const getFallbackTip = (seedIndex) => {
  const index =
    typeof seedIndex === 'number' && Number.isFinite(seedIndex)
      ? Math.abs(Math.floor(seedIndex)) % FALLBACK_CAREER_TIPS.length
      : Math.floor(Math.random() * FALLBACK_CAREER_TIPS.length);

  return {
    tip: FALLBACK_CAREER_TIPS[index],
    source: 'alumni-hub-curated-fallback',
    live: false,
  };
};

/**
 * Fetches a live insight from the external Advice Slip REST API, with automatic
 * offline/test fallback so callers never fail when external network access is unavailable.
 *
 * @param {object} [options]
 * @param {number} [options.timeoutMs=2500]
 * @param {string} [options.endpoint]
 * @returns {Promise<{ tip: string, source: string, live: boolean }>}
 */
const fetchCareerTip = async ({ timeoutMs = DEFAULT_TIMEOUT_MS, endpoint = DEFAULT_API_URL } = {}) => {
  if (process.env.NODE_ENV === 'test' || process.env.EXTERNAL_INSIGHT_DISABLED === 'true') {
    return getFallbackTip(0);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!response.ok) {
      return getFallbackTip();
    }

    const data = await response.json();
    const advice = data?.slip?.advice;
    if (typeof advice !== 'string' || advice.trim().length === 0) {
      return getFallbackTip();
    }

    return {
      tip: advice.trim(),
      source: 'adviceslip.com',
      live: true,
    };
  } catch {
    return getFallbackTip();
  }
};

module.exports = {
  FALLBACK_CAREER_TIPS,
  getFallbackTip,
  fetchCareerTip,
};
