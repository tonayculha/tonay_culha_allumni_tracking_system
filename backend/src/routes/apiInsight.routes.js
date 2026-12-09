const express = require('express');
const apiInsightController = require('../controllers/apiInsight.controller');
const { optionalAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/career-tip', optionalAuth, apiInsightController.getCareerTip);

module.exports = router;
