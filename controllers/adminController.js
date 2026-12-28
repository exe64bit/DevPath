const { validationResult } = require('express-validator');
const User = require('../models/User');
const LearningPath = require('../models/LearningPath');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const { getPathsWithStats } = require('../utils/progressHelper');
const { formatDate, formatRelativeDate, escapeRegExp, difficultyBadgeClass } = require('../utils/formatters');

async function getOverview(req, res) {
  const [
    totalStudents,
    totalPaths,
    publishedPaths,
    totalModules,
    totalLessons,
    totalCompletions,
    recentStudents,
    recentPaths
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    LearningPath.countDocuments(),
    LearningPath.countDocuments({ published: true }),
    Module.countDocuments(),
    Lesson.countDocuments(),
    Progress.countDocuments({ completed: true }),
    User.find({ role: 'student' })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name email createdAt')
      .lean(),
    LearningPath.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('title slug difficulty published createdAt')
      .lean()
  ]);

  return res.render('admin/overview', {
    title: 'Admin Overview — DevPath',
    activeNav: 'overview',
    stats: {
      totalStudents,
      totalPaths,
      publishedPaths,
      totalModules,
      totalLessons,
      totalCompletions
    },
    recentStudents,
    recentPaths,
    formatDate,
    formatRelativeDate,
    difficultyBadgeClass
  });
}

async function listStudents(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = 15;
  const search = String(req.query.q || '').trim();

  const filter = { role: 'student' };
  if (search) {
    const safeRegex = new RegExp(escapeRegExp(search), 'i');
    filter.$or = [{ name: safeRegex }, { email: safeRegex }];
  }

  const [totalStudents, students, totalPublishedLessons] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name email createdAt')
      .lean(),
    Lesson.countDocuments({ published: true })
  ]);

  const studentIds = students.map((s) => s._id);
  const progressStats = studentIds.length
    ? await Progress.aggregate([
        { $match: { user: { $in: studentIds }, completed: true } },
        {
          $group: {
            _id: '$user',
            completedCount: { $sum: 1 },
            lastActive: { $max: '$completedAt' }
          }
        }
      ])
    : [];

  const statsMap = new Map(progressStats.map((s) => [s._id.toString(), s]));

  const enrichedStudents = students.map((student) => {
    const st = statsMap.get(student._id.toString());
    const completedCount = st ? st.completedCount : 0;
    const overallPercent =
      totalPublishedLessons > 0
        ? Math.min(100, Math.round((completedCount / totalPublishedLessons) * 100))
        : 0;
    return {
      ...student,
      completedCount,
      overallPercent,
      lastActive: st ? st.lastActive : null
    };
  });

  const totalPages = Math.max(1, Math.ceil(totalStudents / limit));

  return res.render('admin/students/index', {
    title: 'Students — DevPath Admin',
    activeNav: 'students',
    students: enrichedStudents,
    totalStudents,
    totalPublishedLessons,
    search,
    pagination: {
      page,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages
    },
    formatDate,
    formatRelativeDate
  });
}

async function showStudentProgress(req, res) {
  const student = await User.findOne({ _id: req.params.id, role: 'student' })
    .select('name email role createdAt')
    .lean();

  if (!student) {
    return res.status(404).render('errors/error', {
      title: 'Student Not Found',
      statusCode: 404,
      message: 'The requested student account could not be found.'
    });
  }

  const [paths, recentCompletions] = await Promise.all([
    getPathsWithStats({ publishedOnly: false, userId: student._id }),
    Progress.find({ user: student._id, completed: true })
      .sort({ completedAt: -1 })
      .limit(15)
      .populate({
        path: 'lesson',
        select: 'title duration module',
        populate: { path: 'module', select: 'title' }
      })
      .populate('learningPath', 'title slug')
      .lean()
  ]);

  const totalCompleted = paths.reduce((sum, p) => sum + p.completedLessons, 0);
  const totalLessons = paths.reduce((sum, p) => sum + p.totalLessons, 0);
  const overallPercent = totalLessons > 0 ? Math.round((totalCompleted / totalLessons) * 100) : 0;

  return res.render('admin/students/progress', {
    title: `${student.name} Progress — DevPath Admin`,
    activeNav: 'progress',
    student,
    paths,
    recentCompletions: recentCompletions.filter((c) => c.lesson && c.learningPath),
    summary: {
      totalCompleted,
      totalLessons,
      overallPercent,
      startedPaths: paths.filter((p) => p.started).length
    },
    formatDate,
    formatRelativeDate,
    difficultyBadgeClass
  });
}

