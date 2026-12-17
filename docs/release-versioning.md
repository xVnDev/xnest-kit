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

## Prerelease and dist-tags

`xnest-kit` uses Changesets for versioning/changelog and GitHub Releases for
publish triggers.

| Channel | GitHub Release type                | npm dist-tag | Command (manual)       | Intended use                                                |
| ------- | ---------------------------------- | ------------ | ---------------------- | ----------------------------------------------------------- |
| Stable  | Published release (not prerelease) | `latest`     | `npm run release`      | Production-ready release from `dev`/`master` release target |
| Next    | Prerelease                         | `next`       | `npm run release:next` | Pre-release validation before stable promotion              |

Rules:

- The release workflow publishes only when the GitHub Release target is `dev` or `master`.
- The workflow selects dist-tag from `github.event.release.prerelease`:
  - `true` => publish with `next`
  - `false` => publish with `latest`
- Mark the GitHub Release as **Prerelease** before publishing when targeting `next`.
- Do not publish stable and next from the same GitHub Release event.

## Changesets flow

```bash
# record a change
npm run changeset

# apply version/changelog updates
npm run version
```

For prerelease versioning mode (when needed):

```bash
npm run pre:enter   # enter next prerelease mode
npm run pre:exit    # exit prerelease mode before stable release
```

## Evidence

- Package version is currently `12.0.0` (`package.json`), aligned to NestJS 12.
- Runtime deps target Nest 12 (`@nestjs/common@^12.0.1`, `@nestjs/core@^12.0.1`).
- Release workflow publishes on GitHub Release publication and uses npm Trusted Publishing (OIDC).
