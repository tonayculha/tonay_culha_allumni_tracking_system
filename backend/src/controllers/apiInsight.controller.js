const insightService = require('../services/insight.service');

/**
 * GET /api/insights/career-tip
 * Returns a career/resume tip from the external insight provider with graceful offline fallback.
 */
const getCareerTip = async (req, res, next) => {
  try {
    const role = req.query?.role || req.user?.role;
    const data = await insightService.getCareerTip({ role });

    return res.status(200).json({
      status: 'success',
      data,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCareerTip,
};
