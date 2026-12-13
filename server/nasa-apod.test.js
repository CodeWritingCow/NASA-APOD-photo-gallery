'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  NASA_APOD_URL,
  UpstreamShapeError,
  buildUpstreamUrl,
  htmlToText,
  normalizeEntry,
  parseUpstreamEntry,
  toCredit,
  toExplanation,
} = require('./nasa-apod');

// Real responses saved by scripts/fetch-apod-fixtures.mjs.
const image = require('./fixtures/image-261211.json');
const video = require('./fixtures/video-170201.json');
const oldImage = require('./fixtures/image-950616.json');
const videoFile = require('./fixtures/video-261016.json');

const noHtml = (value) => assert.ok(!/<[a-z/!]|&[a-z#0-9]+;/i.test(value), `HTML left in: ${value}`);

test('builds the dated URL as /YYMMDD with the key', () => {
  const url = buildUpstreamUrl(NASA_APOD_URL, 'k1', '2017-02-01');
  assert.equal(url.origin + url.pathname, `${NASA_APOD_URL}/170201`);
  assert.equal(url.searchParams.get('api_key'), 'k1');
  assert.equal(url.searchParams.has('per_page'), false);
  assert.equal(buildUpstreamUrl(`${NASA_APOD_URL}/`, 'k', '1995-06-16').pathname.endsWith('/950616'), true);
});

test('builds the latest-entry URL with per_page=1 and the key', () => {
  const url = buildUpstreamUrl(NASA_APOD_URL, 'k1');
  assert.equal(url.origin + url.pathname, `${NASA_APOD_URL}/`);
  assert.equal(url.searchParams.get('per_page'), '1');
  assert.equal(url.searchParams.get('api_key'), 'k1');
});

test('normalizes a recent image entry', () => {
  const entry = normalizeEntry(image);
  assert.equal(entry.date, '2026-12-11');
  assert.equal(entry.media_type, 'image');
  assert.equal(entry.title, 'Galaxies in the Furnace');
  assert.match(entry.url, /^https:\/\/assets\.science\.nasa\.gov\/.+2000x1321NGRST_Fornax\.jpg$/);
  assert.equal(entry.hdurl, image.hdurl);
  assert.notEqual(entry.url, image.url, 'url must be the image, not the article page');
  assert.equal(entry.permalink, image.permalink);
  assert.match(entry.alt, /^Two galaxies are merging/);
  assert.match(entry.credit, /^Image: NASA, STScI/);
  assert.ok(!entry.explanation.startsWith('Explanation'));
  for (const key of ['title', 'explanation', 'credit', 'alt']) noHtml(entry[key]);
});

test('normalizes a video entry with a protocol-relative embed', () => {
  const entry = normalizeEntry(video);
  assert.equal(entry.date, '2017-02-01');
  assert.equal(entry.media_type, 'video');
  assert.equal(entry.url, 'https://www.youtube.com/embed/Zg9Y4g4e1mU?rel=0');
  assert.equal(entry.hdurl, undefined);
  assert.match(entry.explanation, /^Does life exist/);
  assert.ok(!/credit/i.test(entry.credit.slice(0, 20)), `label left in credit: ${entry.credit}`);
  for (const key of ['title', 'explanation', 'credit']) noHtml(entry[key]);
  assert.equal('alt' in entry, false, 'empty alt is omitted');
  assert.equal(entry.video_kind, 'embed');
  assert.equal('poster' in entry, false, 'embedded players get no poster');
});

test('normalizes a direct video file with its still frame as the poster', () => {
  const entry = normalizeEntry(videoFile);
  assert.equal(entry.date, '2026-10-16');
  assert.equal(entry.media_type, 'video');
  assert.equal(
    entry.url,
    'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/october/CRS35-Holland30s1080p.mp4',
  );
  assert.equal(entry.video_kind, 'file');
  assert.equal(
    entry.poster,
    'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/october/CRS35-Holland30s1080p.jpg',
  );
  assert.equal('hdurl' in entry, false, 'videos never carry hdurl');
});

test('marks a <video src> as a file and an <iframe> as an embed', () => {
  const file = normalizeEntry({ ...videoFile, basic_html: '<VIDEO controls src="//example.com/a.webm"></VIDEO>' });
  assert.equal(file.url, 'https://example.com/a.webm');
  assert.equal(file.video_kind, 'file');
  const embed = normalizeEntry({ ...videoFile, basic_html: '<iframe src="https://player.vimeo.com/video/1"></iframe>' });
  assert.equal(embed.video_kind, 'embed');
  assert.equal('poster' in embed, false);
});

test('drops a placeholder poster for a video file', () => {
  const entry = normalizeEntry({
    ...videoFile,
    hdurl: 'https://science.nasa.gov/wp-content/themes/nasa/assets/images/news-thumbnail.png',
  });
  assert.equal(entry.video_kind, 'file');
  assert.equal('poster' in entry, false);
});

test('gives images no video_kind or poster', () => {
  const entry = normalizeEntry(image);
  assert.equal('video_kind' in entry, false);
  assert.equal('poster' in entry, false);
});

test('drops a placeholder hdurl and takes the image from the page', () => {
  assert.match(oldImage.hdurl, /news-thumbnail\.png$/);
  const entry = normalizeEntry(oldImage);
  assert.equal(entry.hdurl, undefined);
  assert.equal(
    entry.url,
    'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/1995/june/e_lens.gif',
  );
  assert.equal('credit' in entry, false, 'empty credit is omitted');
  assert.match(oldImage.alt, /^See Explanation/);
  assert.equal('alt' in entry, false, 'boilerplate alt is omitted');
});

test('falls back to a real hdurl when the page has no image', () => {
  const entry = normalizeEntry({ ...image, basic_html: '<p>no media here</p>' });
  assert.equal(entry.url, image.hdurl);
});

test('leaves url empty when no media can be found', () => {
  const entry = normalizeEntry({ ...video, basic_html: '<p>nothing</p>' });
  assert.equal(entry.url, undefined);
  assert.equal(entry.video_kind, undefined);
  assert.equal(entry.poster, undefined);
  assert.equal(entry.permalink, video.permalink);
});

test('converts HTML text to plain text', () => {
  assert.equal(
    toExplanation('<strong>Explanation:</strong> Based on its <a href="x">orbit</a> &amp; more.'),
    'Based on its orbit & more.',
  );
  assert.equal(htmlToText('A&#039;s &quot;star&quot; &#x2014; 5&deg;'), 'A\'s "star" — 5°');
  assert.equal(htmlToText('Jane ( <a>Society</a> )'), 'Jane (Society)');
  assert.equal(htmlToText('<script>alert(1)</script>Safe'), 'Safe');
  assert.equal(htmlToText(undefined), '');
});

test('removes credit labels but keeps other text', () => {
  assert.equal(toCredit('<b> Image Credit: </b> <a href="x">Jane Doe</a>'), 'Jane Doe');
  assert.equal(
    toCredit('<b> Video Credit &amp; <a href="x">Licence</a>:</b> ESO'),
    'ESO',
  );
  assert.equal(toCredit('Image: NASA, STScI'), 'Image: NASA, STScI');
  assert.equal(toCredit(''), '');
});

test('parses the latest entry from a one-entry array', () => {
  const entry = parseUpstreamEntry([image]);
  assert.equal(entry.date, '2026-12-11');
});

test('rejects a dated response for a different date', () => {
  assert.throws(() => parseUpstreamEntry(image, '2017-02-01'), UpstreamShapeError);
  assert.equal(parseUpstreamEntry(video, '2017-02-01').date, '2017-02-01');
});

test('rejects a response with no entry', () => {
  for (const body of [[], {}, null, { code: 'x' }]) {
    assert.throws(() => parseUpstreamEntry(body), UpstreamShapeError);
  }
});
