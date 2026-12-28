const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const LearningPath = require('../models/LearningPath');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const { getSafeYouTubeEmbedUrl, sanitizeExternalUrl } = require('../utils/safeUrl');
const { parseLineList, parseResources, difficultyBadgeClass } = require('../utils/formatters');
const { getPathCurriculum } = require('../utils/progressHelper');

// --- Student Lesson Player ---

async function showLesson(req, res) {
  const lessonDoc = await Lesson.findById(req.params.id)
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
    return res.status(404).render('errors/error', {
      title: 'Lesson Not Found',
      statusCode: 404,
      message: 'This lesson does not exist or is not currently published.'
    });
  }

  const pathDoc = lessonDoc.module.learningPath;
  const curriculum = await getPathCurriculum({
    pathDoc,
    publishedOnly: req.user.role !== 'admin',
    userId: req.user._id
  });

  const currentIdx = curriculum.flatLessons.findIndex(
    (l) => l._id.toString() === lessonDoc._id.toString()
  );

  const prevLesson = currentIdx > 0 ? curriculum.flatLessons[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < curriculum.flatLessons.length - 1
      ? curriculum.flatLessons[currentIdx + 1]
      : null;

  const isCompleted = curriculum.completedLessonSet.has(lessonDoc._id.toString());
  const embedUrl = getSafeYouTubeEmbedUrl(lessonDoc.youtubeUrl);

  const safeResources = (lessonDoc.resources || [])
    .map((r) => ({
      title: r.title,
      url: sanitizeExternalUrl(r.url, '')
    }))
    .filter((r) => Boolean(r.url));

  return res.render('student/lesson', {
    title: `${lessonDoc.title} — ${pathDoc.title} — DevPath`,
    activeNav: 'paths',
    pathDoc,
    moduleDoc: lessonDoc.module,
    lessonDoc: {
      ...lessonDoc,
      resources: safeResources
    },
    embedUrl,
    isCompleted,
    curriculum,
    currentIdx: currentIdx >= 0 ? currentIdx + 1 : 1,
    prevLesson,
    nextLesson,
    difficultyBadgeClass
  });
}

// --- Admin Lesson CRUD ---

async function adminListLessons(req, res) {
  const selectedModuleId =
    req.query.module && mongoose.isValidObjectId(req.query.module) ? req.query.module : '';
  const selectedPathId =
    req.query.path && mongoose.isValidObjectId(req.query.path) ? req.query.path : '';

  const [paths, allModules] = await Promise.all([
    LearningPath.find().sort({ title: 1 }).lean(),
    Module.find().populate('learningPath', 'title').sort({ order: 1, createdAt: 1 }).lean()
  ]);

  let filteredModuleIds = null;
  if (selectedModuleId) {
    filteredModuleIds = [selectedModuleId];
  } else if (selectedPathId) {
    filteredModuleIds = allModules
      .filter((m) => m.learningPath && m.learningPath._id.toString() === selectedPathId)
      .map((m) => m._id);
  }

  const lessonFilter = filteredModuleIds ? { module: { $in: filteredModuleIds } } : {};
  const lessons = await Lesson.find(lessonFilter)
    .populate({
      path: 'module',
      select: 'title order learningPath',
      populate: { path: 'learningPath', select: 'title slug published' }
    })
    .sort({ module: 1, order: 1, createdAt: 1 })
    .lean();

  const modulesForFilter = selectedPathId
    ? allModules.filter((m) => m.learningPath && m.learningPath._id.toString() === selectedPathId)
    : allModules;

  return res.render('admin/lessons/index', {
    title: 'Manage Lessons — DevPath Admin',
    activeNav: 'lessons',
    paths,
    modules: modulesForFilter,
    lessons,
    selectedPathId,
    selectedModuleId
  });
}

async function adminNewLessonForm(req, res) {
  const modules = await Module.find()
    .populate('learningPath', 'title')
    .sort({ learningPath: 1, order: 1, createdAt: 1 })
    .lean();

  const preselectedModule =
    req.query.module && mongoose.isValidObjectId(req.query.module)
      ? req.query.module
      : modules[0]
        ? modules[0]._id.toString()
        : '';

  let nextOrder = 1;
  if (preselectedModule) {
    const lastLesson = await Lesson.findOne({ module: preselectedModule })
      .sort({ order: -1 })
      .select('order')
      .lean();
    nextOrder = lastLesson ? lastLesson.order + 1 : 1;
  }

  return res.render('admin/lessons/form', {
    title: 'Create Lesson — DevPath Admin',
    activeNav: 'lessons',
    isEdit: false,
    errors: [],
    modules,
    formAction: '/admin/lessons',
    lessonData: {
      module: preselectedModule,
      title: '',
      youtubeUrl: '',
      duration: '',
      description: '',
      learningObjectivesText: '',
      assignmentsText: '',
      resources: [],
      order: nextOrder,
      published: true
    }
  });
}

