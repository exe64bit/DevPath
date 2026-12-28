const express = require('express');
const lessonController = require('../controllers/lessonController');
const { requireAuth } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validation');

const router = express.Router();

router.get('/:id', requireAuth, validateObjectId('id'), lessonController.showLesson);

module.exports = router;
