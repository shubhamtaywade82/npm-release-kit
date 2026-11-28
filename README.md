# npm-release-kit

A reusable, security-first release toolkit for Nemesis OSS npm packages.

## Status

Scaffolding. The reusable publish workflow is not written yet. It waits for the
canary below, because the trusted-publisher match depends on the calling
workflow's identity.

## Canary (`canary/`, `.github/workflows/canary.yml`)

`@nemesis-oss/release-oidc-canary` is a throwaway package. It proves three
things before any real package moves to this pipeline:

1. npm trusted publishing (OIDC) works from this repository's workflow, with no npm token.
2. Provenance is attached when the verified tarball is published with `npm publish <file>`.
3. The registry copy installs, imports and carries a provenance attestation.

The canary publishes only to the `canary` dist-tag and carries no real API.
Do not depend on it.

Trusted publisher for the canary, set on npmjs.com:

| Field       | Value                              |
| ----------- | ---------------------------------- |
| Repository  | `shubhamtaywade82/npm-release-kit` |
| Workflow    | `canary.yml`                       |
| Environment | (none)                             |

Run it with **Actions → Canary OIDC publish → Run workflow**.