async function adminCreateLesson(req, res) {
  const errors = validationResult(req);
  const modules = await Module.find()
    .populate('learningPath', 'title')
    .sort({ learningPath: 1, order: 1, createdAt: 1 })
    .lean();

  const learningObjectives = parseLineList(req.body.learningObjectivesText);
  const assignments = parseLineList(req.body.assignmentsText);
  const resources = parseResources(req.body);

  const lessonData = {
    module: String(req.body.module || ''),
    title: String(req.body.title || '').trim(),
    youtubeUrl: String(req.body.youtubeUrl || '').trim(),
    duration: String(req.body.duration || '').trim(),
    description: String(req.body.description || '').trim(),
    learningObjectivesText: String(req.body.learningObjectivesText || ''),
    assignmentsText: String(req.body.assignmentsText || ''),
    resources,
    order: req.body.order !== undefined && req.body.order !== '' ? Number(req.body.order) : null,
    published: req.body.published === 'on' || req.body.published === 'true'
  };

  if (!errors.isEmpty()) {
    return res.status(400).render('admin/lessons/form', {
      title: 'Create Lesson — DevPath Admin',
      activeNav: 'lessons',
      isEdit: false,
      errors: errors.array().map((e) => e.msg),
      modules,
      formAction: '/admin/lessons',
      lessonData: { ...lessonData, order: lessonData.order ?? 1 }
    });
  }

  const parentModule = await Module.findById(lessonData.module).lean();
  if (!parentModule) {
    return res.status(400).render('admin/lessons/form', {
      title: 'Create Lesson — DevPath Admin',
      activeNav: 'lessons',
      isEdit: false,
      errors: ['Selected module does not exist.'],
      modules,
      formAction: '/admin/lessons',
      lessonData: { ...lessonData, order: lessonData.order ?? 1 }
    });
  }

  let orderValue = lessonData.order;
  if (orderValue === null || Number.isNaN(orderValue)) {
    const lastLesson = await Lesson.findOne({ module: parentModule._id })
      .sort({ order: -1 })
      .select('order')
      .lean();
    orderValue = lastLesson ? lastLesson.order + 1 : 1;
  }

  const created = await Lesson.create({
    module: parentModule._id,
    title: lessonData.title,
    youtubeUrl: lessonData.youtubeUrl,
    duration: lessonData.duration,
    description: lessonData.description,
    learningObjectives,
    resources,
    assignments,
    order: orderValue,
    published: lessonData.published
  });

  req.flash('success', `Lesson "${created.title}" created successfully.`);
  return res.redirect(`/admin/lessons?module=${parentModule._id}`);
}

async function adminEditLessonForm(req, res) {
  const [lessonDoc, modules] = await Promise.all([
    Lesson.findById(req.params.id).lean(),
    Module.find()
      .populate('learningPath', 'title')
      .sort({ learningPath: 1, order: 1, createdAt: 1 })
      .lean()
  ]);

  if (!lessonDoc) {
    return res.status(404).render('errors/error', {
      title: 'Lesson Not Found',
      statusCode: 404,
      message: 'The requested lesson could not be found.'
    });
  }

  return res.render('admin/lessons/form', {
    title: `Edit ${lessonDoc.title} — DevPath Admin`,
    activeNav: 'lessons',
    isEdit: true,
    errors: [],
    modules,
    formAction: `/admin/lessons/${lessonDoc._id}`,
    lessonData: {
      ...lessonDoc,
      module: lessonDoc.module.toString(),
      learningObjectivesText: (lessonDoc.learningObjectives || []).join('\n'),
      assignmentsText: (lessonDoc.assignments || []).join('\n'),
      resources: lessonDoc.resources || []
    }
  });
}

