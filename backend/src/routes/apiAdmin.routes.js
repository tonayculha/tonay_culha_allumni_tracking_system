const express = require('express');
const apiAdminController = require('../controllers/apiAdmin.controller');
const authMiddleware = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Strictly protect all /api/admin/* endpoints with JWT auth + admin role
router.use(authMiddleware, requireRole('admin'));

router.get('/users', apiAdminController.getUsers);
router.patch('/users/:id/role', apiAdminController.updateUserRole);
router.put('/users/:id/role', apiAdminController.updateUserRole);
router.delete('/users/:id', apiAdminController.deleteUser);

router.get('/jobs', apiAdminController.getJobs);
router.delete('/jobs/:id', apiAdminController.deleteJob);

router.post('/test-mail', apiAdminController.sendTestMail);

module.exports = router;
