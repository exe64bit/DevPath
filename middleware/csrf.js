const crypto = require('crypto');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function ensureCsrfToken(req, res, next) {
  if (!req.session) {
    return next(new Error('Session middleware must be configured before CSRF middleware.'));
  }

  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  res.locals.csrfToken = req.session.csrfToken;
  return next();
}

function verifyCsrfToken(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const sessionToken = req.session && req.session.csrfToken;
  const submittedToken =
    (req.body && typeof req.body._csrf === 'string' && req.body._csrf) ||
    (typeof req.headers['x-csrf-token'] === 'string' && req.headers['x-csrf-token']) ||
    (typeof req.headers['csrf-token'] === 'string' && req.headers['csrf-token']) ||
    '';

  if (!sessionToken || !submittedToken) {
    return handleCsrfError(req, res);
  }

  const a = Buffer.from(sessionToken, 'utf8');
  const b = Buffer.from(submittedToken, 'utf8');

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return handleCsrfError(req, res);
  }

  return next();
}

function handleCsrfError(req, res) {
  if (req.xhr || req.headers.accept?.includes('application/json')) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token. Please refresh the page and try again.' });
  }
  return res.status(403).render('errors/error', {
    title: 'Security Check Failed',
    statusCode: 403,
    message: 'Your form session expired or the security token was invalid. Please go back, refresh the page, and try again.'
  });
}

module.exports = {
  ensureCsrfToken,
  verifyCsrfToken
};
