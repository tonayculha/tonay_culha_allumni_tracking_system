const healthService = require('../services/health.service');

const getHealth = async (req, res, next) => {
  try {
    const health = await healthService.getHealthStatus();
    const httpStatus = health.database && health.database.connected ? 200 : 503;
    return res.status(httpStatus).json(health);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getHealth,
};
