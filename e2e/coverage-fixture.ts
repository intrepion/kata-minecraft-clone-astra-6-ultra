import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

export async function collectAuthoredCoverage(page: Page) {
  const directory = process.env.BLOCKFIELD_COVERAGE_RAW;
  if (!directory) return;
  const counters = await page.evaluate(() =>
    Reflect.get(globalThis, '__coverage__'),
  );
  if (!counters) throw new Error('Missing instrumented browser counters');
  await writeFile(
    join(directory, 'browser-' + randomUUID() + '.json'),
    JSON.stringify(counters),
  );
}

test.afterEach(async ({ page }, info) => {
  // Tests that create their own contexts collect before closing them.
  if (info.status === 'passed' && page.url().startsWith('http://127.0.0.1:')) {
    await collectAuthoredCoverage(page);
  }
});

export { test, expect };
