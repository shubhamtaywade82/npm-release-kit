import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { bumpSemver, parseSemver } from './lib/semver.js';
import { assertDistTag } from './lib/dist-tag.js';
import { validatePackageManifest } from './lib/manifest.js';
import { inspectPack, runPackInspection } from './lib/pack.js';
import { DEFAULT_CONFIG, loadConfig, validateConfig } from './lib/config.js';
import { checkVersionAvailable, verifyPublishedVersion } from './lib/registry.js';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(args) {
  const [command = 'help', ...rest] = args;
  const options = {};
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (!token.startsWith('--')) throw new Error(`Unexpected argument: \${token}`);
    const [rawKey, inlineValue] = token.slice(2).split('=', 2);
    const key = rawKey.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    if (inlineValue !== undefined) options[key] = inlineValue;
    else if (rest[index + 1] && !rest[index + 1].startsWith('--')) options[key] = rest[++index];
    else options[key] = true;
  }
  return { command, options };
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function loadManifest(packageDirectory = '.') {
  const path = resolve(packageDirectory, 'package.json');
  try {
    return { manifest: await readJson(path), path };
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`package.json not found at \${path}.`);
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in \${path}: \${error.message}`);
    throw error;
  }
}

function printCheck(name, passed, detail = '') {
  const mark = passed ? 'PASS' : 'FAIL';
  console.log(`  [\${mark}] \${name}\${detail ? ` — \${detail}` : ''}`);
}

function yamlQuotedContents(value) {
  return String(value).replaceAll('\\\\', '\\\\\\\\').replaceAll('"', '\\\\"').replaceAll('\n', '\\\\n').replaceAll('\r', '\\\\r');
}

async function commandInit(options) {
  const configPath = resolve(options.config ?? '.npm-release-kit.json');
  const packageDirectory = options.packageDirectory ?? '.';
  const workflowKind = options.workflow;
  if (workflowKind && !['release-please', 'manual'].includes(workflowKind)) {
    throw new Error('--workflow must be "release-please" or "manual".');
  }
  const { manifest } = await loadManifest(packageDirectory);
  const scripts = manifest.scripts ?? {};
  const verifyScript = ['verify:release', 'verify', 'check', 'test'].find((name) => scripts[name]);
  if (!verifyScript) throw new Error('No release verification script found. Add a script (verify:release, verify, check, or test) before initializing the release kit.');

  const config = {
    ...DEFAULT_CONFIG,
    packageManager: manifest.packageManager?.startsWith('pnpm@') ? 'pnpm' : 'npm',
    nodeVersion: options.nodeVersion ?? '24',
    verifyScript,
    buildScript: options.buildScript ?? '',
    packageDirectory,
    installDirectory: options.installDirectory ?? '.',
    publish: { ...DEFAULT_CONFIG.publish },
    release: {
      ...DEFAULT_CONFIG.release,
      provider: workflowKind === 'manual' ? 'manual' : 'release-please',
      trustedWorkflowFile: workflowKind === 'manual' ? 'release-manual.yml' : 'release-please.yml',
      kitRef: options.kitRef ?? DEFAULT_CONFIG.release.kitRef,
    },
  };
  if (workflowKind) {
    const templateName = workflowKind === 'manual' ? 'release-manual.yml' : 'release-please.yml';
    const workflowDirectory = resolve(options.workflowDirectory ?? '.github/workflows');
    const workflowPath = resolve(workflowDirectory, templateName);
    if (workflowPath !== workflowDirectory && !workflowPath.startsWith(`\${workflowDirectory}\${sep}`)) {
      throw new Error('Workflow path must remain inside the selected workflow directory.');
    }
    for (const path of [configPath, workflowPath]) {
      try {
        await access(path);
        if (!options.force) throw new Error(`\${path} already exists. Use --force to replace it.`);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    validateConfig(config);
    const template = await readFile(resolve(PACKAGE_ROOT, 'templates', templateName), 'utf8');
    const replacements = {
      KIT_REF: config.release.kitRef,
      PACKAGE_DIRECTORY: yamlQuotedContents(config.packageDirectory),
      INSTALL_DIRECTORY: yamlQuotedContents(config.installDirectory),
      PACKAGE_MANAGER: yamlQuotedContents(config.packageManager),
      NODE_VERSION: yamlQuotedContents(config.nodeVersion),
      VERIFY_SCRIPT: yamlQuotedContents(config.verifyScript),
      BUILD_SCRIPT: yamlQuotedContents(config.buildScript),
      TRUSTED_WORKFLOW_FILE: yamlQuotedContents(config.release.trustedWorkflowFile),
    };
    const workflow = Object.entries(replacements).reduce(
      (content, [key, value]) => content.replaceAll(`{{\${key}}}`, value),
      template,
    );
    await mkdir(dirname(workflowPath), { recursive: true });
    await writeFile(workflowPath, workflow, 'utf8');
    console.log(`Created \${workflowPath}`);
  } else {
    try {
      await access(configPath);
      if (!options.force) throw new Error(`\${configPath} already exists. Use --force to replace it.`);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }

  validateConfig(config);
  await mkdir(dirname(configPath), { recursive: true });
  await writeFile(configPath, `\${JSON.stringify(config, null, 2)}\n`, 'utf8');
  console.log(`Created \${configPath}`);
  console.log(`Detected package: \${manifest.name ?? '(name missing)'}@\${manifest.version ?? '(version missing)'}`);
  console.log(`Package manager: \${config.packageManager}`);
  console.log(`Verification script: \${verifyScript}`);
  console.log(`Build script: \${config.buildScript || '(included in verification or not configured)'}`);
  console.log(`Trusted workflow: \${config.release.trustedWorkflowFile}`);
  console.log(`Kit ref: \${config.release.kitRef}`);
  console.log('Review the generated config and caller workflow before enabling npm Trusted Publishing.');
}

async function commandCheck(options) {
  let config = null;
  const configPath = options.config ?? '.npm-release-kit.json';
  try {
    await access(resolve(configPath));
    config = await loadConfig(configPath);
  } catch (error) {
    if (options.config || error.code !== 'ENOENT') throw error;
  }
  const packageDirectory = options.packageDirectory ?? config?.packageDirectory ?? '.';
  const { manifest } = await loadManifest(packageDirectory);
  const validation = validatePackageManifest(manifest, {
    expectedName: options.expectedName,
    expectedRepository: options.expectedRepository,
    access: config?.publish.access,
  });
  console.log(`\nNPM Release Preflight: \${manifest.name ?? '(unknown package)'}@\${manifest.version ?? '(unknown version)'}`);
  printCheck('Package manifest', validation.valid, validation.valid ? 'metadata is valid' : 'metadata errors found');
  for (const warning of validation.warnings) console.warn(`  [WARN] \${warning}`);
  for (const error of validation.errors) console.error(`  [FAIL] \${error}`);

  if (config?.verifyScript && !manifest.scripts?.[config.verifyScript]) {
    printCheck('Verification script', false, `"\${config.verifyScript}" is not defined in package.json`);
    validation.errors.push(`Missing verification script: \${config.verifyScript}`);
  } else if (config?.verifyScript) {
    printCheck('Verification script', true, config.verifyScript);
  }
  if (options.skipPack) {
    console.log('  [SKIP] npm pack inspection (requested with --skip-pack)');
  } else {
    try {
      const packJson = runPackInspection({ cwd: resolve(packageDirectory) });
      const pack = inspectPack(manifest, packJson);
      printCheck('npm tarball', pack.valid, `\${pack.fileCount} files, \${(pack.unpackedSize / 1024).toFixed(1)} KiB unpacked`);
      for (const error of pack.errors) console.error(`  [FAIL] \${error}`);
      validation.errors.push(...pack.errors);
    } catch (error) {
      printCheck('npm tarball', false, error.message);
      validation.errors.push(error.message);
    }
  }

  if (!options.skipRegistry && options.checkRegistry) {
    try {
      const available = await checkVersionAvailable(manifest.name, manifest.version);
      printCheck('Registry version availability', available.available, available.reason ?? 'version is not published yet');
      if (!available.available) validation.errors.push(available.reason);
    } catch (error) {
      printCheck('Registry version availability', false, error.message);
      validation.errors.push(error.message);
    }
  }

  const git = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' });
  if (git.status === 0) {
    const clean = git.stdout.trim().length === 0;
    printCheck('Git working tree', clean, clean ? 'clean' : 'uncommitted changes detected');
    if (!clean && options.ci) validation.errors.push('Git working tree must be clean in CI release mode.');
  }

  if (validation.errors.length) throw new Error(`Release preflight failed with \${validation.errors.length} error(s).`);
  console.log('\n✔ Release preflight passed.');
}

async function commandPreview(options) {
  const packageDirectory = options.packageDirectory ?? '.';
  const { manifest } = await loadManifest(packageDirectory);
  const bump = options.bump ?? 'patch';
  const nextVersion = options.version ?? bumpSemver(manifest.version, bump, options.preid ?? 'beta');
  if (!parseSemver(nextVersion)) throw new Error(`Invalid target version: \${nextVersion}`);
  const distTag = options.tag ?? (bump === 'prerelease' ? options.preid ?? 'beta' : 'latest');
  assertDistTag(distTag);
  console.log('\nNPM Release Preview');
  console.log(`  Package:       \${manifest.name}`);
  console.log(`  Current:       \${manifest.version}`);
  console.log(`  Proposed:      \${nextVersion}`);
  console.log(`  Bump:          \${bump}`);
  console.log(`  Dist-tag:      \${distTag}`);
  console.log(`  Registry:      https://registry.npmjs.org`);
  console.log('\nNo files were modified. Versioning remains owned by the repository release process.');
}

