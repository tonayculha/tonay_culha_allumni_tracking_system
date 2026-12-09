const express = require('express');
const authController = require('../controllers/auth.controller');
const authMiddleware = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.get('/login', authController.getLoginView);
router.post('/login', authController.handleLoginForm);
router.get('/register', authController.getRegisterView);
router.post('/register', authController.handleRegisterForm);
router.get('/reset-password', authController.getResetPasswordView);
router.get('/logout', authController.handleLogout);
router.post('/logout', authController.handleLogout);

// Protected user profile / dashboard view
router.get('/profile', authMiddleware, authController.getProfileView);
router.get('/dashboard', authMiddleware, authController.getProfileView);

// Protected Admin Panel view (strictly admin role)
router.get('/admin', authMiddleware, requireRole('admin'), authController.getAdminView);

module.exports = router;
