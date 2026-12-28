const LearningPath = require('../models/LearningPath');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const { getPathsWithStats } = require('../utils/progressHelper');
const { formatDate, formatRelativeDate, difficultyBadgeClass } = require('../utils/formatters');

async function getLanding(req, res) {
  const [featuredPaths, totalPaths, totalLessons] = await Promise.all([
    getPathsWithStats({ publishedOnly: true }),
    LearningPath.countDocuments({ published: true }),
    Lesson.countDocuments({ published: true })
  ]);

  return res.render('public/landing', {
    title: 'DevPath — Curated Developer Learning Platform',
    featuredPaths: featuredPaths.slice(0, 3),
    stats: {
      totalPaths,
      totalLessons
    },
    difficultyBadgeClass
  });
}

async function getAbout(req, res) {
  return res.render('public/about', {
    title: 'About — DevPath'
  });
}

async function getStudentDashboard(req, res) {
  const userId = req.user._id;

  const [paths, recentProgressDocs] = await Promise.all([
    getPathsWithStats({ publishedOnly: true, userId }),
    Progress.find({ user: userId, completed: true })
      .sort({ completedAt: -1 })
      .limit(6)
      .populate({
        path: 'lesson',
        select: 'title duration module published',
        populate: { path: 'module', select: 'title' }
      })
      .populate('learningPath', 'title slug published')
      .lean()
  ]);

  const enrolledPaths = paths.filter((p) => p.started);
  const totalCompletedLessons = paths.reduce((sum, p) => sum + p.completedLessons, 0);
  const totalAvailableLessons = paths.reduce((sum, p) => sum + p.totalLessons, 0);
  const overallProgress =
    totalAvailableLessons > 0
      ? Math.round((totalCompletedLessons / totalAvailableLessons) * 100)
      : 0;

  // Continue learning: prefer most recently started incomplete path, else first available path with lessons
  const activeIncompletePaths = enrolledPaths
    .filter((p) => !p.completedAll && p.nextLesson)
    .sort((a, b) => b.progressPercent - a.progressPercent);

  const continueLearning =
    activeIncompletePaths[0] || paths.find((p) => p.nextLesson && !p.completedAll) || null;

  const recentCompleted = recentProgressDocs
    .filter((doc) => doc.lesson && doc.learningPath && doc.learningPath.published && doc.lesson.published)
    .map((doc) => ({
      lessonId: doc.lesson._id,
      lessonTitle: doc.lesson.title,
      moduleTitle: doc.lesson.module ? doc.lesson.module.title : '',
      pathTitle: doc.learningPath.title,
      pathSlug: doc.learningPath.slug,
      completedAt: doc.completedAt,
      relativeDate: formatRelativeDate(doc.completedAt),
      formattedDate: formatDate(doc.completedAt)
    }));

  const totalModulesCount = await Module.countDocuments({
    learningPath: { $in: paths.map((p) => p._id) }
  });

  return res.render('student/dashboard', {
    title: 'Dashboard — DevPath',
    activeNav: 'dashboard',
    summary: {
      enrolledCount: enrolledPaths.length,
      completedLessons: totalCompletedLessons,
      totalLessons: totalAvailableLessons,
      overallProgress,
      totalPaths: paths.length,
      totalModules: totalModulesCount
    },
    continueLearning,
    paths,
    recentCompleted,
    difficultyBadgeClass
  });
}

module.exports = {
  getLanding,
  getAbout,
  getStudentDashboard
};
