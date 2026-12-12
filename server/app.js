'use strict';

const path = require('node:path');
const express = require('express');

const NASA_APOD_URL = 'https://api.nasa.gov/planetary/apod';
const FIRST_APOD_DATE = '1995-06-16';
const DEFAULT_TIMEOUT_MS = 10_000;

// Only these fields of a NASA entry are passed to the browser, so nothing
// else NASA might include (now or later) can reach the client.
const ENTRY_FIELDS = [
  'date',
  'title',
  'explanation',
  'media_type',
  'url',
  'hdurl',
  'thumbnail_url',
  'copyright',
  'service_version',
];

/** True for a real calendar date in YYYY-MM-DD form on or after the first APOD. */
function isValidApodDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  const isRealDate =
    parsed.getUTCFullYear() === y && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === d;
  // Same-length ISO dates compare correctly as strings.
  return isRealDate && value >= FIRST_APOD_DATE;
}

function sendError(res, status, code, message) {
  res.status(status).json({ error: { code, message } });
}

function pickEntryFields(entry) {
  const out = {};
  for (const field of ENTRY_FIELDS) {
    if (entry != null && entry[field] !== undefined) out[field] = entry[field];
  }
  return out;
}

/** Map an unsuccessful NASA status to the status and error sent to the client. */
function mapUpstreamError(status) {
  if (status === 429) {
    return [429, 'rate_limited', 'Too many requests were made to NASA. Please try again later.'];
  }
  if (status === 400 || status === 404) {
    return [status, 'entry_unavailable', 'NASA has no entry for the requested date.'];
  }
  return [502, 'upstream_error', 'NASA could not be reached. Please try again later.'];
}

/**
 * Build the Express app: the APOD proxy plus, when staticDir is given, the
 * built client with a fallback to its index.html.
 */
function createApp({
  apiKey,
  nasaUrl = NASA_APOD_URL,
  fetchImpl = globalThis.fetch,
  staticDir,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  if (!apiKey) throw new Error('createApp requires an apiKey');

  const app = express();
  app.disable('x-powered-by');

  app.get('/api/apod', async (req, res) => {
    const { date } = req.query;
    if (date !== undefined && !isValidApodDate(date)) {
      return sendError(
        res,
        400,
        'invalid_date',
        `date must be a real calendar date in YYYY-MM-DD form, no earlier than ${FIRST_APOD_DATE}.`,
      );
    }

    const url = new URL(nasaUrl);
    url.searchParams.set('api_key', apiKey);
    if (date !== undefined) url.searchParams.set('date', date);

    try {
      const upstream = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!upstream.ok) {
        const [status, code, message] = mapUpstreamError(upstream.status);
        return sendError(res, status, code, message);
      }
      const entry = await upstream.json();
      return res.json(pickEntryFields(entry));
    } catch (err) {
      // Never log or echo the request URL: it contains the API key.
      if (err?.name === 'TimeoutError') {
        return sendError(res, 504, 'upstream_timeout', 'NASA took too long to respond. Please try again.');
      }
      console.error(`NASA request failed (${err?.name ?? 'Error'})`);
      return sendError(res, 502, 'upstream_error', 'NASA could not be reached. Please try again later.');
    }
  });

  app.use('/api', (req, res) => sendError(res, 404, 'not_found', 'Unknown API endpoint.'));

  if (staticDir) {
    const indexFile = path.join(staticDir, 'index.html');
    app.use(express.static(staticDir));
    app.get('/{*splat}', (req, res) => res.sendFile(indexFile));
  }

  return app;
}

module.exports = { createApp, isValidApodDate, NASA_APOD_URL, FIRST_APOD_DATE };
