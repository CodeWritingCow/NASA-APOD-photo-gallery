'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp, isValidApodDate } = require('./app');

const API_KEY = 'secret-test-key-123';

// A real NASA response (science.nasa.gov apod-basic) for a video entry.
const ENTRY = require('./fixtures/video-170201.json');
const LATEST = require('./fixtures/image-261211.json');
const VIDEO_FILE = require('./fixtures/video-261016.json');

/** A fake fetch that records calls and answers with the given handler. */
function fakeFetch(handler) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url: new URL(url), init });
    return handler(url, init);
  };
  impl.calls = calls;
  return impl;
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Start the app on an ephemeral port; returns { get(path), close() }. */
async function start(options) {
  const server = createApp({ apiKey: API_KEY, ...options }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    get: (p, init) => fetch(base + p, { redirect: 'manual', ...init }),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Read a response fully and assert the API key appears nowhere in it. */
async function readWithoutKey(res) {
  const text = await res.text();
  assert.ok(!text.includes(API_KEY), 'API key leaked in response body');
  for (const [name, value] of res.headers) {
    assert.ok(!value.includes(API_KEY), `API key leaked in header ${name}`);
  }
  return text;
}

test('isValidApodDate', () => {
  assert.equal(isValidApodDate('1995-06-16'), true);
  assert.equal(isValidApodDate('2017-02-01'), true);
  assert.equal(isValidApodDate('2024-02-29'), true);
  assert.equal(isValidApodDate('1995-06-15'), false);
  assert.equal(isValidApodDate('2023-02-29'), false);
  assert.equal(isValidApodDate('2017-13-01'), false);
  assert.equal(isValidApodDate('2017-2-1'), false);
  assert.equal(isValidApodDate('yesterday'), false);
  assert.equal(isValidApodDate(['2017-02-01']), false);
});

test('defaults to NASA\'s science.nasa.gov APOD endpoint', async (t) => {
  const fetchImpl = fakeFetch(() => json([LATEST]));
  const app = await start({ fetchImpl });
  t.after(app.close);

  await (await app.get('/api/apod')).text();
  const { url } = fetchImpl.calls[0];
  assert.equal(url.origin + url.pathname, 'https://science.nasa.gov/wp-json/wp/v2/apod-basic/');
});

test('GET /api/apod?date= returns the normalized entry for that date', async (t) => {
  const fetchImpl = fakeFetch(() => json({ ...ENTRY, api_key_echo: API_KEY }));
  const app = await start({ fetchImpl, nasaUrl: 'https://nasa.test/apod' });
  t.after(app.close);

  const res = await app.get('/api/apod?date=2017-02-01');
  assert.equal(res.status, 200);
  const body = JSON.parse(await readWithoutKey(res));
  assert.equal(body.date, '2017-02-01');
  assert.equal(body.media_type, 'video');
  assert.equal(body.title, 'Four Planets Orbiting Star HR 8799');
  assert.equal(body.url, 'https://www.youtube.com/embed/Zg9Y4g4e1mU?rel=0');
  assert.match(body.explanation, /^Does life exist/);
  assert.deepEqual(
    Object.keys(body).sort(),
    ['credit', 'date', 'explanation', 'media_type', 'permalink', 'title', 'url', 'video_kind'],
    'only normalized fields reach the client',
  );

  assert.equal(fetchImpl.calls.length, 1);
  const { url } = fetchImpl.calls[0];
  assert.equal(url.origin + url.pathname, 'https://nasa.test/apod/170201');
  assert.equal(url.searchParams.get('api_key'), API_KEY);
  assert.ok(fetchImpl.calls[0].init.signal instanceof AbortSignal);
});

test('GET /api/apod returns a direct video file with its kind and poster', async (t) => {
  const fetchImpl = fakeFetch(() => json(VIDEO_FILE));
  const app = await start({ fetchImpl });
  t.after(app.close);

  const res = await app.get('/api/apod?date=2026-10-16');
  assert.equal(res.status, 200);
  const body = JSON.parse(await readWithoutKey(res));
  assert.equal(body.media_type, 'video');
  assert.equal(body.video_kind, 'file');
  assert.match(body.url, /^https:\/\/assets\.science\.nasa\.gov\/.+\.mp4$/);
  assert.match(body.poster, /^https:\/\/assets\.science\.nasa\.gov\/.+\.jpg$/);
  assert.equal('hdurl' in body, false);
});

test('GET /api/apod without a date requests the latest entry', async (t) => {
  const fetchImpl = fakeFetch(() => json([LATEST]));
  const app = await start({ fetchImpl, nasaUrl: 'https://nasa.test/apod' });
  t.after(app.close);

  const res = await app.get('/api/apod');
  assert.equal(res.status, 200);
  const body = JSON.parse(await readWithoutKey(res));
  assert.equal(body.date, '2026-12-11');
  assert.match(body.url, /2000x1321NGRST_Fornax\.jpg$/);
  assert.equal(body.hdurl, LATEST.hdurl);

  const { url } = fetchImpl.calls[0];
  assert.equal(url.origin + url.pathname, 'https://nasa.test/apod/');
  assert.equal(url.searchParams.get('per_page'), '1');
  assert.equal(url.searchParams.get('api_key'), API_KEY);
});

test('returns 502 instead of an entry for a different date', async (t) => {
  const fetchImpl = fakeFetch(() => json(LATEST));
  const app = await start({ fetchImpl });
  t.after(app.close);
  t.mock.method(console, 'error', () => {});

  const res = await app.get('/api/apod?date=2017-02-01');
  assert.equal(res.status, 502);
  assert.equal(JSON.parse(await readWithoutKey(res)).error.code, 'upstream_error');
});

test('returns 502 when NASA answers without an entry', async (t) => {
  const fetchImpl = fakeFetch(() => json([]));
  const app = await start({ fetchImpl });
  t.after(app.close);
  t.mock.method(console, 'error', () => {});

  const res = await app.get('/api/apod');
  assert.equal(res.status, 502);
  await readWithoutKey(res);
});

test('maps NASA\'s apod_basic_not_found 404 to entry_unavailable', async (t) => {
  const fetchImpl = fakeFetch(() =>
    json({ code: 'apod_basic_not_found', message: 'APOD not found.', data: { status: 404 } }, 404),
  );
  const app = await start({ fetchImpl });
  t.after(app.close);

  const res = await app.get('/api/apod?date=2030-01-01');
  assert.equal(res.status, 404);
  assert.equal(JSON.parse(await readWithoutKey(res)).error.code, 'entry_unavailable');
});

for (const bad of ['2017-2-1', 'yesterday', '1995-06-15', '2023-02-30']) {
  test(`rejects date=${bad} with 400 and does not call NASA`, async (t) => {
    const fetchImpl = fakeFetch(() => json(ENTRY));
    const app = await start({ fetchImpl });
    t.after(app.close);

    const res = await app.get(`/api/apod?date=${encodeURIComponent(bad)}`);
    assert.equal(res.status, 400);
    const body = JSON.parse(await readWithoutKey(res));
    assert.equal(body.error.code, 'invalid_date');
    assert.equal(fetchImpl.calls.length, 0);
  });
}

test('rejects a repeated date parameter with 400', async (t) => {
  const fetchImpl = fakeFetch(() => json(ENTRY));
  const app = await start({ fetchImpl });
  t.after(app.close);

  const res = await app.get('/api/apod?date=2017-02-01&date=2017-02-02');
  assert.equal(res.status, 400);
  assert.equal(fetchImpl.calls.length, 0);
});

const upstreamCases = [
  { nasa: 429, expect: 429, code: 'rate_limited' },
  { nasa: 400, expect: 400, code: 'entry_unavailable' },
  { nasa: 404, expect: 404, code: 'entry_unavailable' },
  { nasa: 500, expect: 502, code: 'upstream_error' },
  { nasa: 503, expect: 502, code: 'upstream_error' },
];
for (const c of upstreamCases) {
  test(`maps NASA ${c.nasa} to ${c.expect} without echoing NASA's text`, async (t) => {
    const fetchImpl = fakeFetch(() =>
      json({ error: { message: `bad request for ${API_KEY}` } }, c.nasa),
    );
    const app = await start({ fetchImpl });
    t.after(app.close);

    const res = await app.get('/api/apod?date=2017-02-01');
    assert.equal(res.status, c.expect);
    const body = JSON.parse(await readWithoutKey(res));
    assert.equal(body.error.code, c.code);
    assert.equal(typeof body.error.message, 'string');
  });
}

test('maps a network failure to 502', async (t) => {
  const fetchImpl = fakeFetch(() => {
    throw new TypeError(`fetch failed for https://api.nasa.gov/?api_key=${API_KEY}`);
  });
  const app = await start({ fetchImpl });
  t.after(app.close);
  t.mock.method(console, 'error', () => {});

  const res = await app.get('/api/apod');
  assert.equal(res.status, 502);
  assert.equal(JSON.parse(await readWithoutKey(res)).error.code, 'upstream_error');
  for (const call of console.error.mock.calls) {
    assert.ok(!call.arguments.join(' ').includes(API_KEY), 'API key leaked in log');
  }
});

test('maps an upstream timeout to 504', async (t) => {
  const fetchImpl = fakeFetch(
    (url, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      }),
  );
  const app = await start({ fetchImpl, timeoutMs: 20 });
  t.after(app.close);

  const res = await app.get('/api/apod');
  assert.equal(res.status, 504);
  assert.equal(JSON.parse(await readWithoutKey(res)).error.code, 'upstream_timeout');
});

test('legacy /token route does not return the key', async (t) => {
  const app = await start({ fetchImpl: fakeFetch(() => json(ENTRY)) });
  t.after(app.close);

  for (const headers of [{}, { 'x-custom-header-name': 'allow-access' }]) {
    await readWithoutKey(await app.get('/token', { headers }));
  }
});

test('unknown /api path returns 404 JSON', async (t) => {
  const app = await start({ fetchImpl: fakeFetch(() => json(ENTRY)) });
  t.after(app.close);

  const res = await app.get('/api/unknown');
  assert.equal(res.status, 404);
  assert.equal(JSON.parse(await readWithoutKey(res)).error.code, 'not_found');
});

test('static serving: built files only, SPA fallback for other paths', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apod-static-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><app-root></app-root>');
  fs.writeFileSync(path.join(dir, 'main-ABC.js'), 'console.log("asset");');

  const app = await start({ fetchImpl: fakeFetch(() => json(ENTRY)), staticDir: dir });
  t.after(app.close);

  const asset = await app.get('/main-ABC.js');
  assert.equal(asset.status, 200);
  assert.equal(await asset.text(), 'console.log("asset");');

  const serverSource = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  const manifest = fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8');
  for (const p of ['/server.js', '/package.json', '/config.json', '/server/app.js']) {
    const text = await (await app.get(p)).text();
    assert.ok(!text.includes(serverSource), `${p} served server source`);
    assert.ok(!text.includes(manifest), `${p} served package manifest`);
    assert.ok(text.includes('<app-root>'), `${p} should fall back to the entry page`);
  }

  const page = await app.get('/some/unknown/path');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<app-root>/);
});
