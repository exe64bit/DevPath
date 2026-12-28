function notFoundHandler(req, res) {
  if (req.xhr || req.headers.accept?.includes('application/json')) {
    return res.status(404).json({ error: 'Resource not found.' });
  }
  return res.status(404).render('errors/error', {
    title: 'Page Not Found',
    statusCode: 404,
    message: 'The page you are looking for does not exist or may have been moved.'
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const isProd = process.env.NODE_ENV === 'production';
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'An unexpected error occurred.';

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 404;
    message = 'The requested resource could not be found.';
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    message = 'A record with that unique value already exists.';
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(' ');
  }

  if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);
    if (isProd) {
      message = 'Something went wrong on our end. Please try again shortly.';
    }
  }

  if (res.headersSent) {
    return;
  }

  if (req.xhr || req.headers.accept?.includes('application/json')) {
    return res.status(statusCode).json({ error: message });
  }

  return res.status(statusCode).render('errors/error', {
    title: statusCode === 404 ? 'Page Not Found' : 'Error',
    statusCode,
    message
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
