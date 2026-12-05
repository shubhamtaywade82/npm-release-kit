# Ruby gem release contract

**Status:** Defined — ready for adoption by `engineering-workflows` and the first gem consumers (`ollama-client`, `agent-runtime`; plan section B4 / ticket GEM-001). npm-release-kit **owns no RubyGems release logic** (ADR-ECO-004: "must not own RubyGems release logic or general CI workflows"); this document is the contract, and the reusable workflow below is the template `engineering-workflows` hosts when the first gem consumer is ready. The npm counterpart is [`package-publication-contract.md`](package-publication-contract.md).

## Contract

A gem is releasable only when all of the following hold. Items marked ⚙ are mechanically enforced by the reusable workflow; the rest are repository obligations verified at review time.

### 1. Identity and metadata

| Requirement | Enforced | How |
|---|---|---|
| Stable gem `name` matching the gemspec; no renaming between releases | — | review |
| `version` in the gemspec is strict SemVer and matches the release being published | ⚙ | workflow gemspec/version verification (release tag ↔ gemspec agreement; fail closed on mismatch) |
| `license`/`licenses` present and matching | ⚙ | `gem build` metadata validation |
| `homepage`, `source_code_uri` (exact GitHub URL), `bug_tracker_uri` set and resolving | — | review |
| `required_ruby_version` declares the **tested** minimum | — | the CI matrix is the evidence |
| `files`/`executables`/`require_paths` list exactly what ships | ⚙ | tarball inspection below |

### 2. Verification gates (before build)

| Requirement | Enforced | How |
|---|---|---|
| Lint (RuboCop or the project's linter) | ⚙ | caller supplies `lint-command` (see `engineering-workflows` `ruby-ci.yml`) |
| Unit and integration tests (RSpec/Minitest) | ⚙ | caller supplies `test-command`; both-empty refuses to pass |
| `bundle-audit` (advisory database current) | ⚙ | `ruby-ci.yml` bundler-audit step |
| Supported Ruby matrix exercised in CI | — | caller's CI matrix |

### 3. Build and local smoke

| Requirement | Enforced | How |
|---|---|---|
| `gem build` succeeds from a clean checkout of the exact release ref | ⚙ | workflow build step |
| Gemspec validation (`gem specification` parses; metadata complete) | ⚙ | workflow validation step |
| Clean local install/require smoke: `gem install ./pkg/*.gem` into an isolated GEM_HOME, `require` the documented entry point, run a trivial call | ⚙ | workflow smoke step |
| The built `.gem` artifact is checksummed (SHA256SUMS) and the publish job publishes **that exact artifact** | ⚙ | verify → publish artifact hand-off (mirrors the npm kit's tarball discipline) |

### 4. Publication

| Requirement | Enforced | How |
|---|---|---|
| Publication happens only from GitHub Actions | ⚙ | reusable workflow is the only supported path |
| A trusted publishing mechanism is used **where it is supported and verified**; otherwise the credential-handling exception is documented explicitly | ⚙/— | see "Credentials" below |
| No long-lived write credential in the repository when trusted publishing works | — | review |
| Duplicate version rejected before publish (RubyGems push of an existing version fails; pre-check the registry) | ⚙ | registry availability check |
| Post-publish verification: the version appears on RubyGems before the workflow succeeds | ⚙ | registry verification with retry window |
| Changelog/version verification: the release tag, changelog entry and gemspec version agree | ⚙ | preflight fail-closed on tag/version mismatch |

### 5. Credentials

Prefer, in order:

1. **RubyGems trusted publishing (OIDC)** where supported and verified for GitHub Actions — no stored credential at all.
2. Otherwise: a **write-scoped `RUBYGEMS_API_KEY` stored as a GitHub Actions environment secret** in a named environment with required reviewers — this is the documented credential-handling exception; the workflow must state it in its header and callers must create the environment first.

Never: committing a credential, using a personal token outside GitHub Actions, or publishing from a developer laptop.

## Reusable workflow template (for `engineering-workflows`)

When the first gem consumer is ready, host this as
`.github/workflows/gem-release.yml` on `engineering-workflows` (it is the
Ruby-side counterpart of `npm-release-kit`'s `npm-publish.yml`; do **not**
add it to npm-release-kit). Inputs mirror the npm contract's shape:

```yaml
name: Reusable Ruby gem release

on:
  workflow_call:
    inputs:
      ref:                { type: string, required: false, default: '' }   # release tag; empty = event SHA
      dist-tag:           { type: string, required: false, default: 'latest' }  # gem platform/channel (e.g. latest)
      package-directory:  { type: string, required: false, default: '.' }  # directory holding the .gemspec
      ruby-version:       { type: string, required: false, default: '3.3' } # build/runtime Ruby
      verify-command:     { type: string, required: true  }                 # full release gate (lint+tests+audit)
      trusted-workflow-file: { type: string, required: true }              # exact top-level caller filename
    secrets:
      RUBYGEMS_API_KEY:   { required: false }   # only when trusted publishing is unavailable

permissions:
  contents: read

jobs:
  verify:   # contents: read — checkout the ref, run the verify command,
            # `gem build`, checksum the .gem into artifacts. No credentials.
  publish:  # id-token: write when trusted publishing; otherwise the named
            # environment holding RUBYGEMS_API_KEY. Downloads the verified
            # artifact, checks SHA256SUMS, pushes the gem, verifies it is
            # served by RubyGems with a retry window.
```

## Verification checklist (per gem release)

```
[ ] lint + tests + bundle-audit green on the release ref
[ ] supported Ruby matrix green in CI
[ ] gem build + gemspec validation green
[ ] clean local install/require smoke green
[ ] release tag ↔ gemspec version agree
[ ] publish via the reusable workflow only; registry verification green
[ ] release note follows the release-notes template
```
