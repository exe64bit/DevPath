const path = require('path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const methodOverride = require('method-override');
const mongoose = require('mongoose');

const flashMiddleware = require('./middleware/flash');
const { ensureCsrfToken, verifyCsrfToken } = require('./middleware/csrf');
const { attachUser } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const pageRoutes = require('./routes/pageRoutes');
const authRoutes = require('./routes/authRoutes');
const learningPathRoutes = require('./routes/learningPathRoutes');
const lessonRoutes = require('./routes/lessonRoutes');
const progressRoutes = require('./routes/progressRoutes');
const adminRoutes = require('./routes/adminRoutes');

function createApp() {
  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';

  // Trust Render / reverse proxy for secure session cookies and rate limiting
  app.set('trust proxy', 1);

  // View engine setup
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  // Security headers with safe YouTube embed allowances
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:'],
          frameSrc: ["'self'", 'https://www.youtube-nocookie.com', 'https://www.youtube.com'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"]
        }
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
    })
  );

  // Lightweight health check endpoint for Render (before session overhead)
  app.get('/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ok' : 'degraded',
      database: dbReady ? 'connected' : 'disconnected',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString()
    });
  });

  // Static assets
  app.use(
    express.static(path.join(__dirname, 'public'), {
      maxAge: isProduction ? '7d' : 0,
      etag: true
    })
  );

  // Body parsing
  app.use(express.urlencoded({ extended: true, limit: '256kb' }));
  app.use(express.json({ limit: '256kb' }));
  app.use(methodOverride('_method'));

  // Validate session secret in production
  const sessionSecret = process.env.SESSION_SECRET;
  if (isProduction && (!sessionSecret || sessionSecret.length < 24)) {
    throw new Error('SESSION_SECRET must be set (minimum 24 characters) in production.');
  }

  // Persistent MongoDB session storage
  const sessionOptions = {
    name: 'devpath.sid',
    secret: sessionSecret || 'devpath-local-development-secret-change-in-prod',
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: 1000 * 60 * 60 * 24 * 7 // 7 days
    }
  };

  if (process.env.MONGODB_URI) {
    sessionOptions.store = MongoStore.create({
      mongoUrl: process.env.MONGODB_URI,
      collectionName: 'sessions',
      ttl: 60 * 60 * 24 * 7,
      autoRemove: 'native'
    });
  }

  app.use(session(sessionOptions));

  // Flash messages, current user attachment, global view locals, and CSRF protection
  app.use(flashMiddleware);
  app.use(attachUser);
  app.use((req, res, next) => {
    res.locals.appName = 'DevPath';
    res.locals.activeNav = '';
    res.locals.currentYear = new Date().getFullYear();
    res.locals.currentPath = req.path;
    next();
  });
  app.use(ensureCsrfToken);
  app.use(verifyCsrfToken);

  // Routes
  app.use('/', pageRoutes);
  app.use('/', authRoutes);
  app.use('/paths', learningPathRoutes);
  app.use('/lessons', lessonRoutes);
  app.use('/progress', progressRoutes);
  app.use('/admin', adminRoutes);

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
