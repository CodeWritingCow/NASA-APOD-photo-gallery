// Run the date-helper specs under several time zones, so the local-date
// handling is checked both west and east of UTC. Works on Windows too,
// where `TZ=... command` is not valid shell syntax.
import { spawnSync } from 'node:child_process';

const zones = ['America/Los_Angeles', 'Australia/Sydney', 'UTC'];
const spec = 'src/app/apod-date.spec.ts';

for (const tz of zones) {
  console.log(`\n=== TZ=${tz} ===`);
  const result = spawnSync('npx', ['ng', 'test', '--watch=false', `--include=${spec}`], {
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, TZ: tz },
  });
  if (result.status !== 0) {
    console.error(`Date specs failed under TZ=${tz}`);
    process.exit(result.status ?? 1);
  }
}
