const express = require('express');
const adminController = require('../controllers/adminController');
const learningPathController = require('../controllers/learningPathController');
const moduleController = require('../controllers/moduleController');
const lessonController = require('../controllers/lessonController');
const { requireAuth } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/admin');
const {
  validateObjectId,
  learningPathValidation,
  moduleValidation,
  lessonValidation,
  passwordUpdateValidation
} = require('../middleware/validation');

const router = express.Router();

// Protect every admin route
router.use(requireAuth, requireAdmin);

// Overview
router.get('/', adminController.getOverview);

// Learning Paths CRUD
router.get('/paths', learningPathController.adminListPaths);
router.get('/paths/new', learningPathController.adminNewPathForm);
router.post('/paths', learningPathValidation, learningPathController.adminCreatePath);
router.get('/paths/:id/edit', validateObjectId('id'), learningPathController.adminEditPathForm);
router.post('/paths/:id', validateObjectId('id'), learningPathValidation, learningPathController.adminUpdatePath);
router.post('/paths/:id/toggle-publish', validateObjectId('id'), learningPathController.adminTogglePublishPath);
router.post('/paths/:id/delete', validateObjectId('id'), learningPathController.adminDeletePath);

// Modules CRUD & Reorder
router.get('/modules', moduleController.adminListModules);
router.get('/modules/new', moduleController.adminNewModuleForm);
router.post('/modules', moduleValidation, moduleController.adminCreateModule);
router.get('/modules/:id/edit', validateObjectId('id'), moduleController.adminEditModuleForm);
router.post('/modules/:id', validateObjectId('id'), moduleValidation, moduleController.adminUpdateModule);
router.post('/modules/:id/reorder', validateObjectId('id'), moduleController.adminReorderModule);
router.post('/modules/:id/delete', validateObjectId('id'), moduleController.adminDeleteModule);

// Lessons CRUD, Publish & Reorder
router.get('/lessons', lessonController.adminListLessons);
router.get('/lessons/new', lessonController.adminNewLessonForm);
router.post('/lessons', lessonValidation, lessonController.adminCreateLesson);
router.get('/lessons/:id/edit', validateObjectId('id'), lessonController.adminEditLessonForm);
router.post('/lessons/:id', validateObjectId('id'), lessonValidation, lessonController.adminUpdateLesson);
router.post('/lessons/:id/toggle-publish', validateObjectId('id'), lessonController.adminTogglePublishLesson);
router.post('/lessons/:id/reorder', validateObjectId('id'), lessonController.adminReorderLesson);
router.post('/lessons/:id/delete', validateObjectId('id'), lessonController.adminDeleteLesson);

// Students & Progress
router.get('/students', adminController.listStudents);
router.get('/students/:id/progress', validateObjectId('id'), adminController.showStudentProgress);
router.get('/progress', adminController.listAllProgress);

// Settings
router.get('/settings', adminController.getSettings);
router.post('/settings/password', passwordUpdateValidation, adminController.updatePassword);

module.exports = router;
