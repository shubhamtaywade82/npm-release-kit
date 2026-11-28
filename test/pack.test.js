import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectPack } from '../src/lib/pack.js';

const manifest = {
  main: './dist/index.cjs',
  module: './dist/index.js',
  types: './dist/index.d.ts',
  exports: { '.': { import: { types: './dist/index.d.ts', default: './dist/index.js' }, require: { default: './dist/index.cjs' } } },
};

function pack(files) {
  return [{ files: files.map((path) => ({ path })), size: 1024, unpackedSize: 4096 }];
}

test('inspectPack accepts a tarball containing all entry points and a README', () => {
  const result = inspectPack(manifest, pack(['README.md', 'dist/index.js', 'dist/index.cjs', 'dist/index.d.ts']));
  assert.equal(result.valid, true);
  assert.equal(result.fileCount, 4);
  assert.deepEqual(result.errors, []);
});

test('inspectPack rejects missing runtime and type entry points', () => {
  const result = inspectPack(manifest, pack(['README.md', 'dist/index.js']));
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /dist\/index.cjs/);
  assert.match(result.errors.join(' '), /dist\/index.d.ts/);
});

test('inspectPack rejects packages without a README or packed files', () => {
  assert.equal(inspectPack(manifest, pack(['dist/index.js'])).valid, false);
  assert.equal(inspectPack(manifest, [{ files: [], size: 0, unpackedSize: 0 }]).valid, false);
});
