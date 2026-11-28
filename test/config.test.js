import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, validateConfig } from '../src/lib/config.js';

test('validateConfig accepts the documented default configuration', () => {
  assert.deepEqual(validateConfig(structuredClone(DEFAULT_CONFIG)), structuredClone(DEFAULT_CONFIG));
});

test('validateConfig rejects unsafe paths and unsupported package managers', () => {
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), packageManager: 'yarn' }), /packageManager/);
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), packageDirectory: '../outside' }), /packageDirectory/);
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), installDirectory: '/tmp' }), /installDirectory/);
});

test('validateConfig rejects shell-like script values and invalid trusted workflow names', () => {
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), verifyScript: 'test; echo hacked' }), /verifyScript/);
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), release: { ...DEFAULT_CONFIG.release, trustedWorkflowFile: '../publish.yml' } }), /trustedWorkflowFile/);
});

test('validateConfig requires a quality gate and a valid default dist-tag', () => {
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), verifyScript: '' }), /verifyScript/);
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), publish: { ...DEFAULT_CONFIG.publish, defaultTag: '1.2.3' } }), /defaultTag/);
});


test('validateConfig enforces the documented Node 22.14 minimum and public publishing contract', () => {
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), nodeVersion: '22.13.0' }), /Node 22/);
  assert.throws(() => validateConfig({ ...structuredClone(DEFAULT_CONFIG), publish: { ...DEFAULT_CONFIG.publish, access: 'restricted' } }), /publish.access/);
  assert.equal(validateConfig({ ...structuredClone(DEFAULT_CONFIG), nodeVersion: '22.14.0' }).nodeVersion, '22.14.0');
});
