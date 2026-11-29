import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = await readFile(resolve(repositoryRoot, '.github/workflows/npm-publish.yml'), 'utf8');

function section(name, nextName) {
  const start = workflow.indexOf(`  ${name}:`);
  assert.notEqual(start, -1, `missing ${name} job`);
  const end = nextName ? workflow.indexOf(`  ${nextName}:`, start + 1) : workflow.length;
  return workflow.slice(start, end === -1 ? workflow.length : end);
}

test('verification job has no OIDC publish permission', () => {
  const verify = section('verify', 'publish');
  assert.match(verify, /permissions:\s+contents: read/);
  assert.doesNotMatch(verify, /id-token:\s*write/);
  assert.match(verify, /npm ci --ignore-scripts/);
  assert.match(verify, /create-release-artifact\.mjs/);
  assert.match(verify, /actions\/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9/);
});

test('OIDC publish job receives only the verified tarball and does not run consumer scripts', () => {
  const publish = section('publish');
  assert.match(publish, /id-token: write/);
  assert.match(publish, /actions\/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333/);
  assert.match(publish, /working-directory: \.release-artifacts\s+run: sha256sum --check SHA256SUMS/);
  assert.match(publish, /npm publish .*\$NPM_RELEASE_TARBALL.*--ignore-scripts/);
  assert.doesNotMatch(publish, /npm ci|npm run|pnpm run/);
});

test('npm publish is pinned to the public npm registry and shell inputs are passed through environment', () => {
  const publish = section('publish');
  assert.match(publish, /--registry https:\/\/registry\.npmjs\.org\//);
  assert.match(publish, /EXPECTED_WORKFLOW_FILE: \$\{\{ inputs\.trusted-workflow-file \}\}/);
  assert.doesNotMatch(publish, /npm publish .*\$\{\{/);
});
