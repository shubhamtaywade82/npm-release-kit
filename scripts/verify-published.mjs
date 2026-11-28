import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { verifyPublishedVersion } from '../src/index.js';

const packageDirectory = resolve(process.env.NPM_RELEASE_PACKAGE_DIRECTORY || '.');
let manifest = {};
if (!process.env.NPM_RELEASE_PACKAGE_NAME || !process.env.NPM_RELEASE_PACKAGE_VERSION) {
  manifest = JSON.parse(await readFile(resolve(packageDirectory, 'package.json'), 'utf8'));
}
const packageName = process.env.NPM_RELEASE_PACKAGE_NAME || manifest.name;
const version = process.env.NPM_RELEASE_PACKAGE_VERSION || manifest.version;
const distTag = process.env.NPM_RELEASE_DIST_TAG || 'latest';
const attempts = Number(process.env.NPM_RELEASE_VERIFY_ATTEMPTS || 6);
const delayMs = Number(process.env.NPM_RELEASE_VERIFY_DELAY_MS || 5000);

if (!packageName || !version) throw new Error('Package name and version are required to verify the npm publication.');
let lastError;
for (let attempt = 1; attempt <= attempts; attempt += 1) {
  try {
    const result = await verifyPublishedVersion(packageName, version, { distTag });
    console.log(`Verified ${result.name}@${result.version} on npm; dist-tag "${distTag}" points to ${result.version}.`);
    process.exit(0);
  } catch (error) {
    lastError = error;
    if (attempt < attempts) {
      console.warn(`Registry verification attempt ${attempt}/${attempts} failed: ${error.message}`);
      await new Promise((resolvePromise) => setTimeout(resolvePromise, delayMs));
    }
  }
}
console.error(`::error::Post-publish verification failed: ${lastError?.message ?? 'unknown error'}`);
process.exit(1);
