import { parseSemver } from './semver.js';

const PACKAGE_NAME_PATTERN = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;

export function parseRepositoryUrl(repository) {
  const raw = typeof repository === 'string' ? repository : repository?.url;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const normalized = raw.trim().replace(/^git\+/, '').replace(/\.git$/, '');
  try {
    const url = new URL(normalized);
    if (!['https:', 'ssh:'].includes(url.protocol)) return null;
    return url;
  } catch {
    return null;
  }
}

export function validatePackageManifest(manifest, options = {}) {
  const errors = [];
  const warnings = [];
  const expectedName = options.expectedName;
  const expectedRepository = options.expectedRepository;

  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { valid: false, errors: ['package.json must contain a JSON object.'], warnings };
  }

  if (typeof manifest.name !== 'string' || manifest.name.length > 214 || ['.', '..'].includes(manifest.name) || !PACKAGE_NAME_PATTERN.test(manifest.name)) {
    errors.push('package.json must contain a valid, lowercase npm package name.');
  }
  if (expectedName && manifest.name !== expectedName) {
    errors.push(`Package name mismatch: expected "${expectedName}", found "${manifest.name ?? '(missing)'}".`);
  }
  if (typeof manifest.version !== 'string' || !parseSemver(manifest.version)) {
    errors.push('package.json must contain a valid strict SemVer version.');
  }
  if (manifest.private === true) errors.push('package.json is private; npm publish is blocked for private packages.');
  if (!manifest.license || typeof manifest.license !== 'string') {
    warnings.push('package.json has no license field.');
  }

  const scripts = manifest.scripts ?? {};
  if (typeof scripts !== 'object' || Array.isArray(scripts)) {
    errors.push('package.json scripts must be an object.');
  }

  const repository = parseRepositoryUrl(manifest.repository);
  if (!repository) {
    warnings.push('package.json repository.url is missing or is not a valid HTTPS/SSH URL; provenance consumers may not be able to associate the package with its source.');
  } else if (expectedRepository) {
    const actual = repository.hostname.toLowerCase() === 'github.com'
      ? `${repository.hostname}${repository.pathname}`.replace(/\.git$/, '').toLowerCase()
      : `${repository.hostname}${repository.pathname}`.toLowerCase();
    const expected = expectedRepository.replace(/^https?:\/\//, '').replace(/\.git$/, '').toLowerCase();
    if (actual !== expected) errors.push(`Repository mismatch: expected "${expectedRepository}", found "${actual}".`);
  }

  if (manifest.publishConfig?.access && !['public', 'restricted'].includes(manifest.publishConfig.access)) {
    errors.push('publishConfig.access must be either "public" or "restricted".');
  }
  if (options.access === 'public' && manifest.publishConfig?.access === 'restricted') {
    errors.push('publishConfig.access is restricted but the release workflow is configured for public publication.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function getExportTargets(manifest) {
  const targets = new Set();
  const addRelative = (value) => {
    if (typeof value !== 'string' || !value || value.includes('*')) return;
    const target = value.startsWith('./') ? value.slice(2) : value;
    if (!target || target.startsWith('/') || target.split(/[\\/]/).includes('..') || /^[A-Za-z][A-Za-z0-9+.-]*:/.test(target)) return;
    if (target !== 'package.json') targets.add(target);
  };
  const addFieldValue = (value) => {
    if (typeof value === 'string') addRelative(value);
    else if (Array.isArray(value)) value.forEach(addFieldValue);
    else if (value && typeof value === 'object') Object.values(value).forEach(addFieldValue);
  };
  const addExportValue = (value) => {
    if (typeof value === 'string') {
      if (value.startsWith('./')) addRelative(value);
    } else if (Array.isArray(value)) {
      value.forEach(addExportValue);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(addExportValue);
    }
  };

  for (const field of ['main', 'module', 'types', 'typings', 'browser', 'bin', 'man']) addFieldValue(manifest[field]);
  addExportValue(manifest.exports);
  return [...targets].sort();
}
