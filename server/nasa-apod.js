'use strict';

/**
 * Adapter for NASA's APOD endpoint at science.nasa.gov (a WordPress REST
 * route). It turns NASA's entries into the stable shape the client uses.
 * See openspec/changes/migrate-to-modern-angular/design.md, decision 5a.
 *
 * Observed behavior (2026-12): the documented `date` query parameter is
 * ignored, so a single date is fetched as `/apod-basic/YYMMDD`; `url` is
 * the article page; the real media is only in `basic_html`; and `hdurl` is
 * a generic placeholder for videos and older entries.
 */

const NASA_APOD_URL = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';

const PLACEHOLDER_IMAGE = /\/news-thumbnail\.png(?:[?#]|$)/i;

// Older entries use this boilerplate instead of describing the image.
const BOILERPLATE_ALT = /^See Explanation\b/i;

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  deg: '°',
  times: '×',
  middot: '·',
  copy: '©',
  reg: '®',
  trade: '™',
  eacute: 'é',
  ouml: 'ö',
  uuml: 'ü',
  auml: 'ä',
};

/** Decode HTML character references (numeric and common named ones). */
function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, ref) => {
    if (ref[0] === '#') {
      const code =
        ref[1] === 'x' || ref[1] === 'X'
          ? Number.parseInt(ref.slice(2), 16)
          : Number.parseInt(ref.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    const named = NAMED_ENTITIES[ref.toLowerCase()];
    return named ?? match;
  });
}

/** Convert an HTML fragment to plain, single-spaced text. */
function htmlToText(html) {
  if (typeof html !== 'string') return '';
  const withoutTags = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ');
  return decodeEntities(withoutTags)
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

/** Plain-text explanation without NASA's leading "Explanation:" label. */
function toExplanation(html) {
  return htmlToText(html).replace(/^Explanation:\s*/i, '');
}

/** Plain-text credit without labels such as "Image Credit:" or "Video Credit & Licence:". */
function toCredit(html) {
  return htmlToText(html).replace(/^[A-Za-z ]{0,30}\bCredit\b[^:]{0,40}:\s*/i, '');
}

/** An absolute http(s) URL, with protocol-relative `//host/...` given https. */
function toAbsoluteUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const raw = decodeEntities(value.trim());
  const candidate = raw.startsWith('//') ? `https:${raw}` : raw;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * The `src` of the first of the given tags in an HTML snapshot, with the
 * lower-cased name of the tag it came from: `{ url, tag }`, or null.
 */
function firstSrc(html, tags) {
  if (typeof html !== 'string') return null;
  const pattern = new RegExp(`<(${tags.join('|')})\\b[^>]*?\\bsrc\\s*=\\s*["']([^"']+)["']`, 'i');
  const match = pattern.exec(html);
  const url = match ? toAbsoluteUrl(match[2]) : null;
  return url ? { url, tag: match[1].toLowerCase() } : null;
}

/** How a video URL plays: `embed` (a player page for a frame) or `file`. */
const VIDEO_KIND_BY_TAG = { iframe: 'embed', video: 'file', source: 'file' };

/** NASA's full-resolution image URL, unless it is missing or a placeholder. */
function realHdUrl(hdurl) {
  const url = toAbsoluteUrl(hdurl);
  return url && !PLACEHOLDER_IMAGE.test(url) ? url : null;
}

/** Map one NASA entry to the client's entry shape. */
function normalizeEntry(raw) {
  const mediaType = typeof raw.media_type === 'string' ? raw.media_type : 'other';
  const hdurl = mediaType === 'image' ? realHdUrl(raw.hdurl) : null;
  const video = mediaType === 'video' ? firstSrc(raw.basic_html, ['iframe', 'video', 'source']) : null;
  const videoKind = video ? VIDEO_KIND_BY_TAG[video.tag] : null;
  const url =
    mediaType === 'image'
      ? (firstSrc(raw.basic_html, ['img'])?.url ?? hdurl)
      : (video?.url ?? null);

  const entry = {
    date: raw.date,
    title: htmlToText(raw.title),
    explanation: toExplanation(raw.explanation),
    media_type: mediaType,
  };
  const optional = {
    url,
    hdurl,
    credit: toCredit(raw.credit ?? raw.copyright),
    alt: BOILERPLATE_ALT.test(htmlToText(raw.alt)) ? '' : htmlToText(raw.alt),
    permalink: toAbsoluteUrl(raw.permalink),
    video_kind: videoKind,
    // For a video file, NASA's "HD image" is a still frame: use it as the poster.
    poster: videoKind === 'file' ? realHdUrl(raw.hdurl) : null,
  };
  for (const [key, value] of Object.entries(optional)) {
    if (value) entry[key] = value;
  }
  return entry;
}

/** The NASA URL for one date (`YYYY-MM-DD`), or for the latest entry when date is undefined. */
function buildUpstreamUrl(nasaUrl, apiKey, date) {
  const base = nasaUrl.replace(/\/+$/, '');
  const url = date === undefined ? new URL(`${base}/`) : new URL(`${base}/${date.slice(2).replaceAll('-', '')}`);
  if (date === undefined) url.searchParams.set('per_page', '1');
  url.searchParams.set('api_key', apiKey);
  return url;
}

class UpstreamShapeError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UpstreamShapeError';
  }
}

/**
 * Pick the entry out of NASA's response body and normalize it. Throws an
 * UpstreamShapeError when the body holds no entry or the wrong date.
 */
function parseUpstreamEntry(body, requestedDate) {
  const raw = Array.isArray(body) ? body[0] : body;
  if (raw === null || typeof raw !== 'object' || typeof raw.date !== 'string') {
    throw new UpstreamShapeError('NASA response held no APOD entry');
  }
  if (requestedDate !== undefined && raw.date !== requestedDate) {
    throw new UpstreamShapeError('NASA returned an entry for a different date');
  }
  return normalizeEntry(raw);
}

module.exports = {
  NASA_APOD_URL,
  UpstreamShapeError,
  buildUpstreamUrl,
  decodeEntities,
  htmlToText,
  normalizeEntry,
  parseUpstreamEntry,
  toCredit,
  toExplanation,
};