async function adminUpdateLesson(req, res) {
  const existing = await Lesson.findById(req.params.id);
  if (!existing) {
    return res.status(404).render('errors/error', {
      title: 'Lesson Not Found',
      statusCode: 404,
      message: 'The requested lesson could not be found.'
    });
  }

  const errors = validationResult(req);
  const modules = await Module.find()
    .populate('learningPath', 'title')
    .sort({ learningPath: 1, order: 1, createdAt: 1 })
    .lean();

  const learningObjectives = parseLineList(req.body.learningObjectivesText);
  const assignments = parseLineList(req.body.assignmentsText);
  const resources = parseResources(req.body);

  const lessonData = {
    _id: existing._id,
    module: String(req.body.module || ''),
    title: String(req.body.title || '').trim(),
    youtubeUrl: String(req.body.youtubeUrl || '').trim(),
    duration: String(req.body.duration || '').trim(),
    description: String(req.body.description || '').trim(),
    learningObjectivesText: String(req.body.learningObjectivesText || ''),
    assignmentsText: String(req.body.assignmentsText || ''),
    resources,
    order: req.body.order !== undefined && req.body.order !== '' ? Number(req.body.order) : existing.order,
    published: req.body.published === 'on' || req.body.published === 'true'
  };

  if (!errors.isEmpty()) {
    return res.status(400).render('admin/lessons/form', {
      title: `Edit ${existing.title} — DevPath Admin`,
      activeNav: 'lessons',
      isEdit: true,
      errors: errors.array().map((e) => e.msg),
      modules,
      formAction: `/admin/lessons/${existing._id}`,
      lessonData
    });
  }

  const parentModule = await Module.findById(lessonData.module).lean();
  if (!parentModule) {
    return res.status(400).render('admin/lessons/form', {
      title: `Edit ${existing.title} — DevPath Admin`,
      activeNav: 'lessons',
      isEdit: true,
      errors: ['Selected module does not exist.'],
      modules,
      formAction: `/admin/lessons/${existing._id}`,
      lessonData
    });
  }

  const moduleChanged = existing.module.toString() !== parentModule._id.toString();

  existing.module = parentModule._id;
  existing.title = lessonData.title;
  existing.youtubeUrl = lessonData.youtubeUrl;
  existing.duration = lessonData.duration;
  existing.description = lessonData.description;
  existing.learningObjectives = learningObjectives;
  existing.resources = resources;
  existing.assignments = assignments;
  existing.order = lessonData.order;
  existing.published = lessonData.published;
  await existing.save();

  // Keep denormalized learningPath on Progress records consistent if moved across paths
  if (moduleChanged) {
    await Progress.updateMany(
      { lesson: existing._id },
      { $set: { learningPath: parentModule.learningPath } }
    );
  }

  req.flash('success', `Lesson "${existing.title}" updated.`);
  return res.redirect(`/admin/lessons?module=${parentModule._id}`);
}

async function adminTogglePublishLesson(req, res) {
  const lessonDoc = await Lesson.findById(req.params.id);
  if (!lessonDoc) {
    req.flash('error', 'Lesson not found.');
    return res.redirect('/admin/lessons');
  }

  lessonDoc.published = !lessonDoc.published;
  await lessonDoc.save();

  req.flash(
    'success',
    `Lesson "${lessonDoc.title}" is now ${lessonDoc.published ? 'published' : 'unpublished'}.`
  );
  return res.redirect(`/admin/lessons?module=${lessonDoc.module}`);
}

async function adminReorderLesson(req, res) {
  const direction = req.body.direction === 'up' ? 'up' : 'down';
  const lessonDoc = await Lesson.findById(req.params.id);
  if (!lessonDoc) {
    req.flash('error', 'Lesson not found.');
    return res.redirect('/admin/lessons');
  }

  const siblings = await Lesson.find({ module: lessonDoc.module }).sort({
    order: 1,
    createdAt: 1
  });

  const idx = siblings.findIndex((s) => s._id.toString() === lessonDoc._id.toString());
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;

  if (idx >= 0 && swapIdx >= 0 && swapIdx < siblings.length) {
    const temp = siblings[idx];
    siblings[idx] = siblings[swapIdx];
    siblings[swapIdx] = temp;

    await Promise.all(
      siblings.map((item, i) =>
        Lesson.updateOne({ _id: item._id }, { $set: { order: i + 1 } })
      )
    );
    req.flash('success', 'Lesson order updated.');
  }

  return res.redirect(`/admin/lessons?module=${lessonDoc.module}`);
}

async function adminDeleteLesson(req, res) {
  const lessonDoc = await Lesson.findById(req.params.id);
  if (!lessonDoc) {
    req.flash('error', 'Lesson not found.');
    return res.redirect('/admin/lessons');
  }

  await Promise.all([
    Progress.deleteMany({ lesson: lessonDoc._id }),
    Lesson.deleteOne({ _id: lessonDoc._id })
  ]);

  req.flash('success', `Deleted lesson "${lessonDoc.title}".`);
  return res.redirect(`/admin/lessons?module=${lessonDoc.module}`);
}

module.exports = {
  showLesson,
  adminListLessons,
  adminNewLessonForm,
  adminCreateLesson,
  adminEditLessonForm,
  adminUpdateLesson,
  adminTogglePublishLesson,
  adminReorderLesson,
  adminDeleteLesson
};
