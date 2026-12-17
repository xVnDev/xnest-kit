# Release checklist

Use this checklist before publishing `xnest-kit`.

## 1. Prepare

- [ ] Confirm target branch is `dev` or `master` and the release commit is intended.
- [ ] Confirm version alignment: major matches supported NestJS major (`12.x.y` for NestJS 12).
- [ ] Confirm changeset(s) exist for user-visible changes (`npm run changeset`).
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
- [ ] Confirm no unintended files are included.

## 4. Package dry-run

```bash
npm run build
npm pack --dry-run
```

- [ ] Confirm package contains `dist/` and required metadata (`package.json`, `README.md`).
- [ ] Confirm no secrets, `.env`, coverage, source-only temp files, or unrelated artifacts are packed.

## 5. Publish

Preferred: GitHub Release-driven publish (`.github/workflows/release.yml`).

- [ ] npm Trusted Publishing is configured for this repo/workflow.
- [ ] Create GitHub Release targeting `dev` or `master`.
- [ ] Set **Prerelease** for `next` dist-tag; leave unchecked for `latest`.
- [ ] Confirm workflow selects tag from `github.event.release.prerelease`.

Manual fallback (only when intended):

```bash
npm run release:next   # prerelease channel
npm run release        # latest channel
```

## 6. Post-publish

- [ ] Verify npm dist-tag and version: `npm view xnest-kit dist-tags version`.
- [ ] Smoke install in a clean NestJS 12 app.
- [ ] Announce/record release notes.
