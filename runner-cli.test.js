const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');

test('help works without profile files or browser dependencies', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'wellfound-help-'));
  try {
    const runner = path.join(folder, 'auto-apply-runner.js');
    fs.copyFileSync(path.join(__dirname, 'auto-apply-runner.js'), runner);
    for (const args of [['--help'], ['wellfound', '-h'], ['wellfound', '--live', '--help']]) {
      const result = spawnSync(process.execPath, [runner, ...args], { cwd: folder, encoding: 'utf8', timeout: 5000 });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /Usage:.*wellfound/);
      assert.match(result.stdout, /--live/);
      assert.match(result.stdout, /login/);
      assert.equal(result.stderr, '');
    }
    assert.deepEqual(fs.readdirSync(folder), ['auto-apply-runner.js']);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
