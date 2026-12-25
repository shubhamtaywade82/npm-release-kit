import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { yamlQuotedContents } from '../src/cli.js';

const packageRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const cliPath = join(packageRoot, 'bin/npm-release-kit.js');

async function withTempPackage(run) {
  const directory = await mkdtemp(join(tmpdir(), 'npm-release-kit-test-'));
  try {
    await writeFile(join(directory, 'package.json'), JSON.stringify({
      name: '@nemesis-oss/test-package',
      version: '1.2.3',
      license: 'MIT',
      repository: { type: 'git', url: 'git+https://github.com/nemesis-oss/test-package.git' },
      packageManager: 'pnpm@9.1.0',
      scripts: { test: 'node --test', build: 'node build.js' },
    }, null, 2));
    await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function runCli(cwd, args) {
  return spawnSync(process.execPath, [cliPath, ...args], { cwd, encoding: 'utf8' });
}

test('init creates a package config and a rendered Release Please caller workflow', async () => {
  await withTempPackage(async (directory) => {
    const result = runCli(directory, ['init', '--workflow', 'release-please']);
    assert.equal(result.status, 0, result.stderr || result.stdout);

    const config = JSON.parse(await readFile(join(directory, '.npm-release-kit.json'), 'utf8'));
    assert.equal(config.packageManager, 'pnpm');
    assert.equal(config.verifyScript, 'test');
    assert.equal(config.buildScript, '');
    assert.equal(config.release.trustedWorkflowFile, 'release-please.yml');

    const workflow = await readFile(join(directory, '.github/workflows/release-please.yml'), 'utf8');
    assert.match(workflow, /npm-release-kit\/\.github\/workflows\/npm-publish\.yml@v0\.2\.2/);
    assert.match(workflow, /package-manager: "pnpm"/);
    assert.match(workflow, /verify-script: "test"/);
    assert.doesNotMatch(workflow, /\{\{[A-Z_]+\}\}/);
  });
});

test('init can generate the manual caller workflow and set a separate build script', async () => {
  await withTempPackage(async (directory) => {
    const result = runCli(directory, ['init', '--workflow', 'manual', '--build-script', 'build']);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const config = JSON.parse(await readFile(join(directory, '.npm-release-kit.json'), 'utf8'));
    assert.equal(config.release.provider, 'manual');
    assert.equal(config.release.trustedWorkflowFile, 'release-manual.yml');
    assert.equal(config.buildScript, 'build');
    const workflow = await readFile(join(directory, '.github/workflows/release-manual.yml'), 'utf8');
    assert.match(workflow, /trusted-workflow-file: "release-manual.yml"/);
    assert.match(workflow, /ref: \$\{\{ github.sha \}\}/);
  });
});

test('init refuses to overwrite generated files unless --force is passed', async () => {
  await withTempPackage(async (directory) => {
    const first = runCli(directory, ['init', '--workflow', 'release-please']);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const second = runCli(directory, ['init', '--workflow', 'release-please']);
    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /already exists/);
    const forced = runCli(directory, ['init', '--workflow', 'release-please', '--force']);
    assert.equal(forced.status, 0, forced.stderr || forced.stdout);
  });
});

test('preview proposes a version without modifying package.json', async () => {
  await withTempPackage(async (directory) => {
    const result = runCli(directory, ['preview', '--bump', 'minor']);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Proposed:\s+1\.3\.0/);
    const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
    assert.equal(manifest.version, '1.2.3');
  });
});

test('dispatch accepts valid workflow filenames and rejects invalid ones', async () => {
  await withTempPackage(async (directory) => {
    const binDir = join(directory, 'fake-bin');
    const logPath = join(directory, 'gh-args.txt');
    await mkdir(binDir, { recursive: true });
    const ghPath = join(binDir, 'gh');
    await writeFile(ghPath, `#!/bin/sh\nprintf '%s\\n' "$@" > "${logPath}"\n`, 'utf8');
    await chmod(ghPath, 0o755);

    const env = { ...process.env, PATH: `${binDir}:${process.env.PATH ?? ''}` };
    const ok = spawnSync(process.execPath, [cliPath, 'dispatch', '--workflow', 'release-please.yml', '--ref', 'main', '--tag', 'latest'], { cwd: directory, env, encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stderr || ok.stdout);
    assert.equal(await readFile(logPath, 'utf8'), 'workflow\nrun\nrelease-please.yml\n--ref\nmain\n-f\ntag=latest\n');

    const bad = spawnSync(process.execPath, [cliPath, 'dispatch', '--workflow', '../evil.yml'], { cwd: directory, env, encoding: 'utf8' });
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /Use --workflow/);

    const badSlash = spawnSync(process.execPath, [cliPath, 'dispatch', '--workflow', 'release-please\\yml'], { cwd: directory, env, encoding: 'utf8' });
    assert.notEqual(badSlash.status, 0);
  });
});

test('yamlQuotedContents single-escapes YAML double-quoted characters', () => {
  assert.equal(yamlQuotedContents('a\\b"c\nd\re'), 'a\\\\b\\"c\\nd\\re');
});
