function requireAdmin(req, res, next) {
  if (!req.user) {
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    req.flash('error', 'Please sign in with an administrator account.');
    return res.redirect('/login');
  }

  if (req.user.role !== 'admin') {
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    return res.status(403).render('errors/error', {
      title: 'Access Denied',
      statusCode: 403,
      message: 'You do not have permission to access this area.'
    });
  }

  return next();
}

module.exports = {
  requireAdmin
};
