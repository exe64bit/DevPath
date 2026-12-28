const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const { getPathCurriculum } = require('../utils/progressHelper');

async function toggleLessonProgress(req, res) {
  const wantsJson =
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json')) ||
    req.headers['x-requested-with'] === 'fetch';

  const lessonDoc = await Lesson.findById(req.params.lessonId)
    .populate({
      path: 'module',
      populate: { path: 'learningPath' }
    })
    .lean();

  if (
    !lessonDoc ||
    !lessonDoc.module ||
    !lessonDoc.module.learningPath ||
    (!lessonDoc.published && req.user.role !== 'admin') ||
    (!lessonDoc.module.learningPath.published && req.user.role !== 'admin')
  ) {
    if (wantsJson) {
      return res.status(404).json({ error: 'Lesson not found.' });
    }
    return res.status(404).render('errors/error', {
      title: 'Lesson Not Found',
      statusCode: 404,
      message: 'The requested lesson could not be found.'
    });
  }

  const pathDoc = lessonDoc.module.learningPath;
  const userId = req.user._id;

  const existing = await Progress.findOne({
    user: userId,
    lesson: lessonDoc._id
  });

  // Determine target state (explicitly sent or toggle)
  let nextCompleted;
  if (req.body.completed === 'true' || req.body.completed === true) {
    nextCompleted = true;
  } else if (req.body.completed === 'false' || req.body.completed === false) {
    nextCompleted = false;
  } else {
    nextCompleted = !(existing && existing.completed);
  }

  await Progress.findOneAndUpdate(
    { user: userId, lesson: lessonDoc._id },
    {
      $set: {
        learningPath: pathDoc._id,
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date() : null
      },
      $setOnInsert: {
        user: userId,
        lesson: lessonDoc._id
      }
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  const curriculum = await getPathCurriculum({
    pathDoc,
    publishedOnly: req.user.role !== 'admin',
    userId
  });

  if (wantsJson) {
    return res.json({
      lessonId: lessonDoc._id.toString(),
      completed: nextCompleted,
      completedLessons: curriculum.completedLessons,
      totalLessons: curriculum.totalLessons,
      progressPercent: curriculum.progressPercent
    });
  }

  req.flash(
    'success',
    nextCompleted
      ? `Marked "${lessonDoc.title}" as completed.`
      : `Marked "${lessonDoc.title}" as incomplete.`
  );
  return res.redirect(`/lessons/${lessonDoc._id}`);
}

module.exports = {
  toggleLessonProgress
};
