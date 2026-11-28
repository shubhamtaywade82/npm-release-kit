import test from 'node:test';
import assert from 'node:assert/strict';
import { bumpSemver, formatSemver, parseSemver } from '../src/lib/semver.js';

test('parseSemver parses stable, prerelease, and build metadata versions', () => {
  assert.deepEqual(parseSemver('2.4.1'), {
    major: 2, minor: 4, patch: 1, prerelease: [], build: [],
  });
  assert.deepEqual(parseSemver('1.2.3-beta.4+sha.abc'), {
    major: 1, minor: 2, patch: 3, prerelease: ['beta', '4'], build: ['sha', 'abc'],
  });
});

test('parseSemver rejects non-strict and leading-zero versions', () => {
  for (const version of ['v1.2.3', '1.2', '01.2.3', '1.02.3', '1.2.03', '1.2.3-01', ' 1.2.3', '1.2.3 ']) {
    assert.equal(parseSemver(version), null, `${version} should be rejected`);
  }
});

test('formatSemver preserves prerelease and build identifiers', () => {
  assert.equal(formatSemver({ major: 1, minor: 2, patch: 3, prerelease: ['rc', '1'], build: ['123'] }), '1.2.3-rc.1+123');
});

test('bumpSemver applies patch, minor, and major bumps', () => {
  assert.equal(bumpSemver('1.2.3', 'patch'), '1.2.4');
  assert.equal(bumpSemver('1.2.3', 'minor'), '1.3.0');
  assert.equal(bumpSemver('1.2.3', 'major'), '2.0.0');
});

test('bumpSemver removes a prerelease suffix on stable bumps', () => {
  assert.equal(bumpSemver('1.2.3-beta.2', 'patch'), '1.2.4');
});

test('bumpSemver increments a prerelease sequence and starts a prerelease from stable', () => {
  assert.equal(bumpSemver('1.2.3-beta.2', 'prerelease', 'beta'), '1.2.3-beta.3');
  assert.equal(bumpSemver('1.2.3', 'prerelease', 'next'), '1.2.4-next.0');
  assert.equal(bumpSemver('1.2.3-rc', 'prerelease', 'rc'), '1.2.3-rc.0');
});

test('bumpSemver rejects invalid bump types and prerelease identifiers', () => {
  assert.throws(() => bumpSemver('1.2.3', 'hotfix'), /Unsupported bump type/);
  assert.throws(() => bumpSemver('1.2.3', 'prerelease', 'bad id'), /Invalid prerelease identifier/);
});
