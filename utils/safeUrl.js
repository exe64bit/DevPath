const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extracts a strict 11-character YouTube video ID from supported URL formats.
 * Returns null if the URL is not a valid YouTube URL.
 */
function extractYouTubeId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  let videoId = null;

  if (host === 'youtu.be') {
    videoId = parsed.pathname.slice(1).split('/')[0];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v');
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2];
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2];
    } else if (parsed.pathname.startsWith('/live/')) {
      videoId = parsed.pathname.split('/')[2];
    }
  }

  if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
    return null;
  }

  return videoId;
}

/**
 * Returns a safe privacy-enhanced YouTube embed URL or null.
 */
function getSafeYouTubeEmbedUrl(rawUrl) {
  const id = extractYouTubeId(rawUrl);
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;
}

/**
 * Returns a YouTube thumbnail URL derived from the video ID or null.
 */
function getYouTubeThumbnailUrl(rawUrl) {
  const id = extractYouTubeId(rawUrl);
  if (!id) return null;
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/**
 * Checks whether a string is a valid http:// or https:// URL.
 * Blocks javascript:, data:, vbscript:, file:, etc.
 */
function isValidHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Returns a safe http/https URL string or fallback.
 */
function sanitizeExternalUrl(rawUrl, fallback = '') {
  if (!isValidHttpUrl(rawUrl)) return fallback;
  return new URL(rawUrl.trim()).toString();
}

/**
 * Validates that a redirect target is a safe relative internal path.
 */
function getSafeRedirectPath(target, fallback = '/dashboard') {
  if (!target || typeof target !== 'string') return fallback;
  if (!target.startsWith('/') || target.startsWith('//') || target.includes('\\')) {
    return fallback;
  }
  return target;
}

module.exports = {
  extractYouTubeId,
  getSafeYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  isValidHttpUrl,
  sanitizeExternalUrl,
  getSafeRedirectPath
};
