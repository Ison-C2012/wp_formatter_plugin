const { defineConfig } = require('@playwright/test');
const path = require('node:path');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.resolve('.local/browsers');
module.exports = defineConfig({
  testDir: './tests/e2e', workers: 1, timeout: 90000,
  use: { baseURL: 'http://127.0.0.1:9400', headless: true, viewport: { width: 1440, height: 1000 }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  reporter: [['list'], ['html', { open: 'never' }]]
});
