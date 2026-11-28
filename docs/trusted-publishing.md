# npm Trusted Publishing and OIDC

## Workflow identity model

A reusable workflow is invoked by a top-level workflow in the consuming repository. npm's GitHub Actions trusted publisher is configured with the **consuming repository** and the **top-level caller workflow filename**. It is not configured with the reusable workflow filename in this repository.

Example:

- Consuming repo: `shubhamtaywade82/ollama-sdk`
- Caller: `.github/workflows/release-please.yml`
- Trusted Publisher repository: `shubhamtaywade82/ollama-sdk`
- Trusted Publisher workflow filename: `release-please.yml`
- Reusable publisher: `shubhamtaywade82/npm-release-kit/.github/workflows/npm-publish.yml@v1`

The reusable workflow requires `id-token: write`. The caller must also grant `id-token: write`, because reusable workflow permissions cannot elevate permissions beyond the caller. The preflight decodes only the JWT payload for diagnostics; it does not validate token authenticity. npm performs signature and trust checks during publication.

## npm version requirements

- npm Trusted Publishing: npm CLI 11.5.1+ and Node.js 22.14.0+.
- OIDC-backed dist-tag operations: npm CLI 11.21.0+.
- The reusable workflow uses Node 24 and installs npm 11.21.x before publishing.

## Important npm settings

1. The package must be configured under npmjs.com → Package Settings → Trusted Publisher. Newly created trusted-publisher configurations must complete a first successful publish within two days or they expire; configure the publisher immediately before running the first release.
2. The workflow filename is case-sensitive and must exactly match the caller.
3. The package `repository.url` must exactly match the GitHub source repository. For newly created publisher configurations, explicitly allow direct `npm publish` under Allowed actions; the npm UI may default newly created configurations to stage-only publishing.
4. Use GitHub-hosted runners; self-hosted runner support is not available in npm Trusted Publishing.
5. Public provenance is automatically generated for eligible trusted-publishing workflows on public repositories and public packages.
6. If a workflow separately executes `npm dist-tag`, explicitly allow dist-tag operations for that trusted publisher.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `ENEEDAUTH` | Caller filename, repository owner/name, `id-token: write` on caller and reusable job, GitHub-hosted runner, npm Trusted Publisher allowed action |
| `workflow filename mismatch` | The filename passed as `trusted-workflow-file` must match the npm setting and actual top-level caller |
| `repository mismatch` | Correct `package.json.repository.url` and expected GitHub repository |
| `dist-tag` rejected | npm >= 11.21.0; verify the requested tag is not a SemVer version; allow dist-tag permission if using `npm dist-tag` commands |
| version already exists | Increment the version through Release Please; npm versions are immutable |
| no provenance | Public GitHub repository + public package + eligible trusted-publishing workflow; inspect package provenance on npm |

References: [npm Trusted Publishers](https://docs.npmjs.com/trusted-publishers/), [GitHub reusable workflows](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows), [npm provenance](https://docs.npmjs.com/viewing-package-provenance/).
