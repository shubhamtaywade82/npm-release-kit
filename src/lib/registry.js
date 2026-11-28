const DEFAULT_REGISTRY = 'https://registry.npmjs.org';
const DEFAULT_TIMEOUT_MS = 10_000;

function requestRegistry(fetchImpl, url, timeoutMs, headers = { accept: 'application/vnd.npm.install-v1+json' }) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000) {
    throw new Error('Registry timeoutMs must be an integer between 1 and 120000.');
  }
  return fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
}

export function packageVersionUrl(packageName, version, registry = DEFAULT_REGISTRY) {
  const base = registry.replace(/\/+$/, '');
  return `${base}/${encodeURIComponent(packageName)}/${encodeURIComponent(version)}`;
}

export async function checkVersionAvailable(packageName, version, { registry = DEFAULT_REGISTRY, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const response = await requestRegistry(fetchImpl, packageVersionUrl(packageName, version, registry), timeoutMs);
  if (response.status === 404) return { available: true };
  if (response.ok) return { available: false, reason: `Version ${packageName}@${version} already exists in ${registry}.` };
  throw new Error(`Registry check failed with HTTP ${response.status}; refusing to assume that the version is available.`);
}

export async function verifyPublishedVersion(packageName, version, { registry = DEFAULT_REGISTRY, distTag, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const response = await requestRegistry(fetchImpl, packageVersionUrl(packageName, version, registry), timeoutMs);
  if (!response.ok) throw new Error(`Could not verify ${packageName}@${version}: registry returned HTTP ${response.status}.`);
  const metadata = await response.json();
  if (metadata.name !== packageName || metadata.version !== version) {
    throw new Error(`Registry metadata mismatch for ${packageName}@${version}.`);
  }
  if (distTag) {
    const tagsResponse = await requestRegistry(fetchImpl, `${registry.replace(/\/+$/, '')}/${encodeURIComponent(packageName)}`, timeoutMs);
    if (!tagsResponse.ok) throw new Error(`Could not verify dist-tags: registry returned HTTP ${tagsResponse.status}.`);
    const packageMetadata = await tagsResponse.json();
    if (packageMetadata['dist-tags']?.[distTag] !== version) {
      throw new Error(`Dist-tag "${distTag}" does not point to ${version}; registry currently reports ${packageMetadata['dist-tags']?.[distTag] ?? '(missing)'}.`);
    }
  }
  return { valid: true, name: metadata.name, version: metadata.version, distTag: distTag ?? null };
}
