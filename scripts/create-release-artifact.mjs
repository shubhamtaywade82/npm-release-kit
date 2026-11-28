import { appendFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { inspectPack, validatePackageManifest } from '../src/index.js';

const packageDirectory = resolve(process.env.NPM_RELEASE_PACKAGE_DIRECTORY || '.');
const artifactDirectory = resolve(process.env.NPM_RELEASE_ARTIFACT_DIRECTORY || '.release-artifacts');

function parsePackJson(stdout) {
  const text = stdout.trim();
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('[');
    const end = text.lastIndexOf(']');
    if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
    throw new Error(`Could not parse npm pack output: ${text.slice(0, 500)}`);
  }
}

const manifest = JSON.parse(await readFile(resolve(packageDirectory, 'package.json'), 'utf8'));
const validation = validatePackageManifest(manifest, { access: 'public' });
if (!validation.valid) throw new Error(`Package manifest failed validation: ${validation.errors.join(' ')}`);
await mkdir(artifactDirectory, { recursive: true });
const result = spawnSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', artifactDirectory], {
  cwd: packageDirectory,
  encoding: 'utf8',
  timeout: 120_000,
  maxBuffer: 10 * 1024 * 1024,
  windowsHide: true,
});
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(`npm pack failed: ${(result.stderr || result.stdout || '').trim()}`);

const packJson = parsePackJson(result.stdout);
const inspection = inspectPack(manifest, packJson);
if (!inspection.valid) throw new Error(`Packed artifact failed validation: ${inspection.errors.join(' ')}`);

const filename = packJson[0]?.filename;
if (typeof filename !== 'string' || !/^[A-Za-z0-9._-]+\.tgz$/.test(filename)) {
  throw new Error(`npm pack returned an unexpected tarball filename: ${String(filename)}`);
}
const tarballPath = resolve(artifactDirectory, filename);
if (!tarballPath.startsWith(`${artifactDirectory}${sep}`)) throw new Error('Tarball path escaped the artifact directory.');
const artifactFiles = (await readdir(artifactDirectory)).filter((entry) => entry.endsWith('.tgz'));
if (artifactFiles.length !== 1 || artifactFiles[0] !== filename) {
  throw new Error(`Expected exactly one release tarball; found: ${artifactFiles.join(', ') || '(none)'}.`);
}

const tarball = await readFile(tarballPath);
const checksum = createHash('sha256').update(tarball).digest('hex');
await writeFile(resolve(artifactDirectory, 'SHA256SUMS'), `${checksum}  ${filename}\n`, 'utf8');

const outputPath = process.env.GITHUB_OUTPUT;
if (outputPath) {
  await appendFile(outputPath, `package_name=${manifest.name}\npackage_version=${manifest.version}\ntarball=${filename}\nsha256=${checksum}\n`);
}
const summaryPath = process.env.GITHUB_STEP_SUMMARY;
if (summaryPath) {
  await appendFile(summaryPath, `### Release artifact\n\n- Package: \`${manifest.name}@${manifest.version}\`\n- Tarball: \`${filename}\`\n- SHA-256: \`${checksum}\`\n- Files: ${inspection.fileCount}\n- Unpacked size: ${inspection.unpackedSize} bytes\n`);
}
console.log(`Created ${basename(tarballPath)} (${tarball.length} bytes)`);
console.log(`SHA-256: ${checksum}`);
