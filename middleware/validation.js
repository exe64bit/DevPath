const { body } = require('express-validator');
const mongoose = require('mongoose');
const { extractYouTubeId, isValidHttpUrl } = require('../utils/safeUrl');

function validateObjectId(paramName = 'id') {
  return (req, res, next) => {
    const value = req.params[paramName];
    if (!mongoose.isValidObjectId(value)) {
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ error: 'Invalid resource identifier.' });
      }
      return res.status(404).render('errors/error', {
        title: 'Not Found',
        statusCode: 404,
        message: 'The requested item could not be found.'
      });
    }
    return next();
  };
}

const registerValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters long.')
    .matches(/[a-zA-Z]/)
    .withMessage('Password must include at least one letter.')
    .matches(/\d/)
    .withMessage('Password must include at least one number.'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.password) {
      throw new Error('Passwords do not match.');
    }
    return true;
  })
];

const loginValidation = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password').notEmpty().withMessage('Password is required.')
];

const learningPathValidation = [
  body('title')
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('Title must be between 3 and 120 characters.'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters.'),
  body('thumbnail')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Thumbnail URL is too long.')
    .custom((value) => {
      if (!isValidHttpUrl(value)) {
        throw new Error('Thumbnail URL must start with http:// or https://');
      }
      return true;
    }),
  body('difficulty')
    .isIn(['Beginner', 'Intermediate', 'Advanced'])
    .withMessage('Please choose a valid difficulty level.'),
  body('estimatedDuration')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 60 })
    .withMessage('Estimated duration must be at most 60 characters.')
];

const moduleValidation = [
  body('learningPath')
    .custom((value) => mongoose.isValidObjectId(value))
    .withMessage('Please select a valid learning path.'),
  body('title')
    .trim()
    .isLength({ min: 2, max: 140 })
    .withMessage('Module title must be between 2 and 140 characters.'),
  body('description')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 1200 })
    .withMessage('Module description must be at most 1200 characters.'),
  body('order')
    .optional({ checkFalsy: true })
    .isInt({ min: 0, max: 10000 })
    .withMessage('Order must be a non-negative integer.')
];

const lessonValidation = [
  body('module')
    .custom((value) => mongoose.isValidObjectId(value))
    .withMessage('Please select a valid module.'),
  body('title')
    .trim()
    .isLength({ min: 2, max: 160 })
    .withMessage('Lesson title must be between 2 and 160 characters.'),
  body('youtubeUrl')
    .trim()
    .notEmpty()
    .withMessage('YouTube video URL is required.')
    .custom((value) => {
      if (!extractYouTubeId(value)) {
        throw new Error('Please provide a valid YouTube URL (e.g., https://www.youtube.com/watch?v=... or https://youtu.be/...).');
      }
      return true;
    }),
  body('description')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 5000 })
    .withMessage('Description must be at most 5000 characters.'),
  body('duration')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 40 })
    .withMessage('Duration must be at most 40 characters.'),
  body('order')
    .optional({ checkFalsy: true })
    .isInt({ min: 0, max: 10000 })
    .withMessage('Order must be a non-negative integer.')
];

const passwordUpdateValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required.'),
  body('newPassword')
    .isLength({ min: 8, max: 128 })
    .withMessage('New password must be at least 8 characters long.')
    .matches(/[a-zA-Z]/)
    .withMessage('New password must include at least one letter.')
    .matches(/\d/)
    .withMessage('New password must include at least one number.'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.newPassword) {
      throw new Error('New passwords do not match.');
    }
    return true;
  })
];

module.exports = {
  validateObjectId,
  registerValidation,
  loginValidation,
  learningPathValidation,
  moduleValidation,
  lessonValidation,
  passwordUpdateValidation
};
