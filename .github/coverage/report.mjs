import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import coverage from 'istanbul-lib-coverage';
import { template } from './sources.mjs';

const output = mkdtempSync(join(tmpdir(), 'blockfield-coverage-'));
const raw = join(output, 'counters');
mkdirSync(raw);
const env = {
  ...process.env,
  BLOCKFIELD_COVERAGE_RAW: raw,
  BLOCKFIELD_COVERAGE_RESULTS: join(output, 'browser-results'),
};
console.log('Coverage receipts:', output);
const nodeOnly = process.argv.includes('--node-only');
execFileSync(
  process.execPath,
  [
    '--experimental-strip-types',
    '--import',
    './.github/coverage/node.mjs',
    '--test',
    'tests/*.test.ts',
  ],
  { env, stdio: 'inherit', timeout: 120_000 },
);
if (!nodeOnly) {
  execFileSync(
    process.execPath,
    [
      'node_modules/@playwright/test/cli.js',
      'test',
      '--config',
      '.github/coverage/playwright.config.ts',
    ],
    { env, stdio: 'inherit', timeout: 900_000 },
  );
}
const expected = template();
const map = coverage.createCoverageMap(expected);
let browser = 0;
let node = 0;
for (const file of readdirSync(raw)) {
  const observed = JSON.parse(readFileSync(join(raw, file), 'utf8'));
  if (!Object.keys(observed).length) continue;
  if (file.startsWith('browser-')) browser++;
  if (file.startsWith('node-')) node++;
  for (const [path, counters] of Object.entries(observed)) {
    assert.ok(Object.hasOwn(expected, path), 'Unexpected source: ' + path);
    for (const field of ['statementMap', 'fnMap', 'branchMap']) {
      assert.deepEqual(
        counters[field],
        JSON.parse(JSON.stringify(expected[path][field])),
        path + ' ' + field,
      );
    }
  }
  map.merge(observed);
}
assert.ok(
  node > 0 && (nodeOnly || browser > 0),
  'Incomplete unit/browser instrumentation',
);
function entry(name, result) {
  const { lines, branches } = result.toJSON();
  console.log(
    `${name}: ${lines.covered}/${lines.total} lines (${lines.pct}%), ${branches.covered}/${branches.total} branches (${branches.pct}%)`,
  );
}
for (const path of map.files())
  entry(path, map.fileCoverageFor(path).toSummary());
entry('TOTAL', map.getCoverageSummary());

if (process.env.COVERAGE_OUTPUT)
  writeFileSync(process.env.COVERAGE_OUTPUT, JSON.stringify(map.toJSON()));
