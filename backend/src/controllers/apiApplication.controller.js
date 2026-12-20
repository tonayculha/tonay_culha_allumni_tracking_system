const { applicationService } = require('../services/application.service');

/**
 * GET /api/applications
 * List all job applications (admin only)
 */
const getApplications = async (req, res, next) => {
  try {
    const applications = await applicationService.getAllApplications();
    return res.status(200).json(applications);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/applications/:id
 * Retrieve single application by UUID (owner, job author, or admin)
 */
const getApplicationById = async (req, res, next) => {
  try {
    const application = req.application || (await applicationService.getApplicationById(req.params.id));
    return res.status(200).json(application);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/applications
 * Direct creation of job application.
 * Strictly ignores req.body.userId and derives applicant from req.user.id.
 * Administrators are forbidden (403) from applying.
 */
const createApplication = async (req, res, next) => {
  try {
    if (!req.user || String(req.user.role || '').toLowerCase() === 'admin') {
      return res.status(403).json({
        status: 'error',
        error: 'Forbidden',
        message: 'Administrators cannot submit job applications.',
      });
    }

    const {
      jobId,
      job_id,
      jobPostingId,
      job_posting_id,
      status,
    } = req.body || {};

    const effectiveJobId = jobId || job_id || jobPostingId || job_posting_id;

    const application = await applicationService.createApplication({
      userId: req.user.id,
      jobId: effectiveJobId,
      status,
    });
    return res.status(201).json(application);
  } catch (error) {
    if (error.statusCode === 409 || error.code === '23505' || error.name === 'Conflict') {
      return res.status(409).json({
        error: 'Conflict',
        message: 'User has already applied for this job posting',
      });
    }
    next(error);
  }
};

/**
 * GET /api/jobs/:id/applications
 * Nested route: Retrieve all applications submitted for job :id (job author or admin)
 */
const getJobApplications = async (req, res, next) => {
  try {
    const jobId = req.params.id;
    const applications = await applicationService.getApplicationsByJobId(jobId);
    return res.status(200).json(applications);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/jobs/:id/applications
 * Nested route: Apply to job :id as the authenticated non-admin user (req.user.id).
 * Strictly ignores req.body.userId and blocks admin (403).
 */
const createJobApplication = async (req, res, next) => {
  try {
    if (!req.user || String(req.user.role || '').toLowerCase() === 'admin') {
      return res.status(403).json({
        status: 'error',
        error: 'Forbidden',
        message: 'Administrators cannot submit job applications.',
      });
    }

    const jobId = req.params.id;
    const { status } = req.body || {};

    const application = await applicationService.createApplication({
      userId: req.user.id,
      jobId,
      status,
    });
    return res.status(201).json(application);
  } catch (error) {
    if (error.statusCode === 409 || error.code === '23505' || error.name === 'Conflict') {
      return res.status(409).json({
        error: 'Conflict',
        message: 'User has already applied for this job posting',
      });
    }
    next(error);
  }
};

/**
 * GET /api/users/:id/applications
 * Nested route: Retrieve all applications submitted by candidate user :id (owner or admin)
 */
const getUserApplications = async (req, res, next) => {
  try {
    const userId = req.params.id;
    const applications = await applicationService.getApplicationsByUserId(userId);
    return res.status(200).json(applications);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/applications/:id
 * Delete application by UUID (applicant owner or admin)
 */
const deleteApplication = async (req, res, next) => {
  try {
    await applicationService.deleteApplication(req.params.id);
    return res.status(200).json({
      status: 'success',
      message: 'Application deleted successfully',
      id: req.params.id,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getApplications,
  getApplicationById,
  createApplication,
  getJobApplications,
  createJobApplication,
  getUserApplications,
  deleteApplication,
};
