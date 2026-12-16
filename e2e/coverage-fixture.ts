import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test as base, type Page } from '@playwright/test';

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

const test = base.extend<{ authoredCoverage: void }>({
  authoredCoverage: [
    async ({ page }, use, info) => {
      await use();
      // This fixture runs in every importing spec, even when Playwright
      // caches the helper module. Isolated contexts can also collect explicitly.
      if (info.status === 'passed' && page.url().startsWith('http://127.0.0.1:')) {
        await collectAuthoredCoverage(page);
      }
    },
    { auto: true },
  ],
});

export { test, expect };
