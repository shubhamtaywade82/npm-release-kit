import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validateDistTag } from './dist-tag.js';

export const DEFAULT_CONFIG = Object.freeze({
  $schema: 'https://raw.githubusercontent.com/shubhamtaywade82/npm-release-kit/main/schemas/config.schema.json',
  packageManager: 'npm',
  nodeVersion: '24',
  packageDirectory: '.',
  installDirectory: '.',
  verifyScript: 'verify:release',
  buildScript: '',
  publish: {
    access: 'public',
    defaultTag: 'latest',
    provenance: true,
    trustedPublishing: true,
  },
  release: {
    provider: 'release-please',
    trustedWorkflowFile: 'release-please.yml',
    kitRef: 'c420c1539a470d0784978cc6d8c7036693bb5b79',
    tagPrefix: 'v',
  },
});

export async function loadConfig(configPath = '.npm-release-kit.json') {
  const absolutePath = resolve(configPath);
  let parsed;
  try {
    parsed = JSON.parse(await readFile(absolutePath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`Release config not found at ${absolutePath}. Run "npm-release-kit init" first.`);
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in ${absolutePath}: ${error.message}`);
    throw error;
  }
  const config = {
    ...DEFAULT_CONFIG,
    ...parsed,
    publish: { ...DEFAULT_CONFIG.publish, ...(parsed.publish ?? {}) },
    release: { ...DEFAULT_CONFIG.release, ...(parsed.release ?? {}) },
  };
  validateConfig(config);
  return config;
}

export function validateConfig(config) {
  const errors = [];
  if (!['npm', 'pnpm'].includes(config.packageManager)) errors.push('packageManager must be "npm" or "pnpm".');
  const nodeVersionMatch = typeof config.nodeVersion === 'string'
    ? /^(22|24)(?:\.(\d+)(?:\.(\d+))?)?$/.exec(config.nodeVersion)
    : null;
  if (!nodeVersionMatch || (nodeVersionMatch[1] === '22' && nodeVersionMatch[2] !== undefined && Number(nodeVersionMatch[2]) < 14)) {
    errors.push('nodeVersion must be Node 22 (22.14.0+) or Node 24.');
  }
  for (const field of ['packageDirectory', 'installDirectory']) {
    if (typeof config[field] !== 'string' || !config[field] || config[field].startsWith('/') || config[field].split(/[\\/]/).includes('..')) {
      errors.push(`${field} must be a non-empty repository-relative path without ".." segments.`);
    }
  }
  for (const field of ['verifyScript', 'buildScript']) {
    const invalid = field === 'verifyScript' && config[field] === '' || config[field] !== '' && (typeof config[field] !== 'string' || !/^[A-Za-z0-9:_-]+$/.test(config[field]));
    if (invalid) errors.push(`${field} must be ${field === 'verifyScript' ? 'a required' : 'empty or a'} package.json script name (letters, numbers, colon, underscore, hyphen).`);
  }
  if (config.publish?.access !== 'public') errors.push('publish.access must be "public"; this release kit currently targets public npm packages.');
  if (typeof config.publish?.provenance !== 'boolean' || typeof config.publish?.trustedPublishing !== 'boolean') {
    errors.push('publish.provenance and publish.trustedPublishing must be booleans.');
  }
  const distTagResult = validateDistTag(config.publish?.defaultTag);
  if (!distTagResult.valid) errors.push(`publish.defaultTag is invalid: ${distTagResult.reason}`);
  if (!['release-please', 'manual'].includes(config.release?.provider)) errors.push('release.provider must be "release-please" or "manual".');
  if (typeof config.release?.trustedWorkflowFile !== 'string' || !/^[A-Za-z0-9._-]+\.ya?ml$/.test(config.release.trustedWorkflowFile)) {
    errors.push('release.trustedWorkflowFile must be a workflow filename such as "release-please.yml".');
  }
  if (typeof config.release?.kitRef !== 'string' || !(/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(config.release.kitRef) || /^[a-f0-9]{40}$/i.test(config.release.kitRef))) {
    errors.push('release.kitRef must be an immutable version tag or a 40-character commit SHA.');
  }
  if (errors.length) throw new Error(`Invalid .npm-release-kit.json:\n${errors.map((item) => `  - ${item}`).join('\n')}`);
  return config;
}
