const express = require('express');
const pageController = require('../controllers/pageController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', pageController.getLanding);
router.get('/about', pageController.getAbout);
router.get('/dashboard', requireAuth, pageController.getStudentDashboard);

module.exports = router;
