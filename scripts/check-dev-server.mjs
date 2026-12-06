// Asks the running dev server (docker compose up) to compile every web source file, so a
// missing package or broken import shows up here instead of as an error overlay in the browser.
// Usage: npm run check:dev   (part of docs/STAGE_CHECKLIST.md)
import { execFileSync } from 'node:child_process';

const BASE_URL = process.env['DEV_SERVER_URL'] ?? 'http://localhost:5173';

const modules = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => /^apps\/web\/src\/.+\.(ts|tsx)$/.test(file))
  .filter((file) => !file.includes('.test.') && !file.startsWith('apps/web/src/test/'))
  .map((file) => file.replace('apps/web/', ''));

const failures = [];
for (const path of modules) {
  try {
    const response = await fetch(`${BASE_URL}/${path}`);
    if (!response.ok) failures.push(`${path}: HTTP ${response.status}`);
  } catch {
    process.stderr.write(
      `Dev server not reachable at ${BASE_URL}. Start it with docker compose up.\n`,
    );
    process.exit(1);
  }
}

if (failures.length > 0) {
  process.stderr.write(`Dev server could not compile ${failures.length} module(s):\n`);
  for (const failure of failures) process.stderr.write(`  ✗ ${failure}\n`);
  process.stderr.write(
    'If a package was added since the container started, run: docker compose restart app\n',
  );
  process.exitCode = 1;
} else {
  process.stdout.write(`Dev server compiled all ${modules.length} web modules.\n`);
}
