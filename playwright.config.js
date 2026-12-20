import { defineConfig } from '@playwright/test';

const port = Number(process.env.FOUNDIT_TEST_PORT ?? 3101);
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: url,
    viewport: { width: 1440, height: 1040 },
    ...(process.env.FOUNDIT_BROWSER_CHANNEL && { channel: process.env.FOUNDIT_BROWSER_CHANNEL }),
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node server/demo.js',
    url,
    env: { PORT: String(port) },
    timeout: 120000,
  },
});
