const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

/** Parse a strict SemVer version. Returns null when the input is not valid SemVer. */
export function parseSemver(version) {
  if (typeof version !== 'string') return null;
  const match = SEMVER_PATTERN.exec(version);
  if (!match) return null;

  const prerelease = match[4] ? match[4].split('.') : [];
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (prerelease.some((identifier) => /^0\d+$/.test(identifier))) return null;
  if (![major, minor, patch].every(Number.isSafeInteger)) return null;

  return {
    major,
    minor,
    patch,
    prerelease,
    build: match[5] ? match[5].split('.') : [],
  };
}

export function assertSemver(version) {
  const parsed = parseSemver(version);
  if (!parsed) throw new Error(`Invalid semantic version: ${String(version)}`);
  return parsed;
}

export function formatSemver({ major, minor, patch, prerelease = [], build = [] }) {
  const core = `${major}.${minor}.${patch}`;
  const pre = prerelease.length ? `-${prerelease.join('.')}` : '';
  const metadata = build.length ? `+${build.join('.')}` : '';
  return `${core}${pre}${metadata}`;
}

export function bumpSemver(currentVersion, bump, preid = 'beta') {
  const current = assertSemver(currentVersion);
  if (!['patch', 'minor', 'major', 'prerelease'].includes(bump)) {
    throw new Error(`Unsupported bump type "${bump}". Use patch, minor, major, or prerelease.`);
  }
  if (!/^[0-9A-Za-z-]+$/.test(preid)) {
    throw new Error(`Invalid prerelease identifier: ${preid}`);
  }

  let next = { ...current, build: [], prerelease: [] };
  if (bump === 'major') {
    next.major += 1;
    next.minor = 0;
    next.patch = 0;
  } else if (bump === 'minor') {
    next.minor += 1;
    next.patch = 0;
  } else if (bump === 'patch') {
    next.patch += 1;
  } else {
    const existing = current.prerelease;
    if (existing.length && existing[0] === preid) {
      const last = existing.at(-1);
      if (/^\d+$/.test(last ?? '')) {
        next.prerelease = [...existing.slice(0, -1), String(Number(last) + 1)];
      } else {
        next.prerelease = [...existing, '0'];
      }
    } else {
      if (existing.length === 0) next.patch += 1;
      next.prerelease = [preid, '0'];
    }
  }
  return formatSemver(next);
}
