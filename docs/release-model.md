# Release model

## Preferred release path: Release Please

1. Pull requests use Conventional Commit titles.
2. Release Please calculates the next version and opens one release PR.
3. A maintainer reviews the version, changelog, and checks.
4. Merging the release PR creates the version tag and GitHub Release.
5. The Release Please caller passes the exact created tag to the central publisher.
6. An unprivileged verification job installs dependencies without lifecycle scripts, runs the required release verification script, builds if configured, validates package metadata and packed entry points, checks npm for duplicate versions, creates the final tarball, and uploads it with a SHA-256 checksum.
7. A separate OIDC-only job checks out the exact source commit for provenance context, verifies the artifact checksum, publishes only the tarball (no consumer scripts), and polls npm until the exact version and dist-tag are visible.

## Manual path: publish-only

Use the manual caller only when an already-prepared commit/version needs to be published under an explicit dist-tag. Select the source branch in the workflow-dispatch UI; the workflow publishes that event SHA and does not accept a second, potentially mismatched source ref. It does not edit version files or tags. Do not use manual publish as an alternate versioning authority.

## Release verification contract

Every consumer must configure a required verification script that runs deterministic checks. Examples include:

- `verify:release`: comprehensive release gate (preferred when available).
- `smoke`: build + tests + package checks, where that script is sufficiently complete.
- `check`: package-specific aggregate quality gate.

A separate `build-script` is optional. Leave it empty if the verification script already builds the package; otherwise configure the actual build script so the tarball is assembled after tests.

The publisher always executes `npm pack --dry-run --json --ignore-scripts` after quality verification/build and checks declared runtime/type entry points. `prepublishOnly` is deliberately not relied on because the final `npm publish` uses `--ignore-scripts`.
