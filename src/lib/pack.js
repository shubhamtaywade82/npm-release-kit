import { spawnSync } from 'node:child_process';
import { getExportTargets } from './manifest.js';

function parsePackJson(stdout) {
  const text = stdout.trim();
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('[');
    const end = text.lastIndexOf(']');
    if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
    throw new Error(`Could not parse npm pack --json output: ${text.slice(0, 500)}`);
  }
}

export function inspectPack(manifest, packResult) {
  const errors = [];
  const files = Array.isArray(packResult?.[0]?.files) ? packResult[0].files : [];
  const packedPaths = new Set(files.map((file) => String(file.path).replace(/^\.\//, '')));
  const targets = getExportTargets(manifest);

  if (!files.length) errors.push('npm pack did not report any files. Check package.json "files" and ignore rules.');
  for (const target of targets) {
    if (!packedPaths.has(target)) errors.push(`Package entry point "${target}" is not included in the npm tarball.`);
  }

  const hasReadme = [...packedPaths].some((path) => /^readme(?:\.[^/]+)?$/i.test(path));
  if (!hasReadme) errors.push('The npm tarball does not include a README file.');

  const packedSize = Number(packResult?.[0]?.size ?? 0);
  const unpackedSize = Number(packResult?.[0]?.unpackedSize ?? 0);
  return {
    valid: errors.length === 0,
    errors,
    files: files.map((file) => file.path),
    fileCount: files.length,
    packedSize,
    unpackedSize,
    targets,
  };
}

export function runPackInspection({ cwd = process.cwd(), npm = 'npm', timeout = 120_000 } = {}) {
  const result = spawnSync(npm, ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd,
    encoding: 'utf8',
    timeout,
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error) throw new Error(`Unable to run npm pack: ${result.error.message}`);
  if (result.status !== 0) {
    throw new Error(`npm pack failed with exit code ${result.status}: ${(result.stderr || result.stdout || '').trim()}`);
  }
  return parsePackJson(result.stdout);
}
