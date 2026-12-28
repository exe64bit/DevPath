const { validationResult } = require('express-validator');
const User = require('../models/User');
const { getSafeRedirectPath } = require('../utils/safeUrl');

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      return resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((err) => {
      if (err) return reject(err);
      return resolve();
    });
  });
}

function getLogin(req, res) {
  return res.render('auth/login', {
    title: 'Sign In — DevPath',
    errors: [],
    formData: { email: '' }
  });
}

async function postLogin(req, res) {
  const errors = validationResult(req);
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!errors.isEmpty()) {
    return res.status(400).render('auth/login', {
      title: 'Sign In — DevPath',
      errors: errors.array().map((e) => e.msg),
      formData: { email }
    });
  }

  const user = await User.findOne({ email }).select('+password');
  const isValid = user ? await user.comparePassword(password) : false;

  if (!isValid) {
    return res.status(401).render('auth/login', {
      title: 'Sign In — DevPath',
      errors: ['Invalid email or password.'],
      formData: { email }
    });
  }

  const returnTo = req.session.returnTo;
  await regenerateSession(req);
  req.session.userId = user._id.toString();
  // Reset CSRF token on privilege change
  const crypto = require('crypto');
  req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  req.session.flash = {
    success: [`Welcome back, ${user.name}!`],
    error: [],
    info: []
  };

  await saveSession(req);

  if (user.role === 'admin') {
    return res.redirect('/admin');
  }

  const safeTarget = getSafeRedirectPath(returnTo, '/dashboard');
  // Prevent redirecting students to admin routes
  if (safeTarget.startsWith('/admin')) {
    return res.redirect('/dashboard');
  }
  return res.redirect(safeTarget);
}

function getRegister(req, res) {
  return res.render('auth/register', {
    title: 'Create Account — DevPath',
    errors: [],
    formData: { name: '', email: '' }
  });
}

async function postRegister(req, res) {
  const errors = validationResult(req);
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!errors.isEmpty()) {
    return res.status(400).render('auth/register', {
      title: 'Create Account — DevPath',
      errors: errors.array().map((e) => e.msg),
      formData: { name, email }
    });
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    return res.status(409).render('auth/register', {
      title: 'Create Account — DevPath',
      errors: ['An account with this email already exists.'],
      formData: { name, email }
    });
  }

  // Explicitly force student role — never allow self-registration as admin
  const user = await User.create({
    name,
    email,
    password,
    role: 'student'
  });

  await regenerateSession(req);
  req.session.userId = user._id.toString();
  const crypto = require('crypto');
  req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  req.session.flash = {
    success: ['Your account has been created. Welcome to DevPath!'],
    error: [],
    info: []
  };

  await saveSession(req);
  return res.redirect('/dashboard');
}

function postLogout(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('devpath.sid', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    });
    return res.redirect('/');
  });
}

module.exports = {
  getLogin,
  postLogin,
  getRegister,
  postRegister,
  postLogout
};