async function commandVerifyPublished(options) {
  const { manifest } = await loadManifest(options.packageDirectory ?? '.');
  const version = options.version ?? manifest.version;
  const distTag = options.tag;
  const result = await verifyPublishedVersion(manifest.name, version, { distTag });
  console.log(`✔ Verified \${result.name}@\${result.version}\${distTag ? ` (\${distTag})` : ''} on npm.`);
}

async function commandDispatch(options) {
  let workflow = options.workflow;
  if (!workflow) {
    const config = await loadConfig(options.config ?? '.npm-release-kit.json');
    workflow = config.release.trustedWorkflowFile;
  }
  if (!/^[A-Za-z0-9._-]+\\.ya?ml$/.test(workflow)) {
    throw new Error('Use --workflow with a workflow filename such as release-please.yml or release-manual.yml.');
  }
  const ref = options.ref ?? 'main';
  if (!/^[A-Za-z0-9._/-]+$/.test(ref) || ref.includes('..')) throw new Error(`Invalid Git ref: \${ref}`);
  const tag = assertDistTag(options.tag ?? 'latest');
  const args = ['workflow', 'run', workflow, '--ref', ref, '-f', `tag=\${tag}`];
  const result = spawnSync('gh', args, { encoding: 'utf8', stdio: 'inherit', windowsHide: true });
  if (result.error) throw new Error(`Unable to run GitHub CLI (gh): \${result.error.message}`);
  if (result.status !== 0) throw new Error(`GitHub workflow dispatch failed with exit code \${result.status}.`);
  console.log(`✔ Dispatched \${workflow} on \${ref} with dist-tag "\${tag}".`);
}

