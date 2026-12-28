const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const LearningPath = require('../models/LearningPath');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');

async function adminListModules(req, res) {
  const selectedPathId =
    req.query.path && mongoose.isValidObjectId(req.query.path) ? req.query.path : '';

  const paths = await LearningPath.find().sort({ title: 1 }).lean();
  const moduleFilter = selectedPathId ? { learningPath: selectedPathId } : {};

  const modules = await Module.find(moduleFilter)
    .populate('learningPath', 'title slug published')
    .sort({ learningPath: 1, order: 1, createdAt: 1 })
    .lean();

  const moduleIds = modules.map((m) => m._id);
  const lessonCounts = moduleIds.length
    ? await Lesson.aggregate([
        { $match: { module: { $in: moduleIds } } },
        { $group: { _id: '$module', count: { $sum: 1 } } }
      ])
    : [];

  const countMap = new Map(lessonCounts.map((c) => [c._id.toString(), c.count]));
  const enrichedModules = modules.map((m) => ({
    ...m,
    lessonCount: countMap.get(m._id.toString()) || 0
  }));

  return res.render('admin/modules/index', {
    title: 'Manage Modules — DevPath Admin',
    activeNav: 'modules',
    paths,
    modules: enrichedModules,
    selectedPathId
  });
}

async function adminNewModuleForm(req, res) {
  const paths = await LearningPath.find().sort({ title: 1 }).lean();
  const preselectedPath =
    req.query.path && mongoose.isValidObjectId(req.query.path)
      ? req.query.path
      : paths[0]
        ? paths[0]._id.toString()
        : '';

  let nextOrder = 1;
  if (preselectedPath) {
    const lastMod = await Module.findOne({ learningPath: preselectedPath })
      .sort({ order: -1 })
      .select('order')
      .lean();
    nextOrder = lastMod ? lastMod.order + 1 : 1;
  }

  return res.render('admin/modules/form', {
    title: 'Create Module — DevPath Admin',
    activeNav: 'modules',
    isEdit: false,
    errors: [],
    paths,
    formAction: '/admin/modules',
    moduleData: {
      learningPath: preselectedPath,
      title: '',
      description: '',
      order: nextOrder
    }
  });
}

async function adminCreateModule(req, res) {
  const errors = validationResult(req);
  const paths = await LearningPath.find().sort({ title: 1 }).lean();
  const moduleData = {
    learningPath: String(req.body.learningPath || ''),
    title: String(req.body.title || '').trim(),
    description: String(req.body.description || '').trim(),
    order: req.body.order !== undefined && req.body.order !== '' ? Number(req.body.order) : null
  };

  if (!errors.isEmpty()) {
    return res.status(400).render('admin/modules/form', {
      title: 'Create Module — DevPath Admin',
      activeNav: 'modules',
      isEdit: false,
      errors: errors.array().map((e) => e.msg),
      paths,
      formAction: '/admin/modules',
      moduleData: { ...moduleData, order: moduleData.order ?? 1 }
    });
  }

  const parentPath = await LearningPath.findById(moduleData.learningPath).lean();
  if (!parentPath) {
    return res.status(400).render('admin/modules/form', {
      title: 'Create Module — DevPath Admin',
      activeNav: 'modules',
      isEdit: false,
      errors: ['Selected learning path does not exist.'],
      paths,
      formAction: '/admin/modules',
      moduleData: { ...moduleData, order: moduleData.order ?? 1 }
    });
  }

  let orderValue = moduleData.order;
  if (orderValue === null || Number.isNaN(orderValue)) {
    const lastMod = await Module.findOne({ learningPath: parentPath._id })
      .sort({ order: -1 })
      .select('order')
      .lean();
    orderValue = lastMod ? lastMod.order + 1 : 1;
  }

  const created = await Module.create({
    learningPath: parentPath._id,
    title: moduleData.title,
    description: moduleData.description,
    order: orderValue
  });

  req.flash('success', `Module "${created.title}" added to "${parentPath.title}".`);
  return res.redirect(`/admin/modules?path=${parentPath._id}`);
}

