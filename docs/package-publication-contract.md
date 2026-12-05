# Package publication contract

**Status:** Active — this is the contract every npm package published through npm-release-kit must satisfy (plan section B3 / B4.1; enforced by the reusable workflow and the local preflight). The Ruby counterpart is [`gem-release-contract.md`](gem-release-contract.md).

A package is releasable only when **all** of the following hold. Items marked ⚙ are mechanically enforced by npm-release-kit (`check` locally, `npm-publish.yml` in CI); the rest are repository obligations verified at review time.

## 1. Identity and metadata

| Requirement | Enforced | How |
|---|---|---|
| Stable package `name` under the owning scope, no renaming between releases | — | review |
| `version` is strict SemVer and matches the release being published | ⚙ | `verify-package.mjs` version/registry check |
| `license` present and matches the repository `LICENSE` | ⚙ | `verify-package.mjs` metadata validation |
| `repository.url` exactly identifies the source GitHub repository (monorepos also set `directory`) | ⚙ | `verify-package.mjs` repository-identity assertion against `github.repository` |
| `homepage` / docs URL and support/issue URL resolve or are omitted honestly | — | review |
| `publishConfig` sets `access: public` and `provenance: true` for public packages | ⚙ | `check` metadata validation |

## 2. Runtime compatibility

| Requirement | Enforced | How |
|---|---|---|
| `engines.node` declares the **tested** minimum (not an aspiration) | — | review; CI matrix is the evidence |
| The documented Node range is exercised in CI (e.g. Node 22.14 and 24) | — | caller's CI; npm-release-kit itself tests `22.14.0` + `24` in `ci.yml` |
| ESM/CJS support is **explicit**: ESM-only packages declare `"type": "module"` and do not promise CJS; dual packages test both resolutions | — | review + consumer smoke (§4) |

## 3. Public entry points

| Requirement | Enforced | How |
|---|---|---|
| `exports`, `main`, `module`, `types`, `bin` — every statically declared target exists in the packed tarball | ⚙ | `verify-package.mjs` verifies every export target against `npm pack --dry-run` contents |
| No accidental dependency on `src/`, monorepo aliases, unpublished workspace packages or private build paths | ⚙ | same: absent tarball targets fail; `workspace:*` protocol survives only in non-published dev manifests |
| No `workspace:*` (or `file:` links) remain in the **published** manifest after packing | ⚙ | the workflow packs from a clean checkout; `verify-package.mjs` inspects the packed manifest |

## 4. Tarball hygiene

| Requirement | Enforced | How |
|---|---|---|
| The tarball contains all runtime files and **excludes** local build metadata, secrets, temp output, unnecessary source maps, and tests (unless intentionally published) | ⚙ | `verify-package.mjs` inspects `npm pack` contents; `create-release-artifact.mjs` produces the exact tarball + `SHA256SUMS` |
| The published artifact is bit-for-bit the one that passed verification | ⚙ | `npm-publish.yml` publishes the checksum-verified tarball and re-checks `SHA256SUMS` in the publish job |
| `files` allowlist (or a justified absence) is reviewed | — | review |

## 5. Clean-consumer proof

| Requirement | Enforced | How |
|---|---|---|
| Install the packed artifact into a clean temporary project and import/require each documented entry point | — | consumer smoke (the kit's own verification of `@nemesis-oss/npm-release-kit@0.2.2` on 2026-12-05: install, `npx npm-release-kit help`, ESM root import, `/semver` subpath import — all green) |
| The documented quickstart actually runs | — | review; documentation snippets are tests, not prose |
| CLI binaries execute from the installed package (`--version`, help, one read-only command) | — | consumer smoke |

## 6. Release mechanics

| Requirement | Enforced | How |
|---|---|---|
| Publication happens only from GitHub Actions via npm Trusted Publishing (OIDC); no long-lived npm write tokens | ⚙ | `npm-publish.yml` publish job is `id-token: write`, runs `npm publish --ignore-scripts --provenance`, performs the OIDC caller-workflow preflight, and never accepts a token |
| The npm Trusted Publisher configuration names the **exact top-level caller workflow file** (`trusted-workflow-file`) | ⚙ | OIDC preflight compares the claim against the input |
| A duplicate version fails closed (registry lookup must positively establish absence) | ⚙ | `verify-package.mjs` duplicate-version guard |
| After publish, the registry version **and** dist-tag are verified before the workflow succeeds | ⚙ | `verify-published.mjs` with retry window |
| The reusable workflow and validators are pinned to a reviewed immutable tag/SHA (`kit-ref`); never a moving branch | ⚙ | input validation + pin policy below |
| `prepublishOnly` and lifecycle hooks do not run under the publish permission (`npm publish --ignore-scripts`) | ⚙ | workflow design |
| Provenance/attestations appear on the published version | ⚙ | registry verification includes provenance presence |

## 7. Change policy

| Requirement | Enforced | How |
|---|---|---|
| A supported upgrade/deprecation policy exists; releases carry a CHANGELOG | — | Release Please owns this; see [`release-notes-template.md`](release-notes-template.md) for the required release-note contents |
| Breaking changes are called out and the minimum compatible versions of downstream consumers are stated | — | review |

## Pin policy

- Bootstrap defaults pin the **reviewed release tag** (`v0.2.2` today: `DEFAULT_CONFIG` in `src/lib/config.js`, `.npm-release-kit.json`, and the `kit-ref` default in `npm-publish.yml`).
- A repository's own publisher may pin a reviewed main tip between releases (the current tip must include known-needed fixes), and **rotates to the reviewed tag at the next release**. Never pin to a moving branch.
- The `kit-ref` input accepts a `vX.Y.Z` tag or a 40-hex commit SHA only (`src/lib/config.js` validates this for local configs).

## Verification checklist (per release)

```
[ ] npm run release:check            # metadata, scripts, tarball entry points
[ ] clean-consumer install + imports # §5
[ ] merge release PR (Release Please)
[ ] publish job green (verify → publish → registry verification)
[ ] release note follows release-notes-template.md
```
