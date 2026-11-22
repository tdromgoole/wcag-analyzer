// Test-lane-only compatibility setting for the pinned Windows Guidepup release.
// Its launch timeout is not publicly configurable. Do not modify node_modules.
const path = require('node:path');
const packageFile = require.resolve('@guidepup/guidepup/package.json');
if (require(packageFile).version !== '0.40.0') throw new Error('Review the NVDA startup-timeout shim after upgrading Guidepup.');
require(path.join(path.dirname(packageFile), 'lib/constants.js')).DEFAULT_RUNNING_TIMEOUT = 90000;