function printHelp() {
  console.log(`npm-release-kit — secure npm release tooling

Commands:
  init [--force] [--package-directory .] [--config .npm-release-kit.json]
      Create a repository release configuration.

  check [--config path] [--package-directory path] [--skip-pack] [--check-registry] [--ci]
      Validate package metadata, configured scripts, tarball files and optional registry availability.

  preview [--bump patch|minor|major|prerelease] [--preid beta] [--version x.y.z] [--tag latest]
      Preview a release version and dist-tag without modifying files.

  dispatch [--workflow release-please.yml] [--ref main] [--tag latest] [--config path]
      Dispatch a configured GitHub Actions workflow using the GitHub CLI.

  verify-published [--version x.y.z] [--tag latest]
      Verify a version and optional dist-tag on the npm registry.

  help
      Show this help.

The CLI never edits versions, creates tags, or publishes from a local machine.
Use the repository's reviewed GitHub Actions workflow for publication via OIDC.`);
}

export async function runCli(args) {
  const { command, options } = parseArgs(args);
  if (command === 'init') return commandInit(options);
  if (command === 'check') return commandCheck(options);
  if (command === 'preview') return commandPreview(options);
  if (command === 'verify-published') return commandVerifyPublished(options);
  if (command === 'dispatch') return commandDispatch(options);
  if (command === 'help' || command === '--help' || command === '-h') return printHelp();
  throw new Error(`Unknown command "\${command}". Run "npm-release-kit help".`);
}
