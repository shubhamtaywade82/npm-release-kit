# npm-release-kit

**The reusable npm release standard for Nemesis OSS.**

`npm-release-kit` makes publishing npm libraries predictable and safer across repositories. It combines a small local CLI, package/tarball validation, reusable GitHub Actions workflows, and copy-ready Release Please/manual caller templates.

The kit deliberately separates responsibilities:

- **Release Please** or the repository's approved release process owns SemVer, release PRs, changelogs, and Git tags.
- **npm-release-kit** validates the release and standardizes workflow execution.
- **GitHub Actions** is the only publication execution environment in the recommended setup.
- **npm Trusted Publishing (OIDC)** authenticates publication without long-lived write tokens.
- A human approves the release PR or manually dispatches a publish-only workflow. The kit never silently changes package versions or publishes from a developer laptop.

## What is included

| Component | Purpose |
| --- | --- |
| `npm-release-kit` CLI | Initialize config, preflight packages, preview SemVer, dispatch workflows, verify registry publication |
| `npm-publish.yml` | Central reusable GitHub Actions workflow for npm publication |
| `verify-package.mjs` | Validate package metadata, npm tarball entry points, repository identity, and duplicate versions |
| `verify-published.mjs` | Confirm published version and requested dist-tag on the npm registry |
| `templates/release-please.yml` | Caller workflow for Release Please repositories |
| `templates/release-manual.yml` | Publish-only workflow for controlled manual releases |
| `schemas/config.schema.json` | JSON Schema for `.npm-release-kit.json` |
| `docs/package-publication-contract.md` | The npm package publication contract (metadata, entry points, tarball hygiene, clean-consumer proof, OIDC mechanics, pin policy) |
| `docs/gem-release-contract.md` | The Ruby gem release contract and the reusable workflow template for `engineering-workflows` |
| `docs/release-notes-template.md` | Required release-note sections: supported workflow inputs and tested constraints |

## Requirements

- A public GitHub repository for provenance-backed public releases.
- Node.js 22.14.0 or newer (Node 24 is the default).
- npm CLI 11.21.0 or newer for OIDC publishing with dist-tag support.
- A supported npm package with a `package.json` and a committed lockfile (`package-lock.json` for npm or `pnpm-lock.yaml` for pnpm).
- A GitHub-hosted Actions runner. npm Trusted Publishing does not currently support self-hosted runners.
- An npm package maintainer account with access to configure Trusted Publishing.

npm's current Trusted Publishing requirements and setup are documented at [npm Trusted Publishers](https://docs.npmjs.com/trusted-publishers/).

## Quick start in a consuming repository

### 1. Install the CLI

After this package has been published to npm:

```bash
npm install --save-dev @nemesis-oss/npm-release-kit
```

Or use it without adding a permanent dependency:

```bash
npx --yes @nemesis-oss/npm-release-kit init
```

### 2. Generate the repository config

```bash
npx npm-release-kit init --workflow release-please
```

The command detects `npm` versus `pnpm` and a verification script (`verify:release`, `verify`, `check`, or `test`). Pass `--workflow release-please` or `--workflow manual` to also generate the matching caller workflow. Use `--build-script build` only when your verification script does not already build the package. Review the generated files; do not treat autodetection as a substitute for choosing the right release gates.

Example:

```json
{
  "$schema": "https://raw.githubusercontent.com/shubhamtaywade82/npm-release-kit/main/schemas/config.schema.json",
  "packageManager": "npm",
  "nodeVersion": "24",
  "packageDirectory": ".",
  "installDirectory": ".",
  "verifyScript": "verify:release",
  "buildScript": "",
  "publish": {
    "access": "public",
    "defaultTag": "latest",
    "provenance": true,
    "trustedPublishing": true
  },
  "release": {
    "provider": "release-please",
    "trustedWorkflowFile": "release-please.yml",
    "tagPrefix": "v"
  }
}
```

`verifyScript` is required by the publishing workflow. It must run the full deterministic release gate for that package. `buildScript` is optional when the verification script already builds the package.

### 3. Add convenient package scripts

```json
{
  "scripts": {
    "release:check": "npm-release-kit check",
    "release:preview": "npm-release-kit preview",
    "release:publish": "npm-release-kit dispatch"
  }
}
```

The package manifest must include a correct `repository.url`, a valid strict SemVer version, non-private metadata, and all exported build files in the npm tarball.

### 4. Add the caller workflow

For repositories that already use Release Please, copy [`templates/release-please.yml`](./templates/release-please.yml) to `.github/workflows/release-please.yml` and configure the inputs for that package. This is the recommended path.

For a publish-only manual workflow, copy [`templates/release-manual.yml`](./templates/release-manual.yml) to `.github/workflows/release-manual.yml`. It does not edit `package.json`, create a tag, or create a GitHub Release; the requested version must already exist on the branch selected when dispatching the workflow.

