const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function fixtureForeground(expectedTitle, { browserProcessId = 0, activate = false } = {}) {
  if (!Number.isSafeInteger(browserProcessId) || browserProcessId < 0 || activate && !browserProcessId) throw new Error('INVALID_BROWSER_PROCESS');
  const source = fs.readFileSync(path.join(__dirname, 'foreground-window.ps1'), 'utf8');
  const encoded = Buffer.from(expectedTitle, 'utf16le').toString('base64');
  // Inline invocation is supported by the existing Windows test helpers. It
  // does not alter machine execution policy or require a signed script file.
  return JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-Command', `& {\n${source}\n} -ExpectedTitleBase64 '${encoded}' -BrowserProcessId ${browserProcessId}${activate ? ' -Activate' : ''}`], { encoding: 'utf8', windowsHide: true }));
}
module.exports = { fixtureForeground };
