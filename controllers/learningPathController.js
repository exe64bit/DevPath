const { validationResult } = require('express-validator');
const LearningPath = require('../models/LearningPath');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const { generateUniqueSlug } = require('../utils/slugify');
const { sanitizeExternalUrl } = require('../utils/safeUrl');
const { getPathsWithStats, getPathCurriculum } = require('../utils/progressHelper');
const { formatDate, difficultyBadgeClass } = require('../utils/formatters');

// --- Student Views ---

async function listPublishedPaths(req, res) {
  const difficultyFilter = ['Beginner', 'Intermediate', 'Advanced'].includes(req.query.difficulty)
    ? req.query.difficulty
    : '';
  const searchQuery = String(req.query.q || '').trim().toLowerCase();

  let paths = await getPathsWithStats({
    publishedOnly: true,
    userId: req.user._id
  });

  if (difficultyFilter) {
    paths = paths.filter((p) => p.difficulty === difficultyFilter);
  }
  if (searchQuery) {
    paths = paths.filter(
      (p) =>
        p.title.toLowerCase().includes(searchQuery) ||
        p.description.toLowerCase().includes(searchQuery)
    );
  }

  return res.render('student/paths', {
    title: 'Learning Paths — DevPath',
    activeNav: 'paths',
    paths,
    filters: {
      difficulty: difficultyFilter,
      q: String(req.query.q || '').trim()
    },
    difficultyBadgeClass
  });
}

async function showPublishedPath(req, res) {
  const pathDoc = await LearningPath.findOne({
    slug: req.params.slug,
    published: true
  }).lean();

  if (!pathDoc) {
    return res.status(404).render('errors/error', {
      title: 'Learning Path Not Found',
      statusCode: 404,
      message: 'This learning path does not exist or has not been published yet.'
    });
  }

  const curriculum = await getPathCurriculum({
    pathDoc,
    publishedOnly: true,
    userId: req.user._id
  });

  return res.render('student/pathDetail', {
    title: `${pathDoc.title} — DevPath`,
    activeNav: 'paths',
    pathDoc,
    curriculum,
    difficultyBadgeClass
  });
}

// --- Admin CRUD ---

async function adminListPaths(req, res) {
  const paths = await getPathsWithStats({ publishedOnly: false });

  return res.render('admin/paths/index', {
    title: 'Manage Learning Paths — DevPath Admin',
    activeNav: 'paths',
    paths,
    formatDate,
    difficultyBadgeClass
  });
}

function adminNewPathForm(req, res) {
  return res.render('admin/paths/form', {
    title: 'Create Learning Path — DevPath Admin',
    activeNav: 'paths',
    isEdit: false,
    errors: [],
    formAction: '/admin/paths',
    pathData: {
      title: '',
      description: '',
      thumbnail: '',
      difficulty: 'Beginner',
      estimatedDuration: '',
      published: false
    }
  });
}

async function adminCreatePath(req, res) {
  const errors = validationResult(req);
  const pathData = {
    title: String(req.body.title || '').trim(),
    description: String(req.body.description || '').trim(),
    thumbnail: sanitizeExternalUrl(req.body.thumbnail, ''),
    difficulty: String(req.body.difficulty || 'Beginner'),
    estimatedDuration: String(req.body.estimatedDuration || '').trim() || 'Self-paced',
    published: req.body.published === 'on' || req.body.published === 'true'
  };

  if (!errors.isEmpty()) {
    return res.status(400).render('admin/paths/form', {
      title: 'Create Learning Path — DevPath Admin',
      activeNav: 'paths',
      isEdit: false,
      errors: errors.array().map((e) => e.msg),
      formAction: '/admin/paths',
      pathData
    });
  }

  const slug = await generateUniqueSlug(pathData.title);

  const created = await LearningPath.create({
    ...pathData,
    slug,
    createdBy: req.user._id
  });

  req.flash('success', `Learning path "${created.title}" created successfully.`);
  return res.redirect('/admin/paths');
}

