const { isValidHttpUrl } = require('./safeUrl');

/**
 * Splits a textarea of newline-separated items into a clean array of non-empty strings.
 */
function parseLineList(input, maxItems = 50, maxLen = 500) {
  if (!input) return [];
  const raw = Array.isArray(input) ? input.join('\n') : String(input);
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter((line) => line.length > 0)
    .slice(0, maxItems)
    .map((line) => line.slice(0, maxLen));
}

/**
 * Parses resources submitted either as parallel arrays (resourceTitles[], resourceUrls[])
 * or newline-separated "Title | https://url" lines.
 */
function parseResources(body) {
  const resources = [];

  if (body.resourceTitles !== undefined || body.resourceUrls !== undefined) {
    const titles = Array.isArray(body.resourceTitles)
      ? body.resourceTitles
      : body.resourceTitles
        ? [body.resourceTitles]
        : [];
    const urls = Array.isArray(body.resourceUrls)
      ? body.resourceUrls
      : body.resourceUrls
        ? [body.resourceUrls]
        : [];

    const max = Math.max(titles.length, urls.length);
    for (let i = 0; i < max && resources.length < 30; i += 1) {
      const title = String(titles[i] || '').trim().slice(0, 120);
      const url = String(urls[i] || '').trim().slice(0, 500);
      if (title && url && isValidHttpUrl(url)) {
        resources.push({ title, url: new URL(url).toString() });
      }
    }
    return resources;
  }

  if (body.resourcesText) {
    const lines = String(body.resourcesText).split(/\r?\n/);
    for (const line of lines) {
      if (resources.length >= 30) break;
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split('|');
      if (parts.length >= 2) {
        const title = parts[0].trim().slice(0, 120);
        const url = parts.slice(1).join('|').trim().slice(0, 500);
        if (title && isValidHttpUrl(url)) {
          resources.push({ title, url: new URL(url).toString() });
        }
      } else if (isValidHttpUrl(trimmed)) {
        const url = new URL(trimmed).toString();
        resources.push({ title: new URL(url).hostname, url });
      }
    }
  }

  return resources;
}

function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function formatRelativeDate(date) {
  if (!date) return '—';
  const d = new Date(date);
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(d);
}

function difficultyBadgeClass(difficulty) {
  switch (difficulty) {
    case 'Beginner':
      return 'badge-green';
    case 'Intermediate':
      return 'badge-amber';
    case 'Advanced':
      return 'badge-red';
    default:
      return 'badge';
  }
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  parseLineList,
  parseResources,
  formatDate,
  formatRelativeDate,
  difficultyBadgeClass,
  escapeRegExp
};
