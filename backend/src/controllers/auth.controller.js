const path = require('path');
const authService = require('../services/auth.service');
const config = require('../config/env');

const viewsPath = path.resolve(__dirname, '../views');

const getCookieOptions = (req) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: Boolean(req?.secure || req?.headers?.['x-forwarded-proto'] === 'https'),
  path: '/',
  maxAge: config.auth.jwtExpiresInSeconds * 1000,
});

const getLoginView = (req, res) => {
  res.sendFile(path.join(viewsPath, 'login.html'));
};

const getRegisterView = (req, res) => {
  res.sendFile(path.join(viewsPath, 'register.html'));
};

const getResetPasswordView = (req, res) => {
  res.sendFile(path.join(viewsPath, 'reset-password.html'));
};

const getProfileView = (req, res) => {
  res.sendFile(path.join(viewsPath, 'profile.html'));
};

const getAdminView = (req, res) => {
  res.sendFile(path.join(viewsPath, 'admin.html'));
};

const handleRegisterForm = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body || {};
    const { user, token } = await authService.register({ name, email, password, role });

    res.cookie(config.auth.cookieName, token, getCookieOptions(req));

    const isFormSubmit = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmit || (req.accepts('html') && !req.xhr)) {
      return res.redirect('/home?status=registered');
    }

    return res.status(201).json({ status: 'success', user, token });
  } catch (error) {
    const isFormSubmit = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmit || (req.accepts('html') && !req.xhr)) {
      return res.redirect(`/register?error=${encodeURIComponent(error.message)}`);
    }
    next(error);
  }
};

const handleLoginForm = async (req, res, next) => {
  try {
    const { email, password, redirect } = req.body || {};
    const { user, token } = await authService.login({ email, password });

    res.cookie(config.auth.cookieName, token, getCookieOptions(req));

    const isFormSubmit = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmit || (req.accepts('html') && !req.xhr)) {
      const safeRedirect =
        typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
          ? redirect
          : '/home';
      return res.redirect(safeRedirect);
    }

    return res.status(200).json({ status: 'success', user, token });
  } catch (error) {
    const isFormSubmit = req.headers['content-type']?.includes('application/x-www-form-urlencoded');
    if (isFormSubmit || (req.accepts('html') && !req.xhr)) {
      return res.redirect(`/login?error=${encodeURIComponent(error.message)}`);
    }
    next(error);
  }
};

const handleLogout = (req, res) => {
  res.clearCookie(config.auth.cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req?.secure || req?.headers?.['x-forwarded-proto'] === 'https'),
    path: '/',
  });
  return res.redirect('/login?status=logged_out');
};

module.exports = {
  getLoginView,
  getRegisterView,
  getResetPasswordView,
  getProfileView,
  getAdminView,
  handleRegisterForm,
  handleLoginForm,
  handleLogout,
};
