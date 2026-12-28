const express = require('express');
const progressController = require('../controllers/progressController');
const { requireAuth } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validation');
const { apiLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.post(
  '/lessons/:lessonId/toggle',
  apiLimiter,
  requireAuth,
  validateObjectId('lessonId'),
  progressController.toggleLessonProgress
);

module.exports = router;
