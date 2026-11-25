const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const { validateManualReview } = require('../scripts/validate-manual-review');
const blank = () => structuredClone(require('../laboratory/manual-record-template.json'));
const completed = () => {
  const record = blank();
  for (const key of Object.keys(record.environment)) record.environment[key] = 'Synthetic test environment';
  Object.assign(record.reviews[0], { status: 'pass', checkedAt: '2026-11-24T10:30:00-06:00', observations: ['Synthetic observation, not a real human review.'] });
  return record;
};

test('blank review remains entirely outstanding; a populated observation changes only its own scoped status', () => {
  const record = blank(), before = JSON.stringify(record), result = validateManualReview(record);
  expect(result.reviewOutstanding).toBe(record.reviews.length);
  expect(result.counts.pass).toBe(0); expect(result.humanResultsVerified).toBe(false);
  expect(JSON.stringify(record)).toBe(before);
  const partial = validateManualReview(completed());
  expect(partial.counts.pass).toBe(1); expect(partial.reviewOutstanding).toBe(record.reviews.length - 1);
  expect(partial.attributionUnknown).toBe(true); expect(partial.authenticated).toBe(false);
});

test('case substitution, duplicates, unsupported versions and authentication claims are rejected', () => {
  const mutations = [r => r.reviews.pop(), r => r.reviews[1] = structuredClone(r.reviews[0]),
    r => r.reviews[0].caseId = 'unknown-case', r => r.fixtureVersion = 'old', r => r.reviewer.authenticated = true,
    r => r.extra = 'unsupported', r => r.reviews[0].status = 'constructor', r => r.environment.extra = 'unsupported'];
  for (const mutate of mutations) { const record = blank(); mutate(record); expect(() => validateManualReview(record)).toThrow(); }
});

test('performed claims require environment, explicit real calendar time and observations; unresolved reviews require uncertainty', () => {
  const mutations = [r => r.environment.nvdaVersion = null, r => r.reviews[0].observations = [],
    r => r.reviews[0].checkedAt = '2026-11-24T10:30:00', r => r.reviews[0].checkedAt = '2026-02-30T10:30:00Z',
    r => r.reviews[0].checkedAt = '2026-11-24T24:00:00Z', r => r.reviews[0].status = 'needs-review',
    r => r.reviews[0].status = 'not-tested'];
  for (const mutate of mutations) { const record = completed(); mutate(record); expect(() => validateManualReview(record)).toThrow(); }
  const uncertain = completed(); uncertain.reviews[0].status = 'needs-review'; uncertain.reviews[0].uncertainty = 'Repeat with the actual target device.';
  expect(validateManualReview(uncertain).reviewOutstanding).toBe(uncertain.reviews.length);
  uncertain.reviews[0].status = 'not-applicable';
  expect(validateManualReview(uncertain).counts['not-applicable']).toBe(1);
});

test('CLI preserves original bytes, reports only bounded counts and rejects unsafe inputs without exposing text', ({}, testInfo) => {
  const file = testInfo.outputPath('PRIVATE_SENTINEL.json'), record = completed();
  record.reviewer.attribution = 'PRIVATE_SENTINEL'; record.reviews[0].observations = ['PRIVATE_SENTINEL'];
  const original = JSON.stringify(record); fs.writeFileSync(file, original);
  const run = args => cp.spawnSync(process.execPath, [path.resolve('scripts/validate-manual-review.js'), ...args], { encoding: 'utf8' });
  const result = run([file]); expect(result.status).toBe(0); expect(JSON.parse(result.stdout).readOnly).toBe(true);
  expect(result.stdout + result.stderr).not.toContain('PRIVATE_SENTINEL'); expect(fs.readFileSync(file, 'utf8')).toBe(original);
  const oversized = testInfo.outputPath('oversized.json'); fs.writeFileSync(oversized, ''); fs.truncateSync(oversized, 2 * 1024 * 1024 + 1);
  const invalid = run([testInfo.outputDir, oversized, file + '.missing']); expect(invalid.status).toBe(1);
  expect(JSON.parse(invalid.stdout).results.every(item => !item.valid)).toBe(true); expect(invalid.stdout + invalid.stderr).not.toContain('PRIVATE_SENTINEL');
  expect(run([]).status).toBe(2);
});
