module.exports = {
  testDir: './tests', testMatch: /check-laboratory(?:-native)?\.spec\.js/, workers: 1, timeout: 45000,
  outputDir: 'test-results/check-lab',
  reporter: [['list'], ['./scripts/check-lab-reporter.js']],
  use: { channel: 'chrome', headless: true, viewport: { width: 1280, height: 800 }, launchOptions: { args: ['--mute-audio'] } },
  webServer: { command: 'node tests/server.js', port: 4178, reuseExistingServer: !process.env.CI }
};
