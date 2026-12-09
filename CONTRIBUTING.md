# Contributing to CSV Dashboard

Thanks for your interest in improving CSV Dashboard! This guide covers how to set
up the project, the conventions we follow, and how to get a change merged.

## Prerequisites

- **Node.js 24** and **npm** (the CI uses Node 24; see `.nvmrc`).
- An Obsidian vault for manual testing (the plugin runs on desktop and mobile).
  The sample vault in `test/vaults/sample` is a good start.

## Getting started

```bash
git clone https://github.com/chrisurf/obsidian-csv-dashboard.git
cd obsidian-csv-dashboard
npm install
npm run dev      # esbuild watch build → main.js and styles.css
```

To try your build in Obsidian, symlink or copy the repo into a test vault at
`<vault>/.obsidian/plugins/csv-dashboard/` (it must contain `main.js`,
`manifest.json`, and `styles.css`), then enable the plugin and reload.

Styles are written in `src/styles/*.css` and joined into `styles.css` by the
build — edit the files in `src/styles/`, never `styles.css`.

## Project layout

The architecture, conventions, and design decisions are documented in
[`CLAUDE.md`](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/CLAUDE.md)
— it is the single source of truth for how the codebase is organized (CSV and
schema, the database model and store, views, the field configurator,
dashboards, and the pure-logic/thin-glue split). The product brief is
[`CONCEPT.md`](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/CONCEPT.md).
Please skim both before making non-trivial changes.

## Branching

Branch from an up-to-date `main`; never commit directly to `main`. Use
`type/short-kebab-description`:

| Type        | Prefix     | Example                  |
| ----------- | ---------- | ------------------------ |
| Feature     | `feature/` | `feature/kanban-view`    |
| Bug fix     | `fix/`     | `fix/table-sort-dates`   |
| Docs only   | `docs/`    | `docs/dashboard-widgets` |
| Chore/infra | `chore/`   | `chore/bump-deps`        |

## Commit messages — Conventional Commits

```
<type>(<optional-scope>): <summary>
```

- Types: `feat`, `fix`, `docs`, `refactor`, `chore`, `test`, `style`, `ci`.
- `fix` → patch, `feat` → minor, a `BREAKING CHANGE:` footer (or `!`) → major.
- Imperative mood ("add", "fix" — not "added").

## The quality gate

Run the full gate before opening or updating a PR:

```bash
npm run build && npm run lint:check && npm test && npm run format:check && npm run docs:check
```

- **Build** — `tsc` type-check + esbuild bundle.
- **Lint** — ESLint with `eslint-plugin-obsidianmd` (the same guideline ruleset
  the official plugin scanner uses), and `npm run lint:css` for the styles. Use
  Obsidian-friendly APIs: `window.setTimeout`, CSS classes over inline styles,
  Obsidian CSS variables for colors.
- **Test** — Jest. Put testable logic in pure modules and unit-test it; keep
  view/DOM code thin. The Jest env has no DOM. Name tests `*.unit.test.ts` and
  include "Unit" in the `describe`.
- **End-to-end** — `npm run test:e2e` runs the plugin in a sandboxed Obsidian
  with the sample vault. Run it locally for changes to views, dashboards or
  saving; it does not run in CI.
- **Format** — Prettier. Run `npm run format` to auto-fix.
- **User Guide** — `npm run docs:check` (see below).

## Documentation

- The **User Guide** lives in `docs/`, one page per feature. Pages and their
  order are in `docs/guide.json`; `npm run docs:build` writes the navigation.
  Use absolute links only (`https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/…`,
  images on `raw.githubusercontent.com`).
- **Screenshots**: `npm run docs:screenshots` takes them in a sandboxed Obsidian
  with the sample vault, desktop and iPhone size, straight into `docs/images/`.
- Update the guide (and the README, when it changes what the plugin is about)
  whenever behaviour or settings change.

## Guidelines to keep in mind

- **Never rewrite the user's data.** Keep values, delimiter, line endings and
  order as they are; configuration lives only in the `#csv-dashboard:v1:` line.
- **Desktop and mobile.** Check every change with touch and at phone width.
- **Made-up data only** in samples, tests, screenshots and docs.
- Do not hand-edit `version` / `manifest.json` / `versions.json`. Merging into
  `main` publishes a release: the version follows from the Conventional
  Commits (`feat` → minor, others → patch), so name your commits carefully.

## Pull requests

- Open PRs into `main`. Fill in the
  [PR template](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/.github/pull_request_template.md),
  including the **Area** and **Platform impact** boxes.
- Link issues with a closing keyword so they close on merge: `Closes #123`.
- Keep build, lint, tests, formatting and the guide check green before
  requesting review.

## Reporting bugs & requesting features

Use [GitHub Issues](https://github.com/chrisurf/obsidian-csv-dashboard/issues). For
bugs, include your OS/platform, Obsidian version, clear reproduction steps and,
if you can, a small CSV with made-up data. Please label issues accurately
(`bug`, `enhancement`, …).

Thanks for contributing! 🗂️
