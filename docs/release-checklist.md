# Release checklist

Use this checklist before publishing `xnest-kit`.

## 1. Prepare

- [ ] Confirm target branch is `dev` or `master` and the release commit is intended.
- [ ] Confirm version alignment: major matches supported NestJS major (`12.x.y` for NestJS 12).
- [ ] Confirm changeset(s) exist for user-visible changes (`npm run changeset`).
- [ ] Update the README **Features and status** table when a subpath's status or
      API changes.
- [ ] Refresh `docs/compatibility-matrix.md` and `docs/roadmap.md` for new or
      changed first-party module APIs, env variables, and fallback behavior.
- [ ] If using prerelease mode: `npm run pre:enter` (next) / `npm run pre:exit` before stable.

## 2. Verify (must be green)

Run:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run format:check
```

Expected: all commands exit 0.

## 3. Version/changelog

```bash
npm run version
```

- [ ] Review `package.json` version bump.
- [ ] Review `CHANGELOG.md` entries.
- [ ] Update `released.md` with the release-level feature/status summary.
- [ ] Confirm no unintended files are included.

## 4. Package dry-run

```bash
npm run build
npm pack --dry-run
```

- [ ] Confirm package contains `dist/` and required metadata (`package.json`, `README.md`).
- [ ] Confirm no secrets, `.env`, coverage, source-only temp files, or unrelated artifacts are packed.

## 5. Publish

Publishing happens only in `.github/workflows/release.yml` on a push to
`master`. Merging the **Version Packages** PR is what triggers the publish.

- [ ] npmjs trusted publisher is configured for `xVnDev/xnest-kit`, workflow
      `release.yml`, with `npm publish` allowed (and `npm dist-tag` only if tags
      are managed separately). Configs created after 2026-09-03 allow only
      `npm stage publish` by default.
- [ ] Pre mode matches the target channel: `.changeset/pre.json` present for
      `next`, removed via `npm run pre:exit` for `latest`.
- [ ] Merge the Version Packages PR; do not publish locally.

No `release`/`release:next` scripts are available; local publishing is not part
of the process.

## 6. Post-publish

- [ ] Verify npm dist-tag and version: `npm view xnest-kit dist-tags version`.
- [ ] Smoke install in a clean NestJS 12 app.
- [ ] Announce/record release notes.
