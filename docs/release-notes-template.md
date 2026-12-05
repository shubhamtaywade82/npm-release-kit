# Release note template

Every npm-release-kit release note (the GitHub Release for the reviewed tag) contains, **after** the changelog section: the supported workflow inputs and the tested constraints (plan section B1 step 7). This template defines those sections; keep them factual — a release note never claims an input or constraint that was not exercised.

---

## Reference — reusable workflow contract (append to the release note)

````markdown
### Supported workflow inputs (`npm-publish.yml`)

| Input | Default | Notes |
|---|---|---|
| `ref` | event SHA | release tag / branch / commit to publish |
| `dist-tag` | `latest` | npm distribution tag |
| `package-directory` | `.` | directory with the publishable package.json |
| `install-directory` | `.` | directory with the lockfile / workspace root |
| `package-manager` | `npm` | `npm` or `pnpm` |
| `node-version` | `24` | Node used for verification and publication |
| `verify-script` | required | package.json script run as the release gate |
| `build-script` | empty | optional package.json build script |
| `expected-package-name` | empty | optional exact package identity assertion |
| `trusted-workflow-file` | required | top-level caller filename configured on npm |
| `kit-ref` | reviewed tag/SHA | npm-release-kit ref used for validators |

Secret: `NPM_READ_TOKEN` (optional, read-only, install-only — never used to publish).

### Tested constraints

- Node: <matrix actually exercised in CI, e.g. `22.14.0` and `24`>
- npm CLI: <pinned version actually used, e.g. `^11.21.0`>
- Trusted publishing: <evidence, e.g. canary package versions published through the called workflow>
- Consumers verified from npm: <clean-consumer install evidence>
````

### Current values (as verified 2026-12-05)

- Node matrix in `ci.yml`: **22.14.0 and 24**
- npm CLI pinned in the publish job: **^11.21.0**
- OIDC called-workflow evidence: **@nemesis-oss/release-oidc-canary 0.1.0-canary.1 (latest) and 0.1.0-canary.2 (next) published through `release-manual.yml`**
- Clean-consumer verification: **@nemesis-oss/npm-release-kit@0.2.2 installed into an empty project on 2026-12-05 — CLI binary, ESM root import and `/semver` subpath import all green**
- Registry state at verification: latest **0.2.2**, published 2026-11-29, **provenance present**