async function adminEditModuleForm(req, res) {
  const [mod, paths] = await Promise.all([
    Module.findById(req.params.id).lean(),
    LearningPath.find().sort({ title: 1 }).lean()
  ]);

  if (!mod) {
    return res.status(404).render('errors/error', {
      title: 'Module Not Found',
      statusCode: 404,
      message: 'The requested module could not be found.'
    });
  }

  return res.render('admin/modules/form', {
    title: `Edit ${mod.title} — DevPath Admin`,
    activeNav: 'modules',
    isEdit: true,
    errors: [],
    paths,
    formAction: `/admin/modules/${mod._id}`,
    moduleData: {
      ...mod,
      learningPath: mod.learningPath.toString()
    }
  });
}

async function adminUpdateModule(req, res) {
  const existing = await Module.findById(req.params.id);
  if (!existing) {
    return res.status(404).render('errors/error', {
      title: 'Module Not Found',
      statusCode: 404,
      message: 'The requested module could not be found.'
    });
  }

  const errors = validationResult(req);
  const paths = await LearningPath.find().sort({ title: 1 }).lean();
  const moduleData = {
    _id: existing._id,
    learningPath: String(req.body.learningPath || ''),
    title: String(req.body.title || '').trim(),
    description: String(req.body.description || '').trim(),
    order: req.body.order !== undefined && req.body.order !== '' ? Number(req.body.order) : existing.order
  };

  if (!errors.isEmpty()) {
    return res.status(400).render('admin/modules/form', {
      title: `Edit ${existing.title} — DevPath Admin`,
      activeNav: 'modules',
      isEdit: true,
      errors: errors.array().map((e) => e.msg),
      paths,
      formAction: `/admin/modules/${existing._id}`,
      moduleData
    });
  }

  const parentPath = await LearningPath.findById(moduleData.learningPath).lean();
  if (!parentPath) {
    return res.status(400).render('admin/modules/form', {
      title: `Edit ${existing.title} — DevPath Admin`,
      activeNav: 'modules',
      isEdit: true,
      errors: ['Selected learning path does not exist.'],
      paths,
      formAction: `/admin/modules/${existing._id}`,
      moduleData
    });
  }

  existing.learningPath = parentPath._id;
  existing.title = moduleData.title;
  existing.description = moduleData.description;
  existing.order = moduleData.order;
  await existing.save();

  req.flash('success', `Module "${existing.title}" updated.`);
  return res.redirect(`/admin/modules?path=${parentPath._id}`);
}

async function adminReorderModule(req, res) {
  const direction = req.body.direction === 'up' ? 'up' : 'down';
  const mod = await Module.findById(req.params.id);
  if (!mod) {
    req.flash('error', 'Module not found.');
    return res.redirect('/admin/modules');
  }

  const siblings = await Module.find({ learningPath: mod.learningPath }).sort({
    order: 1,
    createdAt: 1
  });

  const idx = siblings.findIndex((s) => s._id.toString() === mod._id.toString());
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;

  if (idx >= 0 && swapIdx >= 0 && swapIdx < siblings.length) {
    const temp = siblings[idx];
    siblings[idx] = siblings[swapIdx];
    siblings[swapIdx] = temp;

    await Promise.all(
      siblings.map((item, i) =>
        Module.updateOne({ _id: item._id }, { $set: { order: i + 1 } })
      )
    );
    req.flash('success', 'Module order updated.');
  }

  return res.redirect(`/admin/modules?path=${mod.learningPath}`);
}

async function adminDeleteModule(req, res) {
  const mod = await Module.findById(req.params.id);
  if (!mod) {
    req.flash('error', 'Module not found.');
    return res.redirect('/admin/modules');
  }

  const lessons = await Lesson.find({ module: mod._id }).select('_id').lean();
  const lessonIds = lessons.map((l) => l._id);

  await Promise.all([
    Progress.deleteMany({ lesson: { $in: lessonIds } }),
    Lesson.deleteMany({ module: mod._id }),
    Module.deleteOne({ _id: mod._id })
  ]);

  req.flash('success', `Deleted module "${mod.title}" and its lessons.`);
  return res.redirect(`/admin/modules?path=${mod.learningPath}`);
}

module.exports = {
  adminListModules,
  adminNewModuleForm,
  adminCreateModule,
  adminEditModuleForm,
  adminUpdateModule,
  adminReorderModule,
  adminDeleteModule
};
