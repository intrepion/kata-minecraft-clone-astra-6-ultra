import { defineConfig } from '@playwright/test';
import base from '../../playwright.config';

const chromium = process.env.BLOCKFIELD_TEST_CHROMIUM;
export default defineConfig({
  ...base,
  testDir: '../../e2e',
  timeout: 90000,
  outputDir: process.env.BLOCKFIELD_COVERAGE_RESULTS,
  use: {
    ...base.use,
    baseURL: 'http://127.0.0.1:43184',
    ...(process.env.COVERAGE_LOCAL_SANDBOX === '1' ? { screenshot: 'off', trace: 'off' } : {}),
    launchOptions: {
      ...base.use?.launchOptions,
      ...(chromium ? { executablePath: chromium } : {}),
      ...(process.env.COVERAGE_LOCAL_SANDBOX === '1' ? { chromiumSandbox: true } : {}),
    },
  },
  webServer: {
    command:
      'node node_modules/vite/bin/vite.js --config .github/coverage/vite.mjs --host 127.0.0.1 --port 43184 --strictPort',
    cwd: process.cwd(),
    url: 'http://127.0.0.1:43184',
    reuseExistingServer: false,
    timeout: 30000,
  },
});
