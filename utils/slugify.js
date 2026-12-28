const LearningPath = require('../models/LearningPath');

function toSlug(text) {
  const base = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return base || 'learning-path';
}

async function generateUniqueSlug(title, excludeId = null) {
  const base = toSlug(title);
  let candidate = base;
  let suffix = 1;

  while (true) {
    const query = { slug: candidate };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }
    const exists = await LearningPath.exists(query);
    if (!exists) {
      return candidate;
    }
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
}

module.exports = {
  toSlug,
  generateUniqueSlug
};
