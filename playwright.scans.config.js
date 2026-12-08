const { defineConfig } = require('@playwright/test');
const base = require('./playwright.config');

// One focused command for the scanners and the evidence they save/export.
// These files also remain part of the ordinary `npm test` discovery.
const suites = [
  'automatic-checks', 'automatic-requirements', 'extended-automation', 'new-scan-regressions',
  'link-distinction', 'reflow', 'layout-batch', 'browser-zoom',
  'keyboard', 'keyboard-triage', 'control-discovery', 'state-contrast',
  'tooltip', 'tooltip-per-trigger', 'bypass-behavior', 'scan-scope', 'scan-cancellation',
  'site-report', 'report-saving', 'evidence-fields', 'privacy-boundaries', 'path-privacy',
  'workspace-navigation', 'wizard', 'review-workflow', 'review-design',
  'scan-first-review', 'interaction-followups', 'scan-progress', 'folder-readme'
];

module.exports = defineConfig({ ...base, testMatch: suites.map(name => `**/${name}.spec.js`) });