async function listAllProgress(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = 15;

  const [totalStudents, students, allPaths, recentActivity] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.find({ role: 'student' })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name email createdAt')
      .lean(),
    getPathsWithStats({ publishedOnly: true }),
    Progress.find({ completed: true })
      .sort({ completedAt: -1 })
      .limit(10)
      .populate('user', 'name email')
      .populate('lesson', 'title')
      .populate('learningPath', 'title')
      .lean()
  ]);

  const studentIds = students.map((s) => s._id);
  const perStudentPathProgress = studentIds.length
    ? await Progress.aggregate([
        { $match: { user: { $in: studentIds }, completed: true } },
        {
          $group: {
            _id: { user: '$user', learningPath: '$learningPath' },
            count: { $sum: 1 },
            lastAt: { $max: '$completedAt' }
          }
        }
      ])
    : [];

  const rows = students.map((student) => {
    const entries = perStudentPathProgress.filter(
      (e) => e._id.user.toString() === student._id.toString()
    );
    const totalCompleted = entries.reduce((s, e) => s + e.count, 0);
    const lastAt = entries.reduce((latest, e) => {
      if (!latest) return e.lastAt;
      return e.lastAt > latest ? e.lastAt : latest;
    }, null);

    const pathBreakdown = allPaths.map((p) => {
      const match = entries.find((e) => e._id.learningPath.toString() === p._id.toString());
      const done = match ? match.count : 0;
      const pct = p.totalLessons > 0 ? Math.min(100, Math.round((done / p.totalLessons) * 100)) : 0;
      return {
        pathId: p._id,
        title: p.title,
        done,
        total: p.totalLessons,
        pct
      };
    });

    return {
      ...student,
      totalCompleted,
      lastAt,
      pathBreakdown
    };
  });

  const totalPages = Math.max(1, Math.ceil(totalStudents / limit));

  return res.render('admin/progress/index', {
    title: 'Student Progress — DevPath Admin',
    activeNav: 'progress',
    rows,
    allPaths,
    recentActivity: recentActivity.filter((a) => a.user && a.lesson && a.learningPath),
    pagination: {
      page,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages
    },
    formatDate,
    formatRelativeDate
  });
}

function getSettings(req, res) {
  return res.render('admin/settings', {
    title: 'Settings — DevPath Admin',
    activeNav: 'settings',
    errors: [],
    nodeEnv: process.env.NODE_ENV || 'development'
  });
}

async function updatePassword(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).render('admin/settings', {
      title: 'Settings — DevPath Admin',
      activeNav: 'settings',
      errors: errors.array().map((e) => e.msg),
      nodeEnv: process.env.NODE_ENV || 'development'
    });
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    req.flash('error', 'Account not found.');
    return res.redirect('/admin/settings');
  }

  const match = await user.comparePassword(String(req.body.currentPassword || ''));
  if (!match) {
    return res.status(400).render('admin/settings', {
      title: 'Settings — DevPath Admin',
      activeNav: 'settings',
      errors: ['Current password is incorrect.'],
      nodeEnv: process.env.NODE_ENV || 'development'
    });
  }

  user.password = String(req.body.newPassword || '');
  await user.save();

  req.flash('success', 'Your password has been updated.');
  return res.redirect('/admin/settings');
}

module.exports = {
  getOverview,
  listStudents,
  showStudentProgress,
  listAllProgress,
  getSettings,
  updatePassword
};
