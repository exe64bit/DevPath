const express = require('express');
const authController = require('../controllers/authController');
const { redirectIfAuth, requireAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiters');
const { registerValidation, loginValidation } = require('../middleware/validation');

const router = express.Router();

router.get('/login', redirectIfAuth, authController.getLogin);
router.post('/login', authLimiter, redirectIfAuth, loginValidation, authController.postLogin);

router.get('/register', redirectIfAuth, authController.getRegister);
router.post('/register', authLimiter, redirectIfAuth, registerValidation, authController.postRegister);

router.post('/logout', requireAuth, authController.postLogout);

module.exports = router;