Pin the reusable workflow and the validator `kit-ref` to a **reviewed immutable version tag or commit SHA** — never a moving branch. The defaults now pin the reviewed release `v0.2.2` (`DEFAULT_CONFIG` in `src/lib/config.js`, `.npm-release-kit.json`, and the `kit-ref` default in `npm-publish.yml`); the bootstrap-era SHA pin has been retired. This repository's own publisher pins the reviewed main tip between releases and rotates to the newly reviewed tag at the next release (see the comment in `release-please.yml`).

The publication contract every npm package must satisfy — metadata, entry points, tarball hygiene, clean-consumer proof, OIDC mechanics, pin policy — is defined in [`docs/package-publication-contract.md`](./docs/package-publication-contract.md). The Ruby gem counterpart, hosted by `engineering-workflows` when the first gem consumer is ready, is defined in [`docs/gem-release-contract.md`](./docs/gem-release-contract.md).

### 5. Configure npm Trusted Publishing

On npmjs.com, open the package's **Settings → Trusted Publisher** section and add GitHub Actions:

| Field | Value |
| --- | --- |
| Organization or user | GitHub owner of the consuming repository |
| Repository | Consuming repository name |
| Workflow filename | Exact caller workflow filename, e.g. `release-please.yml` |
| Environment | Leave empty unless the caller uses a GitHub environment |
| Allowed actions | Explicitly allow `npm publish`; allow `npm dist-tag` only if a workflow separately manages tags with that command |

**The trusted workflow filename is the top-level caller, not `npm-publish.yml` in this repository.** For the Release Please template, configure `release-please.yml`. For the manual template, configure `release-manual.yml`. npm checks the calling workflow identity when a reusable workflow is invoked.

Grant `id-token: write` in both the caller workflow and reusable workflow job. The kit performs an OIDC claim preflight for clearer errors; npm independently verifies the token signature and the configured trust relationship at publish time. Newly created npm trusted-publisher configurations must complete their first successful publish within two days or they expire, so configure npm immediately before the first release attempt.

The package's `repository.url` must exactly identify the source GitHub repository. npm uses that identity for provenance association.

### 6. Run a local preflight

```bash
npm run release:check
npm run release:preview -- --bump patch
```

`check` validates package metadata, configured script names, and the contents of `npm pack --dry-run --json`. It verifies every statically declared `main`, `module`, `types`, and `exports` target is present in the tarball. Pass `--check-registry` to fail if the current package version is already present on npm.

`preview` never modifies files. It only calculates a suggested version and dist-tag.

### 7. Publish

Normal Release Please flow:

1. Merge Conventional Commit PRs to `main`.
2. Release Please opens or updates the release PR.
3. Review the proposed version, changelog, and CI checks.
4. Merge the release PR.
5. The top-level `release-please.yml` workflow invokes the central reusable workflow with the release tag.
6. The reusable workflow checks out that exact tag, installs dependencies, runs the required verification script, optionally builds, validates the package tarball, rejects an already-published version, publishes with OIDC, and verifies the registry version and dist-tag.

Publish-only manual flow:

```bash
npm run release:publish -- --ref main --tag beta
```

