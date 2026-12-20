const express = require('express');
const jobController = require('../controllers/job.controller');
const apiJobPostingController = require('../controllers/apiJobPosting.controller');
const authMiddleware = require('../middlewares/authMiddleware');
const { optionalAuth } = require('../middlewares/authMiddleware');
const { requireJobOwnerOrAdmin } = require('../middlewares/roleMiddleware');
const { validateJobPosting } = require('../middlewares/jobValidation.middleware');

const router = express.Router();

/**
 * @openapi
 * /jobs:
 *   get:
 *     tags:
 *       - Jobs View (MVC)
 *     summary: Render Job Postings Portal (HTML View)
 *     description: Serves the responsive semantic HTML5 view for browsing job opportunities, searching, and opening modals to post jobs or apply.
 *     responses:
 *       200:
 *         description: Semantic HTML job catalog.
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *   post:
 *     tags:
 *       - Jobs View (MVC)
 *     summary: Handle Job Posting Form Submission
 *     description: Accepts standard HTML form submissions or AJAX payloads to publish a new job opportunity.
 *     responses:
 *       302:
 *         description: Redirects back to /jobs on successful submission.
 *       201:
 *         description: Job posting created (AJAX clients).
 */
router.get('/', optionalAuth, jobController.getJobsView);
router.post('/', authMiddleware, validateJobPosting, jobController.handleCreateJob);
router.put('/', authMiddleware, requireJobOwnerOrAdmin, validateJobPosting, apiJobPostingController.updateJob);

/**
 * @openapi
 * /jobs/{id}:
 *   get:
 *     tags:
 *       - Jobs View (MVC)
 *     summary: Inspect Job Posting Detail View
 *     description: Renders the details of a specific job posting or redirects to the catalog.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Job posting details.
 *       302:
 *         description: Redirects to /jobs?view=:id.
 */
router.get('/:id', jobController.getJobDetailView);
router.put('/:id', authMiddleware, requireJobOwnerOrAdmin, validateJobPosting, apiJobPostingController.updateJob);
router.patch('/:id', authMiddleware, requireJobOwnerOrAdmin, apiJobPostingController.patchJob);
router.post('/:id/delete', authMiddleware, requireJobOwnerOrAdmin, jobController.handleDeleteJob);
router.delete('/:id', authMiddleware, requireJobOwnerOrAdmin, jobController.handleDeleteJob);

module.exports = router;
