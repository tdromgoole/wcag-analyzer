const { defineConfig } = require('@playwright/test');
const full = require('./playwright.config');
const scans = require('./playwright.scans.config');

const suite = process.env.ACCESS_LENS_CI_SUITE || 'scans';
if (!['scans', 'full'].includes(suite)) throw new Error('ACCESS_LENS_CI_SUITE must be scans or full.');

module.exports = defineConfig({
  ...(suite === 'full' ? full : scans),
  forbidOnly: true,
  retries: 0,
  globalTimeout: 35 * 60 * 1000,
  reporter: [...full.reporter, ['html', { open: 'never' }]],
  use: { ...full.use, trace: 'retain-on-failure', screenshot: 'only-on-failure' }
});