This command uses `gh workflow run`; install and authenticate the [GitHub CLI](https://cli.github.com/) first. The manual workflow is not a substitute for a versioned Release Please release.

## CLI reference

```text
npm-release-kit init [--force] [--package-directory .] [--install-directory .] [--config .npm-release-kit.json] [--workflow release-please|manual] [--build-script build] [--kit-ref v0.2.2]
npm-release-kit check [--config path] [--package-directory path] [--skip-pack] [--check-registry] [--ci]
npm-release-kit preview [--bump patch|minor|major|prerelease] [--preid beta] [--version x.y.z] [--tag latest]
npm-release-kit dispatch --workflow release-please.yml [--ref main] [--tag latest]
npm-release-kit verify-published [--version x.y.z] [--tag latest]
npm-release-kit help
```

The CLI never writes `package.json`, creates a Git tag, or runs `npm publish` locally. It can preview version increments and dispatch a reviewed GitHub workflow, but publication remains in GitHub Actions with OIDC.

## Reusable workflow inputs

The callable workflow is `.github/workflows/npm-publish.yml`.

| Input | Default | Description |
| --- | --- | --- |
| `ref` | caller SHA | Exact branch, tag, or commit to publish; Release Please must pass `tag_name` |
| `dist-tag` | `latest` | npm distribution tag |
| `package-directory` | `.` | Directory containing publishable `package.json` |
| `install-directory` | `.` | Directory containing the lockfile/workspace root |
| `package-manager` | `npm` | `npm` or `pnpm` |
| `node-version` | `24` | Node.js version |
| `verify-script` | required | Required script name in package.json |
| `build-script` | empty | Optional build script name |
| `expected-package-name` | empty | Optional package identity assertion |
| `trusted-workflow-file` | required | Exact top-level caller workflow filename configured on npm |
| `kit-ref` | Initial implementation commit SHA | Version of this repository used for validator scripts |

Optional secret `NPM_READ_TOKEN` is used only for installing private dependencies. It is never passed to `npm publish`. Prefer public dependencies and no secret where possible.

The workflow intentionally uses `npm publish --ignore-scripts`: lifecycle hooks are not allowed to run with the OIDC publish permission. All quality and build scripts must execute in explicit earlier steps. This prevents the `prepublishOnly` hook from unexpectedly running again during publication.

## Security model

- **No write token:** publish with npm Trusted Publishing and OIDC. Do not add `NPM_TOKEN` or `NODE_AUTH_TOKEN` with write access.
- **Minimal permissions:** the caller and publisher job need `contents: read` and `id-token: write`; Release Please additionally needs `contents: write` and `pull-requests: write`.
- **Exact release source:** pass the Release Please tag to the reusable workflow. It checks out that tag rather than the current `main` branch.
- **No shell interpolation of workflow inputs:** all dynamic values enter steps through environment variables and are validated before use.
- **No arbitrary shell commands as workflow inputs:** callers select package script names; the workflow validates and invokes those names.
- **No implicit publish from local CLI:** the CLI does not publish or modify versions.
- **Duplicate version guard:** registry lookup must positively establish that a version is not present; registry errors fail closed.
- **Post-publish verification:** the final version and dist-tag must appear on npm before the workflow succeeds.
- **Read-only token for private dependencies:** `NPM_READ_TOKEN` is install-only and must have read-only permissions.
- **Pin reusable workflow references:** use a reviewed major tag or immutable SHA; use Dependabot to keep action references current.

npm Trusted Publishing for GitHub Actions requires npm CLI 11.5.1+ and Node 22.14.0+. OIDC-backed dist-tag management requires npm CLI 11.21.0+. npm currently generates provenance automatically for eligible public packages published from public repositories through supported trusted publishers; `publishConfig.provenance` is retained as explicit package metadata. See [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) and [Viewing package provenance](https://docs.npmjs.com/viewing-package-provenance/).

## Migration guidance for Nemesis OSS packages

Use the same reusable workflow, but preserve each repository's existing release gates and package manager:

| Repository | Package manager | Verification script | Build script | Special notes |
| --- | --- | --- | --- | --- |
| `ollama-sdk` | npm | `verify:release` | empty (already builds) | Preserve `release-please.yml` as npm Trusted Publisher caller |
| `dhanhq-sdk` | npm | `smoke` or a new `verify:release` | empty if smoke builds | Preserve contract and generated-client checks |
| `coindcx-sdk` | npm | `verify` or add `verify:release` | empty if verify builds | Preserve type declaration checks |
| `binance-sdk` | npm | `smoke` | empty if smoke builds | Preserve OIDC identity, exact tag checkout, contract coverage, and package footprint gates |
| `pine-ts` | pnpm | `check` | `build` if not part of check | Preserve pnpm lockfile and manifest/TA checks |

Do not migrate all repositories by blindly replacing their workflows. First compare each existing release gate to the shared workflow and retain any stronger, domain-specific checks.

## Development

```bash
npm install
npm test
npm run release:check
node ./bin/npm-release-kit.js help
```

Tests use Node's built-in test runner; runtime dependencies are intentionally zero.

## Project status

**Published and verified.** `@nemesis-oss/npm-release-kit` is live on npm:

| Check | Evidence |
|---|---|
| First release chain complete | versions **0.2.1** and **0.2.2** on the registry; `latest` = **0.2.2**, published 2026-11-29, **provenance present** |
| Reviewed immutable tags | `v0.2.0`, `v0.2.1`, `v0.2.2` exist (and GitHub Releases for each) |
| Called-workflow OIDC proven | the disposable canary `@nemesis-oss/release-oidc-canary` published **0.1.0-canary.1** (`latest`) and **0.1.0-canary.2** (`next`) through `release-manual.yml` — the open question from `docs/CONTRACTS.md` section B is answered with a real end-to-end publish |
| Clean-consumer install | verified 2026-12-05: `@nemesis-oss/npm-release-kit@0.2.2` installed into an empty project — CLI binary (`npx npm-release-kit help`), ESM root import and the `/semver` subpath import all work; zero runtime dependencies |
| Bootstrap pin retired | defaults pin the reviewed release `v0.2.2`; this repository's own publisher pins the reviewed main tip and rotates at the next release |

Remaining adoption work (unchanged from the plan):

1. Configure npm Trusted Publishing for each consuming package using its actual caller workflow filename.
2. Migrate `ollama-sdk` first, then `dhanhq-sdk`, `coindcx-sdk`, `binance-sdk`, and `pine-ts` — each migration is a reviewed change that preserves the repository's existing stronger gates.
3. Release notes for future releases follow [`docs/release-notes-template.md`](./docs/release-notes-template.md) (supported workflow inputs + tested constraints).

## Contracts

- [`docs/package-publication-contract.md`](./docs/package-publication-contract.md) — the npm package publication contract (plan B3)
- [`docs/gem-release-contract.md`](./docs/gem-release-contract.md) — the Ruby gem release contract; the reusable workflow is hosted by `engineering-workflows` when the first gem consumer is ready (plan B4)
- [`docs/release-model.md`](./docs/release-model.md), [`docs/trusted-publishing.md`](./docs/trusted-publishing.md) — the release and trusted-publishing models

## License

MIT.
