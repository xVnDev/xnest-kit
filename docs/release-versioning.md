# Release versioning policy

This document defines how `xnest-kit` versions are aligned with NestJS and how
npm dist-tags are selected.

## Version alignment

- **Major version = NestJS major line.** `xnest-kit@12.x.y` targets NestJS `12.x`.
  When the supported NestJS major changes, `xnest-kit` major changes in lockstep.
- **Minor version (`x.y.0`)** = backward-compatible feature additions, new
  wrappers/modules, or meaningful capability expansions within the same NestJS
  major line.
- **Patch version (`x.y.z`)** = backward-compatible bug fixes, docs/type fixes,
  internal refactors with no public API break, and security/performance fixes.

Breaking changes are not shipped in patch/minor releases. If a breaking change is
required within the Nest 12 line, it requires an explicit major-policy decision;
otherwise it waits for the next Nest major alignment.

The `0.0.x` tags and npm versions already on the registry are historical and are
left untouched. Changesets starts from the `12.0.0` baseline in `package.json`.

## Release flow

Changesets owns version numbers and changelogs; GitHub Actions owns publishing.

| Step            | Trigger                       | Result                                                                              |
| --------------- | ----------------------------- | ----------------------------------------------------------------------------------- |
| Record a change | `npm run changeset`           | A changeset file describing the bump                                                |
| Version         | Push to `master`              | Workflow opens/updates the **Version Packages** PR (`package.json`, `CHANGELOG.md`) |
| Publish         | Merge the Version Packages PR | Workflow publishes the new version to npm with OIDC                                 |

The workflow only runs on pushes to `master`. Publishing is never done locally.

## Prerelease and dist-tags

| Channel | Changesets mode                                    | npm dist-tag |
| ------- | -------------------------------------------------- | ------------ |
| Stable  | Pre mode exited (`npm run pre:exit`)               | `latest`     |
| Next    | Pre mode entered (`npm run pre:enter`, tag `next`) | `next`       |

Rules:

- The publish job uses npm Trusted Publishing (OIDC) with `id-token: write`.
  The npmjs trusted publisher must be for `xVnDev/xnest-kit`, workflow
  `release.yml`, with `npm publish` allowed. Configurations created after
  2026-09-03 allow only `npm stage publish` by default, so `npm publish` must be
  selected explicitly. `npm dist-tag` is not used by the workflow; the tag comes
  from the Changesets publish plan.
- Provenance is generated automatically by npm for OIDC publishes from this
  public repository; no `--provenance` flag or npm token is needed.
- Do not publish stable and next from the same version bump. Exit pre mode
  before the stable Version Packages PR is merged.

## Changesets commands

```bash
npm run changeset   # record a change
npm run version     # apply version/changelog updates locally (the workflow does this in CI)
npm run pre:enter   # enter next prerelease mode
npm run pre:exit    # exit prerelease mode before a stable release
```

## Evidence

- Package version baseline is `12.0.0` (`package.json`), aligned to NestJS 12.
- Runtime deps target Nest 12 (`@nestjs/common@^12.0.1`, `@nestjs/core@^12.0.1`).
- `.changeset/config.json` uses `baseBranch: master`; the release workflow
  runs on pushes to `master`.