async function adminEditPathForm(req, res) {
  const pathDoc = await LearningPath.findById(req.params.id).lean();
  if (!pathDoc) {
    return res.status(404).render('errors/error', {
      title: 'Learning Path Not Found',
      statusCode: 404,
      message: 'The learning path you tried to edit was not found.'
    });
  }

  return res.render('admin/paths/form', {
    title: `Edit ${pathDoc.title} — DevPath Admin`,
    activeNav: 'paths',
    isEdit: true,
    errors: [],
    formAction: `/admin/paths/${pathDoc._id}`,
    pathData: pathDoc
  });
}

async function adminUpdatePath(req, res) {
  const existing = await LearningPath.findById(req.params.id);
  if (!existing) {
    return res.status(404).render('errors/error', {
      title: 'Learning Path Not Found',
      statusCode: 404,
      message: 'The learning path you tried to update was not found.'
    });
  }

  const errors = validationResult(req);
  const pathData = {
    _id: existing._id,
    title: String(req.body.title || '').trim(),
    description: String(req.body.description || '').trim(),
    thumbnail: sanitizeExternalUrl(req.body.thumbnail, ''),
    difficulty: String(req.body.difficulty || 'Beginner'),
    estimatedDuration: String(req.body.estimatedDuration || '').trim() || 'Self-paced',
    published: req.body.published === 'on' || req.body.published === 'true',
    slug: existing.slug
  };

  if (!errors.isEmpty()) {
    return res.status(400).render('admin/paths/form', {
      title: `Edit ${existing.title} — DevPath Admin`,
      activeNav: 'paths',
      isEdit: true,
      errors: errors.array().map((e) => e.msg),
      formAction: `/admin/paths/${existing._id}`,
      pathData
    });
  }

  if (existing.title !== pathData.title) {
    existing.slug = await generateUniqueSlug(pathData.title, existing._id);
  }
  existing.title = pathData.title;
  existing.description = pathData.description;
  existing.thumbnail = pathData.thumbnail;
  existing.difficulty = pathData.difficulty;
  existing.estimatedDuration = pathData.estimatedDuration;
  existing.published = pathData.published;

  await existing.save();

  req.flash('success', `Learning path "${existing.title}" updated.`);
  return res.redirect('/admin/paths');
}

async function adminTogglePublishPath(req, res) {
  const pathDoc = await LearningPath.findById(req.params.id);
  if (!pathDoc) {
    req.flash('error', 'Learning path not found.');
    return res.redirect('/admin/paths');
  }

  pathDoc.published = !pathDoc.published;
  await pathDoc.save();

  req.flash(
    'success',
    `"${pathDoc.title}" is now ${pathDoc.published ? 'published' : 'unpublished (draft)'}.`
  );
  return res.redirect('/admin/paths');
}

async function adminDeletePath(req, res) {
  const pathDoc = await LearningPath.findById(req.params.id);
  if (!pathDoc) {
    req.flash('error', 'Learning path not found.');
    return res.redirect('/admin/paths');
  }

  const modules = await Module.find({ learningPath: pathDoc._id }).select('_id').lean();
  const moduleIds = modules.map((m) => m._id);

  await Promise.all([
    Lesson.deleteMany({ module: { $in: moduleIds } }),
    Module.deleteMany({ learningPath: pathDoc._id }),
    Progress.deleteMany({ learningPath: pathDoc._id }),
    LearningPath.deleteOne({ _id: pathDoc._id })
  ]);

  req.flash('success', `Deleted learning path "${pathDoc.title}" and all nested content.`);
  return res.redirect('/admin/paths');
}

module.exports = {
  listPublishedPaths,
  showPublishedPath,
  adminListPaths,
  adminNewPathForm,
  adminCreatePath,
  adminEditPathForm,
  adminUpdatePath,
  adminTogglePublishPath,
  adminDeletePath
};
