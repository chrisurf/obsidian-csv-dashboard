## Summary

<!-- What does this PR do and why? 1–3 sentences. -->

Closes #

## Type of change

<!-- Mark with an x. Match your commit prefix (Conventional Commits). -->

- [ ] fix — bug fix (patch)
- [ ] feat — new feature (minor)
- [ ] docs — documentation only
- [ ] refactor / chore — no user-facing change
- [ ] BREAKING CHANGE (explain below)

## Changes

<!-- Bullet list of the key changes. Reference files/areas where helpful. -->

-

## Area

<!-- Tick every area this PR touches. -->

- [ ] CSV reading/writing or the schema line
- [ ] Field types, detection, formats or validation
- [ ] Card / table / form views, search, navigator
- [ ] Form layout editor
- [ ] Field configurator
- [ ] Relations
- [ ] Dashboards
- [ ] Settings, commands or menus
- [ ] User Guide / README

## Platform impact

- [ ] Desktop
- [ ] Mobile (iOS / Android)

## Data safety

- [ ] Existing CSV files are read and written as before (values, delimiter, line endings, BOM, order)
- [ ] Not applicable

## How to test

<!-- Concrete steps a reviewer can follow, e.g. with the sample vault test/vaults/sample. -->

1.

## Checklist

- [ ] `npm run build` passes (tsc + esbuild)
- [ ] `npm run lint:check` passes
- [ ] `npm test` passes
- [ ] `npm run test:e2e` passes locally (for changes to views, dashboards or saving; not run in CI)
- [ ] Added/updated tests where it makes sense
- [ ] Updated the User Guide (`docs/`, `npm run docs:build`, `npm run docs:check`) if behaviour or settings changed
- [ ] PR title follows Conventional Commits (e.g. `fix(table): …`)
- [ ] Only made-up data in samples, tests and screenshots

## Screenshots / recordings

<!-- For UI changes, before/after helps a lot — desktop and phone width. -->
