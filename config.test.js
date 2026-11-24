const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'config.js'), 'utf8');

function loadConfig(envText) {
  const context = {
    __dirname,
    module: { exports: {} },
    process: { env: {} },
    console: { warn() {} },
    require(name) {
      if (name === 'fs') {
        return { existsSync: () => true, readFileSync: () => envText };
      }
      return require(name);
    },
  };
  vm.runInNewContext(source, context, { filename: 'config.js' });
  return context.module.exports;
}

test('legacy password values are not exposed to the runner', () => {
  const config = loadConfig('NAME=Example\nEMAIL=profile@example.com\nGOOGLE_PASSWORD=fixture-not-a-real-password\n');
  assert.equal(Object.hasOwn(config.CREDS, 'password'), false);
  assert.equal(JSON.stringify(config).includes('fixture-not-a-real-password'), false);
});

test('the account email and candidate profile remain separate', () => {
  const config = loadConfig('NAME=Example\nEMAIL=profile@example.com\nGOOGLE_EMAIL=login@example.com\n');
  assert.equal(config.CREDS.email, 'login@example.com');
  assert.equal(config.CV.email, 'profile@example.com');
  assert.equal(config.CV.name, 'Example');
});

test('the profile email is used when no separate account email is set', () => {
  const config = loadConfig('NAME=Example\nEMAIL=profile@example.com\n');
  assert.equal(config.CREDS.email, 'profile@example.com');
});
