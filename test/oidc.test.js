import test from 'node:test';
import assert from 'node:assert/strict';
import { callerWorkflowFile } from '../src/lib/oidc.js';

const repository = 'shubhamtaywade82/ollama-sdk';

test('returns the caller filename for a branch ref, not the branch name', () => {
  const ref = `${repository}/.github/workflows/release-please.yml@refs/heads/main`;
  assert.equal(callerWorkflowFile(ref), 'release-please.yml');
});

test('returns the caller filename for a tag ref', () => {
  const ref = `${repository}/.github/workflows/release-please.yml@refs/tags/v0.2.0`;
  assert.equal(callerWorkflowFile(ref), 'release-please.yml');
});

test('handles branch names that contain slashes', () => {
  const ref = `${repository}/.github/workflows/release-manual.yml@refs/heads/canary/kit-run`;
  assert.equal(callerWorkflowFile(ref), 'release-manual.yml');
});

test('handles a ref with no @ separator by using the last path segment', () => {
  assert.equal(callerWorkflowFile(`${repository}/.github/workflows/release-please.yml`), 'release-please.yml');
});

test('returns undefined for a missing or empty claim', () => {
  assert.equal(callerWorkflowFile(undefined), undefined);
  assert.equal(callerWorkflowFile(null), undefined);
  assert.equal(callerWorkflowFile(''), undefined);
  assert.equal(callerWorkflowFile(42), undefined);
});

test('returns undefined when the ref has no path before the @', () => {
  assert.equal(callerWorkflowFile('@refs/heads/main'), undefined);
});
