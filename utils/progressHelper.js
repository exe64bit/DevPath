const LearningPath = require('../models/LearningPath');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');

/**
 * Returns structured stats for all learning paths (or published only),
 * optionally scoped with a student's completion progress.
 */
async function getPathsWithStats({ publishedOnly = true, userId = null } = {}) {
  const pathFilter = publishedOnly ? { published: true } : {};
  const paths = await LearningPath.find(pathFilter)
    .sort({ createdAt: -1 })
    .lean();

  if (paths.length === 0) {
    return [];
  }

  const pathIds = paths.map((p) => p._id);
  const modules = await Module.find({ learningPath: { $in: pathIds } })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const moduleIds = modules.map((m) => m._id);
  const lessonFilter = { module: { $in: moduleIds } };
  if (publishedOnly) {
    lessonFilter.published = true;
  }
  const lessons = moduleIds.length
    ? await Lesson.find(lessonFilter)
        .select('_id module title duration order published')
        .sort({ order: 1, createdAt: 1 })
        .lean()
    : [];

  let completedLessonSet = new Set();
  if (userId) {
    const progressDocs = await Progress.find({
      user: userId,
      learningPath: { $in: pathIds },
      completed: true
    })
      .select('lesson')
      .lean();
    completedLessonSet = new Set(progressDocs.map((p) => p.lesson.toString()));
  }

  const modulesByPath = new Map();
  for (const mod of modules) {
    const key = mod.learningPath.toString();
    if (!modulesByPath.has(key)) modulesByPath.set(key, []);
    modulesByPath.get(key).push(mod);
  }

  const lessonsByModule = new Map();
  for (const lesson of lessons) {
    const key = lesson.module.toString();
    if (!lessonsByModule.has(key)) lessonsByModule.set(key, []);
    lessonsByModule.get(key).push(lesson);
  }

  return paths.map((pathDoc) => {
    const key = pathDoc._id.toString();
    const pathModules = modulesByPath.get(key) || [];
    const orderedLessons = [];
    for (const mod of pathModules) {
      const modLessons = lessonsByModule.get(mod._id.toString()) || [];
      for (const l of modLessons) {
        orderedLessons.push({ ...l, moduleTitle: mod.title });
      }
    }

    const totalLessons = orderedLessons.length;
    const completedLessons = orderedLessons.filter((l) =>
      completedLessonSet.has(l._id.toString())
    ).length;
    const progressPercent =
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

    const nextLesson =
      orderedLessons.find((l) => !completedLessonSet.has(l._id.toString())) ||
      orderedLessons[0] ||
      null;

    return {
      ...pathDoc,
      totalModules: pathModules.length,
      totalLessons,
      completedLessons,
      progressPercent,
      nextLesson,
      started: completedLessons > 0,
      completedAll: totalLessons > 0 && completedLessons === totalLessons
    };
  });
}

/**
 * Loads a single learning path with ordered modules, ordered lessons,
 * flattened lesson sequence, and optional student completion status.
 */
async function getPathCurriculum({ pathDoc, publishedOnly = true, userId = null }) {
  const modules = await Module.find({ learningPath: pathDoc._id })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const moduleIds = modules.map((m) => m._id);
  const lessonFilter = { module: { $in: moduleIds } };
  if (publishedOnly) {
    lessonFilter.published = true;
  }

  const lessons = moduleIds.length
    ? await Lesson.find(lessonFilter)
        .sort({ order: 1, createdAt: 1 })
        .lean()
    : [];

  let completedLessonSet = new Set();
  if (userId) {
    const progressDocs = await Progress.find({
      user: userId,
      learningPath: pathDoc._id,
      completed: true
    })
      .select('lesson')
      .lean();
    completedLessonSet = new Set(progressDocs.map((p) => p.lesson.toString()));
  }

  const lessonsByModule = new Map();
  for (const lesson of lessons) {
    const key = lesson.module.toString();
    if (!lessonsByModule.has(key)) lessonsByModule.set(key, []);
    lessonsByModule.get(key).push({
      ...lesson,
      completed: completedLessonSet.has(lesson._id.toString())
    });
  }

  const structuredModules = modules.map((mod) => {
    const modLessons = lessonsByModule.get(mod._id.toString()) || [];
    const modCompleted = modLessons.filter((l) => l.completed).length;
    return {
      ...mod,
      lessons: modLessons,
      totalLessons: modLessons.length,
      completedLessons: modCompleted
    };
  });

  const flatLessons = [];
  for (const mod of structuredModules) {
    for (const lesson of mod.lessons) {
      flatLessons.push({
        ...lesson,
        moduleId: mod._id,
        moduleTitle: mod.title
      });
    }
  }

  const totalLessons = flatLessons.length;
  const completedLessons = flatLessons.filter((l) => l.completed).length;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const nextLesson =
    flatLessons.find((l) => !l.completed) || flatLessons[0] || null;

  return {
    modules: structuredModules,
    flatLessons,
    totalModules: structuredModules.length,
    totalLessons,
    completedLessons,
    progressPercent,
    nextLesson,
    completedLessonSet
  };
}

module.exports = {
  getPathsWithStats,
  getPathCurriculum
};
