import { appendFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validatePackageManifest, inspectPack, runPackInspection, validateDistTag } from '../src/index.js';

const packageDirectory = resolve(process.env.NPM_RELEASE_PACKAGE_DIRECTORY || '.');
const expectedName = process.env.NPM_RELEASE_EXPECTED_PACKAGE_NAME || undefined;
const expectedRepository = process.env.NPM_RELEASE_EXPECTED_REPOSITORY || undefined;
const checkRegistry = process.env.NPM_RELEASE_CHECK_REGISTRY === 'true';
const distTag = process.env.NPM_RELEASE_DIST_TAG || 'latest';

function fail(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

try {
  const manifest = JSON.parse(await readFile(resolve(packageDirectory, 'package.json'), 'utf8'));
  const validation = validatePackageManifest(manifest, {
    expectedName,
    expectedRepository,
    access: 'public',
  });
  for (const warning of validation.warnings) console.warn(`::warning::${warning}`);
  if (!validation.valid) fail(validation.errors.join(' '));

  const tag = validateDistTag(distTag);
  if (!tag.valid) fail(tag.reason);

  const packJson = runPackInspection({ cwd: packageDirectory });
  const pack = inspectPack(manifest, packJson);
  if (!pack.valid) fail(pack.errors.join(' '));

  console.log(`Package: ${manifest.name}@${manifest.version}`);
  console.log(`Tarball: ${pack.fileCount} files, ${pack.unpackedSize} bytes unpacked`);
  console.log(`Entry points verified: ${pack.targets.length}`);
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `package_name=${manifest.name}\npackage_version=${manifest.version}\n`);
  }

  if (checkRegistry) {
    const { checkVersionAvailable } = await import('../src/lib/registry.js');
    const availability = await checkVersionAvailable(manifest.name, manifest.version);
    if (!availability.available) fail(availability.reason);
    console.log('Registry version check: version is not published yet');
  }
} catch (error) {
  fail(error.message);
}
