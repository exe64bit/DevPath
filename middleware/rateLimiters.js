const { rateLimit } = require('express-rate-limit');

const isTestEnv = process.env.NODE_ENV === 'test';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isTestEnv ? 500 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.status(429).json({
        error: 'Too many authentication attempts. Please wait 15 minutes and try again.'
      });
    }
    req.flash('error', 'Too many authentication attempts. Please wait 15 minutes and try again.');
    const target = req.path.includes('register') ? '/register' : '/login';
    return res.status(429).redirect(target);
  }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTestEnv ? 1000 : 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again.' }
});

module.exports = {
  authLimiter,
  apiLimiter
};
