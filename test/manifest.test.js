import test from 'node:test';
import assert from 'node:assert/strict';
import { getExportTargets, parseRepositoryUrl, validatePackageManifest } from '../src/lib/manifest.js';

const validManifest = {
  name: '@nemesis-oss/example-sdk',
  version: '1.2.3',
  license: 'MIT',
  repository: { type: 'git', url: 'git+https://github.com/nemesis-oss/example-sdk.git' },
  main: './dist/index.cjs',
  module: './dist/index.js',
  types: './dist/index.d.ts',
  exports: {
    '.': { import: { types: './dist/index.d.ts', default: './dist/index.js' }, require: { default: './dist/index.cjs' } },
    './package.json': './package.json',
    './feature': ['./dist/feature.js', null],
  },
};

test('validatePackageManifest accepts a correctly formed public package', () => {
  const result = validatePackageManifest(validManifest, {
    expectedName: '@nemesis-oss/example-sdk',
    expectedRepository: 'github.com/nemesis-oss/example-sdk',
    access: 'public',
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test('validatePackageManifest rejects private packages, invalid names, versions, and mismatches', () => {
  const result = validatePackageManifest({ ...validManifest, name: 'Example', version: 'v1.2.3', private: true }, {
    expectedName: '@nemesis-oss/example-sdk',
  });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /lowercase npm package name/);
  assert.match(result.errors.join(' '), /strict SemVer/);
  assert.match(result.errors.join(' '), /private/);
  assert.match(result.errors.join(' '), /Package name mismatch/);
});

test('validatePackageManifest rejects public publishing when package is restricted', () => {
  const result = validatePackageManifest({ ...validManifest, publishConfig: { access: 'restricted' } }, { access: 'public' });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /restricted/);
});

test('parseRepositoryUrl supports git+https URLs and rejects unsupported schemes', () => {
  assert.equal(parseRepositoryUrl(validManifest.repository).hostname, 'github.com');
  assert.equal(parseRepositoryUrl({ url: 'file:///tmp/repo' }), null);
});

test('getExportTargets includes conditional ESM, CJS, and type exports without package.json', () => {
  assert.deepEqual(getExportTargets(validManifest), [
    'dist/feature.js',
    'dist/index.cjs',
    'dist/index.d.ts',
    'dist/index.js',
  ]);
});


test('getExportTargets includes CLI bin paths and relative fields without a leading dot slash', () => {
  const targets = getExportTargets({
    main: 'dist/index.js',
    bin: { 'sample-cli': 'bin/cli.js' },
    exports: { '.': { import: './dist/index.js', types: './dist/index.d.ts' } },
  });
  assert.deepEqual(targets, ['bin/cli.js', 'dist/index.d.ts', 'dist/index.js']);
});
