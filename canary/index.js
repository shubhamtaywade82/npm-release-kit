/**
 * Canary entry point. It exists only so the published tarball has something to
 * load. Do not depend on this package.
 */
export function ping() {
  return 'pong';
}
