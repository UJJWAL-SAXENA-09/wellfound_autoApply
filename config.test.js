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

test('missing compensation and notice data leave derived answers blank', () => {
  const { CV } = loadConfig('NAME=Example\nEMAIL=profile@example.com\n');
  assert.equal(CV.currentSalary, '');
  assert.equal(CV.expectedSalary, '');
  assert.equal(CV.startDate, '');
});

test('explicit compensation and notice values retain their formatting', () => {
  const { CV } = loadConfig('NAME=Example\nEMAIL=profile@example.com\nCURRENT_CTC=0\nEXPECTED_CTC=12.5\nNOTICE_PERIOD=30 days\n');
  assert.equal(CV.currentSalary, '0 LPA');
  assert.equal(CV.expectedSalary, '12.5 LPA');
  assert.equal(CV.startDate, 'I can start within 30 days.');
});

test('work authorization is not assumed when no answer is supplied', () => {
  const { CV } = loadConfig('NAME=Example\nEMAIL=profile@example.com\n');
  assert.equal(CV.workAuth, '');
});

test('an explicit work-authorization answer is preserved', () => {
  const answer = 'I need sponsorship for this role.';
  const { CV } = loadConfig(`NAME=Example\nEMAIL=profile@example.com\nWORK_AUTH=${answer}\n`);
  assert.equal(CV.workAuth, answer);
});

test('the combined link answer is blank when no URLs are configured', () => {
  assert.equal(loadConfig('NAME=Example\n').CV.links, '');
});

test('the combined link answer omits unconfigured profiles', () => {
  const { CV } = loadConfig('LINKEDIN_URL=https://www.linkedin.com/in/example\n');
  assert.equal(CV.links, 'LinkedIn: https://www.linkedin.com/in/example');
});

test('the combined link answer preserves supplied URLs and ordering', () => {
  const { CV } = loadConfig('GITHUB_URL=https://github.com/example\nLINKEDIN_URL=https://www.linkedin.com/in/example\nPORTFOLIO_URL=https://example.com\n');
  assert.equal(CV.links, 'GitHub: https://github.com/example | LinkedIn: https://www.linkedin.com/in/example | Portfolio: https://example.com');
});
