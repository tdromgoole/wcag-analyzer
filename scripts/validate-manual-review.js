// Read-only laboratory worksheet validation. This does not perform a human review.
const fs = require('node:fs');
const manifest = require('../laboratory/manifest.json');
const template = require('../laboratory/manual-record-template.json');
const maximumBytes = 2 * 1024 * 1024;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 10000;
const nullableText = value => value === null || text(value);
const exactKeys = (value, keys) => object(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const fail = () => { throw new Error('Unsupported manual review record.'); };
function timestamp(value) {
  if (typeof value !== 'string') return false;
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!parts || !Number.isFinite(Date.parse(value))) return false;
  const [, year, month, day, hour, minute, second, , offsetHour = 0, offsetMinute = 0] = parts;
  const calendar = new Date(`${year}-${month}-${day}T00:00:00Z`);
  return calendar.getUTCFullYear() === Number(year) && calendar.getUTCMonth() + 1 === Number(month) && calendar.getUTCDate() === Number(day) &&
    Number(hour) < 24 && Number(minute) < 60 && Number(second) < 60 && Number(offsetHour) < 24 && Number(offsetMinute) < 60;
}

function validateManualReview(value) {
  if (!exactKeys(value, Object.keys(template)) || value.schemaVersion !== '1.0' || value.reportType !== 'laboratory-manual-review' ||
      value.fixtureVersion !== manifest.fixtureVersion || !exactKeys(value.environment, Object.keys(template.environment)) ||
      !Object.values(value.environment).every(nullableText) || !exactKeys(value.reviewer, ['attribution', 'authenticated']) ||
      !nullableText(value.reviewer.attribution) || value.reviewer.authenticated !== false || !Array.isArray(value.reviews)) fail();
  const expected = new Set(manifest.cases.filter(item => item.expected.outcome === 'manual').map(item => item.id));
  if (value.reviews.length !== expected.size) fail();
  const counts = { 'not-tested': 0, 'needs-review': 0, pass: 0, fail: 0, 'not-applicable': 0 };
  for (const review of value.reviews) {
    if (!exactKeys(review, ['caseId', 'status', 'checkedAt', 'observations', 'uncertainty']) || !expected.delete(review.caseId) ||
        !Object.hasOwn(counts, review.status) || !Array.isArray(review.observations) || review.observations.length > 100 ||
        !review.observations.every(text) || !nullableText(review.uncertainty)) fail();
    if (review.status === 'not-tested') {
      if (review.checkedAt !== null || review.observations.length) fail();
    } else {
      // An explicit timezone prevents silently interpreting a work timestamp in this machine's zone.
      if (!timestamp(review.checkedAt) || !review.observations.length ||
          !Object.values(value.environment).every(text) || review.status === 'needs-review' && !text(review.uncertainty)) fail();
    }
    counts[review.status]++;
  }
  return { type: 'laboratory-manual-review', fixtureVersion: value.fixtureVersion, cases: value.reviews.length, counts,
    reviewOutstanding: counts['not-tested'] + counts['needs-review'], attributionUnknown: value.reviewer.attribution === null,
    authenticated: false, humanResultsVerified: false };
}

function main(files) {
  if (!files.length || files.length > 100) {
    process.stderr.write('Supply 1–100 explicit manual-review JSON files. Inputs are never modified.\n'); return 2;
  }
  let bytes = 0;
  const results = files.map((file, index) => {
    try {
      const stat = fs.lstatSync(file); bytes += stat.size;
      if (!stat.isFile() || stat.size > maximumBytes || bytes > 20 * 1024 * 1024) fail();
      return { index: index + 1, valid: true, ...validateManualReview(JSON.parse(fs.readFileSync(file, 'utf8'))) };
    } catch {
      return { index: index + 1, valid: false, error: 'Input could not be read or validated. Original review was not changed.' };
    }
  });
  process.stdout.write(JSON.stringify({ readOnly: true, results }) + '\n');
  return results.every(item => item.valid) ? 0 : 1;
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { validateManualReview };
