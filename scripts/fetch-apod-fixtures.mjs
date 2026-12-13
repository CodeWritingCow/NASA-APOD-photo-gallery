// Refresh the server test fixtures from NASA's live APOD endpoint.
// Usage: node scripts/fetch-apod-fixtures.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'server', 'fixtures');

// Recent image with a real hdurl; video with a protocol-relative iframe;
// first-ever entry whose hdurl is a placeholder; direct MP4 video whose
// hdurl is a still frame.
const ids = {
  'image-261211': '261211',
  'video-170201': '170201',
  'image-950616': '950616',
  'video-261016': '261016',
};

mkdirSync(outDir, { recursive: true });
for (const [name, id] of Object.entries(ids)) {
  const res = await fetch(`${base}/${id}`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
  const entry = await res.json();
  writeFileSync(join(outDir, `${name}.json`), JSON.stringify(entry, null, 2) + '\n');
  console.log(`saved ${name}.json (${entry.date}, ${entry.media_type})`);
}
