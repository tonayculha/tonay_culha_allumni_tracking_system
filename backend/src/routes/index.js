const express = require('express');
const healthRoutes = require('./health.routes');
const greetingRoutes = require('./greeting.routes');
const mathRoutes = require('./math.routes');
const infoRoutes = require('./info.routes');
const infoController = require('../controllers/info.controller');
const apiRoutes = require('./api.routes');
const userRoutes = require('./user.routes');
const announcementRoutes = require('./announcement.routes');
const jobRoutes = require('./job.routes');
const applicationRoutes = require('./application.routes');
const authRoutes = require('./auth.routes');

const router = express.Router();

// Mount API routes under /api prefix (/api/health, /api/users, /api/announcements, /api/swagger, /api/docs, /api/jobs, /api/applications, /api/auth)
router.use('/api', apiRoutes);

// Mount Authentication MVC routes (/login, /register, /logout)
router.use('/', authRoutes);

// Mount MVC User View routes under /users
router.use('/users', userRoutes);

// Mount MVC Announcement View routes under /announcements
router.use('/announcements', announcementRoutes);

// Mount MVC Job Postings View routes under /jobs
router.use('/jobs', jobRoutes);

// Mount MVC Applications View routes under /applications
router.use('/applications', applicationRoutes);

// Root redirects for documentation convenience
router.get('/docs', (req, res) => res.redirect('/api/docs'));
router.get('/swagger', (req, res) => res.redirect('/api/swagger'));

// Root route: always serve HTML homepage by default (even for curl / Accept: */*)
router.get('/', infoController.getHomeView);

// Mount domain routes for Week 1 & 2 backwards compatibility (/health, /home, /about, /hello, /sum)
router.use('/', healthRoutes);
router.use('/', infoRoutes);
router.use('/hello', greetingRoutes);
router.use('/sum', mathRoutes);

// Diagnostic/test endpoint for 5xx Guardian HTML rendering (disabled in production)
if (process.env.NODE_ENV !== 'production') {
  router.get('/error-test', (req, res, next) => {
    const err = new Error(req.query.message || 'Simulated runtime server crash');
    if (req.query.status) {
      err.status = parseInt(req.query.status, 10);
    }
    next(err);
  });
}

module.exports = router;
