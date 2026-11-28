import test from 'node:test';
import assert from 'node:assert/strict';
import { checkVersionAvailable, packageVersionUrl, verifyPublishedVersion } from '../src/lib/registry.js';

test('packageVersionUrl encodes scoped package names safely', () => {
  assert.equal(packageVersionUrl('@nemesis-oss/sdk', '1.2.3'), 'https://registry.npmjs.org/%40nemesis-oss%2Fsdk/1.2.3');
});

test('checkVersionAvailable treats registry 404 as available and 200 as duplicate', async () => {
  const missing = await checkVersionAvailable('@scope/pkg', '1.0.0', { fetchImpl: async () => new Response('', { status: 404 }) });
  assert.equal(missing.available, true);
  const exists = await checkVersionAvailable('@scope/pkg', '1.0.0', { fetchImpl: async () => new Response('{}', { status: 200 }) });
  assert.equal(exists.available, false);
});

test('checkVersionAvailable fails closed on registry errors', async () => {
  await assert.rejects(() => checkVersionAvailable('pkg', '1.0.0', {
    fetchImpl: async () => new Response('', { status: 503 }),
  }), /refusing to assume/);
});

test('verifyPublishedVersion checks package identity, version and dist-tag', async () => {
  const fetchImpl = async (url) => {
    if (url.endsWith('/%40scope%2Fpkg/1.0.0')) return new Response(JSON.stringify({ name: '@scope/pkg', version: '1.0.0' }));
    return new Response(JSON.stringify({ name: '@scope/pkg', 'dist-tags': { latest: '1.0.0' } }));
  };
  const result = await verifyPublishedVersion('@scope/pkg', '1.0.0', { distTag: 'latest', fetchImpl });
  assert.deepEqual(result, { valid: true, name: '@scope/pkg', version: '1.0.0', distTag: 'latest' });
});

test('verifyPublishedVersion fails when the requested dist-tag points elsewhere', async () => {
  const fetchImpl = async (url) => url.endsWith('/pkg/1.0.0')
    ? new Response(JSON.stringify({ name: 'pkg', version: '1.0.0' }))
    : new Response(JSON.stringify({ name: 'pkg', 'dist-tags': { beta: '1.0.1' } }));
  await assert.rejects(() => verifyPublishedVersion('pkg', '1.0.0', { distTag: 'beta', fetchImpl }), /does not point/);
});


test('registry requests receive a bounded abort signal', async () => {
  let receivedSignal;
  await checkVersionAvailable('pkg', '1.0.0', {
    timeoutMs: 1234,
    fetchImpl: async (_url, options) => {
      receivedSignal = options.signal;
      return new Response('', { status: 404 });
    },
  });
  assert.ok(receivedSignal instanceof AbortSignal);
  assert.equal(receivedSignal.aborted, false);
});
