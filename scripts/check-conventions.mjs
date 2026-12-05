// Checks the project conventions that lint and tests cannot see (docs/STAGE_CHECKLIST.md).
// Usage: node scripts/check-conventions.mjs   (part of `npm run verify`)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const WEB = 'apps/web/src/';
const CODEMAP = 'docs/CODEMAP.md';

const trackedFiles = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard'],
  {
    encoding: 'utf8',
  },
)
  .split('\n')
  .filter((file) => file !== '' && existsSync(file));

const read = (file) => readFileSync(file, 'utf8');
const isTest = (file) => /\.test\.tsx?$/.test(file);
const isSource = (file) => /\.(ts|tsx)$/.test(file) && !isTest(file);

const failures = [];
const fail = (file, message) => failures.push(`${file}: ${message}`);

/** Feature code picks looks through shared components and variants, never by hand. */
const featureRules = [
  {
    pattern:
      /\b(?:text|bg|border|ring|outline)-(?:red|green|amber|yellow|orange|emerald|blue|sky|rose|lime|teal|cyan|indigo|violet|purple|pink|fuchsia)-\d{2,3}\b/,
    message: 'colour class in feature code; use a component variant (components/ui/variants.ts)',
  },
  { pattern: /<button\b/, message: 'raw <button>; use Button' },
  { pattern: /<a\s/, message: 'raw <a>; use TextAnchor' },
  { pattern: /<Link\b[^>]*\bclassName=/, message: 'styled <Link>; use ButtonLink or TextLink' },
  { pattern: /<h1\b/, message: 'raw <h1>; use PageHeader' },
];

const featureFiles = trackedFiles.filter(
  (file) => file.startsWith(`${WEB}features/`) && file.endsWith('.tsx') && !isTest(file),
);

for (const file of featureFiles) {
  const text = read(file);
  for (const { pattern, message } of featureRules) {
    if (pattern.test(text)) fail(file, message);
  }
  if (text.includes('useForm<') && !text.includes('useUnsavedChangesGuard')) {
    fail(file, 'form without useUnsavedChangesGuard');
  }
  if (file.includes('/pages/') && file.endsWith('-page.tsx')) {
    const testFile = file.replace(/\.tsx$/, '.test.tsx');
    if (!trackedFiles.includes(testFile)) fail(file, `page has no test (${testFile})`);
  }
}

/** Every shared piece is listed in the reuse catalog, so the next feature finds it. */
const sharedPrefixes = [
  `${WEB}components/`,
  `${WEB}hooks/`,
  `${WEB}lib/`,
  'apps/api/src/lib/',
  'apps/api/src/middleware/',
  'packages/shared/src/',
];
const codemap = read(CODEMAP);
const sharedFiles = trackedFiles.filter(
  (file) =>
    isSource(file) &&
    sharedPrefixes.some((prefix) => file.startsWith(prefix)) &&
    !file.endsWith('/index.ts'),
);
for (const file of sharedFiles) {
  const name = file
    .split('/')
    .pop()
    .replace(/\.tsx?$/, '');
  if (!codemap.includes(name)) fail(file, `shared file not listed in ${CODEMAP}`);
}

/** No leftovers in source code. */
const sourceFiles = trackedFiles.filter(
  (file) => /^(apps|packages)\//.test(file) && /\.(ts|tsx)$/.test(file),
);
for (const file of sourceFiles) {
  if (/\b(TODO|FIXME)\b/.test(read(file))) fail(file, 'leftover TODO/FIXME');
}

if (failures.length > 0) {
  process.stderr.write(`Convention check failed (${failures.length}):\n`);
  for (const failure of failures) process.stderr.write(`  ✗ ${failure}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(
    `Convention check passed: ${featureFiles.length} feature files, ${sharedFiles.length} shared files catalogued.\n`,
  );
}
