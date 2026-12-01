import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { verifyPublishedWithRetry } from '../src/index.js';

const packageDirectory = resolve(process.env.NPM_RELEASE_PACKAGE_DIRECTORY || '.');
let manifest = {};
if (!process.env.NPM_RELEASE_PACKAGE_NAME || !process.env.NPM_RELEASE_PACKAGE_VERSION) {
  manifest = JSON.parse(await readFile(resolve(packageDirectory, 'package.json'), 'utf8'));
}
const packageName = process.env.NPM_RELEASE_PACKAGE_NAME || manifest.name;
const version = process.env.NPM_RELEASE_PACKAGE_VERSION || manifest.version;
const distTag = process.env.NPM_RELEASE_DIST_TAG || 'latest';
const attempts = Number(process.env.NPM_RELEASE_VERIFY_ATTEMPTS || 12);
const delayMs = Number(process.env.NPM_RELEASE_VERIFY_DELAY_MS || 5000);
const maxDelayMs = Number(process.env.NPM_RELEASE_VERIFY_MAX_DELAY_MS || 30000);

if (!packageName || !version) throw new Error('Package name and version are required to verify the npm publication.');
for (const [name, value] of Object.entries({ attempts, delayMs, maxDelayMs })) {
  if (!Number.isInteger(value) || value < 1) throw new Error(`Invalid verification setting ${name}: ${value}`);
}
try {
  const result = await verifyPublishedWithRetry(packageName, version, {
    distTag,
    attempts,
    delayMs,
    maxDelayMs,
    onRetry: ({ attempt, wait, error }) =>
      console.warn(`Registry verification attempt ${attempt}/${attempts} failed: ${error.message} Retrying in ${wait / 1000}s.`),
  });
  console.log(`Verified ${result.name}@${result.version} on npm; dist-tag "${distTag}" points to ${result.version}.`);
} catch (error) {
  console.error(`::error::Post-publish verification failed after ${attempts} attempts: ${error?.message ?? 'unknown error'}`);
  process.exit(1);
}
