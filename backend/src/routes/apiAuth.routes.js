const express = require('express');
const apiAuthController = require('../controllers/apiAuth.controller');
const authMiddleware = require('../middlewares/authMiddleware');
const { optionalAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/register', apiAuthController.register);
router.post('/login', apiAuthController.login);
router.post('/forgot-password', apiAuthController.forgotPassword);
router.post('/reset-password', apiAuthController.resetPassword);
router.post('/logout', apiAuthController.logout);
router.get('/logout', apiAuthController.logout);
router.get('/me', optionalAuth, apiAuthController.me);
router.get('/profile', authMiddleware, apiAuthController.profile);

module.exports = router;
