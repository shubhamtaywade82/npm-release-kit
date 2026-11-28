import test from 'node:test';
import assert from 'node:assert/strict';
import { assertDistTag, validateDistTag } from '../src/lib/dist-tag.js';

test('validateDistTag accepts common npm dist-tags', () => {
  for (const tag of ['latest', 'next', 'beta', 'rc.2', 'internal_build-3']) {
    assert.equal(validateDistTag(tag).valid, true, `${tag} should be accepted`);
  }
});

test('validateDistTag rejects invalid characters, empty values, and SemVer versions', () => {
  for (const tag of ['', '-latest', '.latest', 'latest; rm -rf /', '1.2.3', '1.2.3-beta.1', 'a'.repeat(215)]) {
    assert.equal(validateDistTag(tag).valid, false, `${tag} should be rejected`);
  }
});

test('assertDistTag returns the validated value or throws a useful error', () => {
  assert.equal(assertDistTag('beta'), 'beta');
  assert.throws(() => assertDistTag('1.2.3'), /cannot be a valid semantic version/);
});
