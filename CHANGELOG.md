# Changelog

All notable changes to this project are documented here.

## [0.3.1](https://github.com/shubhamtaywade82/npm-release-kit/compare/v0.3.0...v0.3.1) (2026-12-25)


### Bug Fixes

* **cli:** fix double-escaped regex and YAML quoting ([#15](https://github.com/shubhamtaywade82/npm-release-kit/issues/15)) ([36ac384](https://github.com/shubhamtaywade82/npm-release-kit/commit/36ac384556ab412aa300aed6ad6c6afa0c4efb42))

## [0.3.0](https://github.com/shubhamtaywade82/npm-release-kit/compare/v0.2.2...v0.3.0) (2026-12-24)


### Features

* **release-contracts:** publication contracts, verified first-release status, reviewed-release pins ([e4780b7](https://github.com/shubhamtaywade82/npm-release-kit/commit/e4780b77fe57362c2c9027d33c6f6fa566baa2cb))


### Bug Fixes

* **publish:** wait long enough for npm to serve a new version ([0570321](https://github.com/shubhamtaywade82/npm-release-kit/commit/0570321a8d3481ff1a694efa6e0a081e5d425708))
* **publish:** wait long enough for npm to serve a new version ([bed9481](https://github.com/shubhamtaywade82/npm-release-kit/commit/bed9481e10b174265695e61ccc2c91161a30cef0))

## [0.2.2](https://github.com/shubhamtaywade82/npm-release-kit/compare/v0.2.1...v0.2.2) (2026-11-29)


### Bug Fixes

* update npm-release-kit path in package.json ([1da1949](https://github.com/shubhamtaywade82/npm-release-kit/commit/1da1949351eb5b95535912afd28b6c4ca7a95e46))

## [0.2.1](https://github.com/shubhamtaywade82/npm-release-kit/compare/v0.2.0...v0.2.1) (2026-11-28)


### Bug Fixes

* **publish:** read the caller filename from the workflow_ref claim ([4b0ed86](https://github.com/shubhamtaywade82/npm-release-kit/commit/4b0ed864b8ee32cb2048c6949ef303be8aa60bb1))

## [0.2.0](https://github.com/shubhamtaywade82/npm-release-kit/compare/v0.1.0...v0.2.0) (2026-11-28)


### Features

* build reusable npm release toolkit ([c420c15](https://github.com/shubhamtaywade82/npm-release-kit/commit/c420c1539a470d0784978cc6d8c7036693bb5b79))


### Bug Fixes

* **cli:** interpolate template values in src/cli.js ([e7d3de2](https://github.com/shubhamtaywade82/npm-release-kit/commit/e7d3de28a819c00aea37f67eed97386a95c473b0))
* pin bootstrap workflow to immutable kit commit ([41b1b9f](https://github.com/shubhamtaywade82/npm-release-kit/commit/41b1b9f17af77e33fbbd36dc86f90f5c987f35ec))
* pin reusable workflows to immutable bootstrap commit ([22dcff8](https://github.com/shubhamtaywade82/npm-release-kit/commit/22dcff89975abc907945a8d04af6402da10bd70e))
* **publish:** upload the dot-prefixed artifact directory ([abe724f](https://github.com/shubhamtaywade82/npm-release-kit/commit/abe724f020a9d60551556ef9e8c3ab77472e3fee))

## [Unreleased]

## [0.1.0] - 2026-11-28

### Added

- Initial release toolkit with a local CLI, manifest and tarball validation, reusable GitHub Actions workflow, templates, and documentation.
