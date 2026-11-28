import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const artifactScript = join(repositoryRoot, 'scripts/create-release-artifact.mjs');

test('create-release-artifact builds one validated tarball and writes its checksum and outputs', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'npm-release-artifact-test-'));
  const packageDirectory = join(directory, 'package');
  const artifactDirectory = join(directory, 'artifacts');
  const outputFile = join(directory, 'github-output.txt');
  try {
    await mkdir(join(packageDirectory, 'dist'), { recursive: true });
    await mkdir(join(packageDirectory, 'bin'), { recursive: true });
    await writeFile(join(packageDirectory, 'README.md'), '# Fixture\n');
    await writeFile(join(packageDirectory, 'dist/index.js'), 'export const fixture = true;\n');
    await writeFile(join(packageDirectory, 'bin/fixture.js'), '#!/usr/bin/env node\n');
    await writeFile(join(packageDirectory, 'package.json'), JSON.stringify({
      name: '@nemesis-oss/release-fixture',
      version: '1.0.0',
      license: 'MIT',
      type: 'module',
      main: 'dist/index.js',
      bin: { fixture: 'bin/fixture.js' },
      files: ['dist/', 'bin/', 'README.md'],
      repository: { type: 'git', url: 'https://github.com/nemesis-oss/release-fixture.git' },
    }, null, 2));
    const result = spawnSync(process.execPath, [artifactScript], {
      cwd: directory,
      encoding: 'utf8',
      env: {
        ...process.env,
        NPM_RELEASE_PACKAGE_DIRECTORY: packageDirectory,
        NPM_RELEASE_ARTIFACT_DIRECTORY: artifactDirectory,
        GITHUB_OUTPUT: outputFile,
      },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const entries = await readdir(artifactDirectory);
    const tarballs = entries.filter((entry) => entry.endsWith('.tgz'));
    assert.equal(tarballs.length, 1);
    assert.ok(entries.includes('SHA256SUMS'));
    const tarball = await readFile(join(artifactDirectory, tarballs[0]));
    const checksum = createHash('sha256').update(tarball).digest('hex');
    assert.match(await readFile(join(artifactDirectory, 'SHA256SUMS'), 'utf8'), new RegExp(`^${checksum}  ${tarballs[0]}\\n$`));
    const outputs = await readFile(outputFile, 'utf8');
    assert.match(outputs, /package_name=@nemesis-oss\/release-fixture/);
    assert.match(outputs, /package_version=1\.0\.0/);
    assert.match(outputs, new RegExp(`sha256=${checksum}`));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
