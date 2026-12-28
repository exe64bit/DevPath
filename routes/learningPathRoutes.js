const express = require('express');
const learningPathController = require('../controllers/learningPathController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, learningPathController.listPublishedPaths);
router.get('/:slug', requireAuth, learningPathController.showPublishedPath);

module.exports = router;
