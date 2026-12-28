const User = require('../models/User');

async function attachUser(req, res, next) {
  res.locals.currentUser = null;
  res.locals.currentPath = req.path;

  if (!req.session || !req.session.userId) {
    return next();
  }

  try {
    const user = await User.findById(req.session.userId)
      .select('name email role createdAt')
      .lean();

    if (!user) {
      req.session.userId = null;
      return next();
    }

    req.user = user;
    res.locals.currentUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.accepts(['html', 'json']) === 'json' && !req.accepts('html')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    req.flash('error', 'Please sign in to continue.');
    const nextUrl = req.originalUrl && req.originalUrl.startsWith('/') ? req.originalUrl : '/dashboard';
    req.session.returnTo = nextUrl;
    return res.redirect('/login');
  }
  return next();
}

function redirectIfAuth(req, res, next) {
  if (req.user) {
    return res.redirect(req.user.role === 'admin' ? '/admin' : '/dashboard');
  }
  return next();
}

module.exports = {
  attachUser,
  requireAuth,
  redirectIfAuth
};
