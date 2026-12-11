# CLAUDE.md

Guidance for Claude Code (and any AI assistant / contributor) working in this
repository. This file is **self-contained** — architecture, conventions, and
workflow all live here. Keep it up to date as the codebase evolves.

---

## 1. What this is

**CSV Dashboard** — an Obsidian plugin that turns CSV files into small relational
databases. A CSV opens in a view with three modes (**card**, **table**,
**form**), fields have types, formats and validation, databases in the same
folder link to each other (**relations**), and a Markdown note with
`csv-dashboard: true` in its frontmatter renders as a **dashboard** of tiles,
metrics, charts, lists and progress bars. It runs on **desktop and mobile**
(iOS / Android), theme-aware, with no network access and no account.

All configuration of a database (types, formats, validation, layout,
relations) is stored **in the CSV itself**, as one first line
`#csv-dashboard:v1:<base64url JSON>`. The plugin hides it and keeps it intact;
"Export clean CSV" writes a copy without it. `CONCEPT.md` is the product brief
the implementation follows.

### Tech stack

- **TypeScript** (strict) — primary language.
- **Obsidian API** (`obsidian` 1.13.x) — plugin framework; `minAppVersion` 1.8.7.
- **esbuild** — bundler (`esbuild.config.mjs`, outputs `main.js`; joins
  `src/styles/*.css` in name order into `styles.css`).
- **ESLint** + `eslint-plugin-obsidianmd` — linting and Obsidian-specific rules;
  **stylelint** for the CSS.
- **Prettier** — formatting (`printWidth` 100).
- **Jest** (`jest-environment-node`) + `ts-jest` — unit tests in `tests/`.
- **WebdriverIO** + `wdio-obsidian-service` — end-to-end tests and the User
  Guide screenshots in a sandboxed Obsidian with the sample vault.
- **SortableJS** — drag and drop in the form layout editor and the field list.
- **monkey-around** — the patch that opens dashboard notes in the dashboard view.

---

## 2. Architecture

The rule throughout: **pure, unit-tested logic** (CSV, schema, detection,
formatting, validation, the database model, dashboard parsing and
aggregation, the schema editor's draft) is separated from **thin Obsidian
glue** (views, modals, settings, the store).

### Entry point

- `src/main.ts` re-exports the plugin class — the manifest's entry.
- `src/plugin.ts` (`CsvDashboardPlugin`) loads settings, creates the store,
  registers the database view for `.csv` (`registerExtensions`), the
  dashboard view, commands, file-explorer menus (`file-menu`) and the
  settings tab. It owns `openDatabase`, `configureFields`, `newDatabase`,
  `exportClean` and `storeSchemaInAllFiles`.

### CSV and schema (`src/csv/`, `src/schema/`) — pure

| File                   | Responsibility                                                                                                                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `csv/csv.ts`           | RFC 4180 parse/serialize: quoting, multi-line cells, delimiter detection (`,` `;` tab `\|`), BOM and line endings kept.                                                                      |
| `schema/types.ts`      | `FieldType`, `FieldSchema`, `DatabaseSchema`, layout types, `TYPE_INFO` (label, icon, default width), widths.                                                                                |
| `schema/header.ts`     | Reads/writes the `#csv-dashboard:v1:` line (base64url JSON — no comma, semicolon or quote).                                                                                                  |
| `schema/detect.ts`     | `detectSchema` (types from names + values, ID/title/subtitle/image, relations to sibling CSVs), `reconcileSchema` (keep a stored schema in step with the file's columns), `normalizeLayout`. |
| `schema/dates.ts`      | Date/time parsing and formatting with storage and display formats; dates without a year (`--MM-DD`, `noYear`, sorted before dated values).                                                   |
| `schema/format.ts`     | Display values per type, number/currency/percent formatting, yes/no values, media kinds, sort values.                                                                                        |
| `schema/validate.ts`   | Per-type rules plus required, unique, min/max, pattern — plain-language messages.                                                                                                            |
| `schema/conditions.ts` | Conditional form sections (`showWhen`): whether a section shows for a record, hidden fields, rule text, renames.                                                                             |
| `schema/relations.ts`  | Relation targets: file name for the same folder, vault path across folders; rewriting them on renames.                                                                                       |

### Data (`src/data/`)

- `database.ts` — **pure** model of one CSV: header, rows, schema, `get/set`,
  `addRow/duplicateRow/deleteRow`, `nextId` (numbers, prefixed numbers, short
  random keys), `validateRecord`, search (accent-insensitive, every word must
  match), `serialize(withSchema)`.
- `filter.ts` — **pure** record filter engine shared by the table and the
  dashboards: conditions and AND/OR groups, typed comparisons, dynamic dates
  (`this month`, `last N days`, `anniversary in …`), value placeholders
  (`{this month}`, `{this day}`, `{today}` …) and the `where` parser.
  Lookups are filtered through `FilterOptions.lookups` (values + linked
  field, multi-valued like a multiple choice); `recordValues` reads any field
  of a record, lookups included. `filterKeys(db)` = columns + lookups (pass it
  to `cleanFilter`, not `db.header`).
  `filterLabels.ts` — operators per field type and chip texts.
- `sort.ts` — **pure** sorting by up to three levels (`sortRows`, empty
  values last in every level, ties keep file order), `parseSortLevels`
  (`Chapter asc, Nr desc`), `clickSort` (plain click / Shift-click on a
  header), `viewSortLevels` (a segment stores `sort` + `thenBy`, so older
  versions keep reading the first level). Choices sort by option order
  (`sortValue` in `schema/format.ts`).
- `groups.ts` — **pure** records in groups for the grouped `[!list]`, the
  `[!board]` and the table as a board: order (options / linked name or
  `order` / value), "None" last, multi-values in each group, `movedValue`
  for dragging a card, `isGroupable`, `canMoveBetweenGroups`.
- `graph.ts` — **pure** graph of records across databases: `buildGraph`
  (edges from every relation, undirected, counted; `via` turns a
  connections table into many-to-many lines), `distances` /
  `neighborhood` (start + depth, nearest first), `subgraph`,
  `withoutOrphans`, `layoutGraph` (deterministic force layout: spiral start,
  repulsion within reach, springs, gravity, start pinned in the middle).
- `flow.ts` — **pure** flow along dependencies: `edgesFromLinks`,
  `neighborhood` (start + depth), `layoutFlow` (steps by longest path over
  Tarjan's strongly connected parts — cycles share a step and are marked —
  and barycenter ordering within a step).
- `history.ts` — **pure** undo/redo: `History` (steps per action, limit
  100, session only; one per file via `store.history(path)`), `conflicts`
  (a value changed meanwhile), `applyStep`. Every write in `DatabaseView`
  records a step (`record` / `recordSet`); undo applies exactly that change
  and saves as usual.
- `linkRecords.ts` — **pure** linking from the other side (a brand's card
  links an existing collaboration): `linkState` (linked / free / elsewhere for
  a single link), `withLink` / `withoutLink`. The value is written into the
  linking record, never into the open one.
- `lookup.ts` — **pure** lookup fields (values from the linked record; virtual,
  never a CSV column); `lookupResolver` (targets indexed by ID once, for
  filters and dashboards), `lookupFilterField` (the lookup typed like its
  linked field, for the filter UI). `newRecord.ts` — **pure** fields and prefill of the
  "new linked record" form.
- `store.ts` — Obsidian glue: loads and caches databases, saves them,
  finds CSV files, detects relations against sibling files in the same
  folder, resolves cross-folder relations (and updates their targets on
  renames) and emits change events so open views and dashboards update live.

### Views (`src/views/`)

- `DatabaseView.ts` — the `TextFileView` for `.csv`: toolbar (name + count,
  view switch, search, layout, configure, +), mode switching, the draft /
  auto-save logic for the form (new records are drafts until valid; Save /
  Discard bar when auto-save is off or for a new record), the record
  navigator, ←/→ keys, Mod+F search, related records for the card.
- `CardRenderer.ts` — read-only profile: header (image or initials avatar,
  title, subtitle, choice chips), fields in the layout's sections, media,
  "File not found" placeholders, records of other databases linking here
  (with + to create a linked record).
- `TableRenderer.ts` — sortable columns, in-place editing (double click,
  or tap a selected cell on touch), checkboxes for yes/no, row menu (open as card,
  edit in form, duplicate, delete), rows rendered in chunks of 150.
- `FormRenderer.ts` — the 12-column grid in sections and the **layout
  editor** (SortableJS: drag fields within/between sections, widths ¼–Full,
  hidden tray, add/rename/reorder/remove sections). Container queries make it
  pair up / stack on narrow panes.
- `links.ts` — the view's link handlers (capture phase on the whole view):
  internal links in rendered Markdown open like in a note (Ctrl/Cmd: new
  tab, hover preview); every other `<a>` (relation chips, input actions,
  external links) keeps its own click. Never stop an event it doesn't handle.
- `linkFromCard.ts` — the card's "Records linking here": **link** icon
  (search and link an existing record, asks before replacing a single link)
  and **×** (unlink), saved in the other database's file.
- `context.ts` — `ViewContext` shared by the renderers (db, file, format
  context, related lookups), `recordSortValue` (lookups by first value,
  relations by linked name); `standaloneContext.ts` for forms outside a view.
- Relations to the database itself: `backlinks()` in `DatabaseView` adds the
  own fields that target the own file; pickers hide the record itself; the
  card's section title comes from `backlinkTitle` (`relation.inverse`, "Linked
  here as …"); `CardRenderer` draws a "Flow" per self-relation.
- Table as a board: `TableViewState.board` (a field key, saved in the segment
  as `view.board`); `DatabaseView.renderBoardMode` uses `ui/board.ts`.
- `FilterPopover.ts` / `FilterBar.ts` — the column filter of the table and the
  bar of active filters. A filter applies to every mode of the open database;
  a pinned filter is stored as `schema.filter`.
- `TableViewBar.ts` — the saved table views picker above the table (select,
  save as new, update, rename, delete, default, choose columns). The pure
  model is `data/tableViews.ts` (`schema.views`, `schema.defaultView`): a
  selected view's filter **is** the active filter; the pinned filter belongs
  to the built-in "All fields" view. Renames/removals follow in
  `renameColumn` / `removeColumn` / `applyDraft` / `reconcileSchema`.

### UI building blocks (`src/ui/`)

`fieldInput.ts` (one input per type), `display.ts` (values as chips, links,
stars …), `media.ts` (resolve vault paths / wikilinks / URLs, placeholders),
`suggest.ts` (file picker and `RecordPickerModal` — the one record
search used by the form's relation input, relation cells of the table and
the card's link icon), `SearchBar.ts`, `RecordNavigator.ts`,
`ConfirmModal.ts`, `NameModal.ts`, `ColumnPickerModal.ts` (tick and drag
table columns), `SortModal.ts` (up to three sort levels, for touch),
`board.ts` (columns of cards, SortableJS drag between columns), `panZoom.ts`
(move/zoom an SVG drawing — buttons, Ctrl/Cmd+wheel, pinch — fitting itself
via ResizeObserver once on screen; shared by flow and graph), `flow.ts`
(SVG flow: boxes, arrows), `graph.ts` (SVG graph: dots per database color,
hover highlights neighbours, drag dots, legend toggles databases, labels
keep their screen size), `folded.ts` (folded groups per vault in
`app.loadLocalStorage`),
`recordChange.ts` (an undoable change of one value outside its view, with
the Undo notice — used by linking from a card and dragging on a board), `NewDatabaseModal.ts` (templates), `SectionConditionModal.ts`
("Show only when…" for a form section; the pure rules live in `schema/conditions.ts`).

### Field configurator (`src/schemaEditor/`)

- `draft.ts` — **pure** editable copy of the schema (fields keyed by uid,
  renames, trash), `apply.ts` — **pure** `applyDraft` (renames columns,
  adds/removes columns, writes the schema). Nothing touches the file until
  Save.
- `SchemaEditorModal.ts` (two panes; on phones list → details with "All
  fields"), `databaseDetails.ts`, `fieldDetails.ts`, `optionsEditor.ts`
  (choices with colors, drag to reorder, add values from the data),
  `relationEditor.ts` (target, shown field, multiple; offers an ID column),
  `controls.ts`, `confirm.ts`, `host.ts`.

### Dashboards (`src/dashboard/`)

- `parse.ts` — **pure**: frontmatter, database table → tiles, callouts →
  widgets (`metric`, `chart`, `list`, `progress`, `filter`), Markdown in between.
- `aggregate.ts` — **pure**: values (`count`, `sum/avg/min/max/unique(F)`),
  `where` filters (parsed by `data/filter.ts`: `and`/`or`, brackets, lists,
  dynamic dates), grouping, top records, goals.
- `crossFilter.ts` — **pure**: clickable filters on a dashboard (click a
  chart bar or chip; same field OR, different fields AND).
- `linkedFilter.ts` — **pure**: clickable filters along relations, one hop
  (forward: the widget's relation points to the filtered database; backward:
  the filtered database points to the widget's; forward wins). The view
  passes relation targets resolved by the store, so other folders work.
- `filterWidget.ts` — **pure**: the `[!filter]` widget — values with
  counts, `default:` start filters (set once per opening), `multiple: no`.
- `flowWidget.ts` — **pure**: `[!flow]` settings (`relation` or `edges` +
  `from`/`to`/`where`, `start`, `depth`, `color`, `show`, `unmatched`),
  `relationEdges`, `tableEdges`, `findRecord`.
- `graphWidget.ts` — **pure**: `[!graph]` settings (`source` list, `via`,
  `start` incl. "Database: name", `depth`, `orphans`, `labels`,
  `unmatched`, `limit`, `height`), `findStart`, `GRAPH_COLORS` (the view
  keeps one color per database for the whole dashboard). The card's
  "Graph" (`CardRenderer.renderLocalGraph`) uses `ctx.relatedAll()`.
- `searchWidget.ts` — **pure**: `[!search]` — `parseQuery` (words and
  "phrases"), `buildIndex` (accent-folded text with positions, built once
  per database until the data changes), `search` (all terms, scored,
  marked snippets), `sourceList` (several sources). With `filter: on` the
  view intersects every widget's rows with the hits (`withSearchFilters`)
  and shows it in the filter bar.
- `segmentWidget.ts` — **pure**: the `[!segment]` / `[!segments]` widgets —
  which segments show (pinned of all databases without `source`), icon,
  color, description, texts and errors.
- `template.ts` — **pure**: the starter dashboard Markdown.
- `DashboardView.ts` — renders blocks, updates on store events; header
  action "Open as note". The whole dashboard is built off-screen and swapped
  in; things a widget sets up (board drag, timers) register on `building`,
  the component of the render in progress. Grouped lists, `[!board]`,
  `[!flow]` and `[!search]` live here too.
- `switch.ts` — opens dashboard notes in the dashboard view via a
  monkey-around patch of `setViewState`, remembers when the user chose the
  note; `index.ts` registers the view, the "Open as dashboard" action and the
  toggle command; `CreateDashboardModal.ts`.

### Overviews (`src/browser/`)

- `catalog.ts` — **pure**: search, suggestions, folder/favorites filters,
  sorting, favorites-first grouping, favorites following renames, dashboard
  summaries.
- `CatalogView.ts` — shared `ItemView` (tiles / table, header tools);
  `DatabasesView.ts` and `DashboardsView.ts` fill it; `index.ts` registers the
  views, the ribbon icons, the commands and the rename tracking. Favorites
  are paths in the plugin settings (a personal preference, not database
  configuration).
- **Segments overview** (third ribbon icon, `layers`): `SegmentsView.ts`
  fills the same `CatalogView` with every segment (`schema.views`) of every
  database — grouped by database (custom `groupOf`) or folder, narrowed to
  one database via the view state `only` (the "3 segments" link of a
  database tile). `segmentCatalog.ts` — **pure**: favorite keys
  `path#segmentId` (`favoriteSegments`, following renames/deletes), the
  "Open segment…" switcher items, duplicate names. `segmentSource.ts`
  counts segments with lookups and linked titles (`summarizeSegments`);
  `segmentActions.ts` opens, renames, restyles, duplicates, pins, deletes
  segments (through the store) and adds `[!segment]` snippets to
  dashboards; `segmentModals.ts` (icon/color modal, pickers). Entries that
  share a file carry a unique `key` and a `context` (database name).

### What's new (`src/whatsNew/`)

`whatsNew.ts` — **pure**: the curated Markdown (`WHATS_NEW`, newest first,
links into the guide) and `shouldShowWhatsNew` (once per version, after an
install or an update; `lastWhatsNewVersion` in the settings).
`WhatsNewModal.ts` shows it, with buttons to the overviews; the command
_Show what's new_ opens it again. Update `WHATS_NEW` with every release that
brings something worth knowing.

### Settings (`src/settings/`)

`settings.ts` (interface, defaults, view-type ids, `csv-dashboard: true`
key) and `SettingTab.ts` (Views, Saving, Formats, Databases list). The tab is
declarative: `getSettingDefinitions()` (Obsidian 1.13+, searchable) with
`get/setControlValue`; `display()` renders the same definitions for older
versions. Add a setting there once, not twice.

### Directory map

```
src/
├── main.ts, plugin.ts      # entry, plugin class
├── csv/                    # RFC 4180 CSV
├── schema/                 # types, header line, detection, dates, format, validation
├── data/                   # Database model (pure) + store (Obsidian glue)
├── views/                  # DatabaseView + card/table/form renderers
├── ui/                     # inputs, display, media, pickers, search, navigator, modals
├── schemaEditor/           # field configurator (pure draft/apply + modal panes)
├── dashboard/              # parse/aggregate/template/crossFilter/linkedFilter/filterWidget (pure) + view, switch, modal
├── browser/                # databases and dashboards overviews (catalog.ts pure)
├── settings/               # settings model and tab
└── styles/                 # *.css joined into styles.css
tests/                      # Jest unit tests, mocks/obsidian.ts
test/                       # e2e specs (wdio) and the sample vault test/vaults/sample (Mia's Kitchen)
docs/                       # User Guide (see below)
scripts/                    # guide.ts (User Guide), hero.py (README hero image)
```

---

## 3. Best practices (patterns to keep)

- **Pure logic in small modules, Obsidian glue thin.** New parsing,
  formatting, validation or aggregation goes into a pure module with unit
  tests; views only call it.
- **Never rewrite the user's data.** Changing a field's type never changes
  values; saving keeps delimiter, line endings, BOM, row and column order.
  Only `applyDraft` renames or removes columns, and only on Save.
- **The schema line is the single source of configuration.** Don't add a
  second store for per-database settings. Respect `storeSchemaOnSave`.
- **Desktop and mobile.** Every change must work with touch and at phone
  width. Layout follows the pane via container queries, not the screen.
- **Never name a method `open`, `close`, `load`, `onload`, `getState` … on a
  `View` subclass** unless you mean to override it. A private `open()` once
  shadowed `View.open()` and the dashboard never attached to its tab.
- **Keep `\uXXXX` escapes as escapes.** The Write tool turns `\uXXXX` in
  source into literal characters; write such strings with an editor/shell
  or check the diff.
- **Lint like Obsidian's community scan.** `eslint-plugin-obsidianmd` and
  `typescript-eslint` stay current (the scan uses the latest), `no-unsafe-*`
  and `ui/sentence-case` are errors, and `tsconfig.json` has `"types": []`
  and `lib` ES2019 — the scan has no `@types/node`, so an API outside `lib`
  (e.g. `flatMap` under ES2018) turns into "unsafe any" warnings there.
  Tests use `tsconfig.test.json` (Jest and Node types).
- **Newer Obsidian API → raise `minAppVersion`, never guard it.** The
  community scan rejected `requireApiVersion` guards that passed our lint
  (0.5.0). ESLint forbids importing `requireApiVersion`; `check:release`
  fails when `minAppVersion` is lower than an earlier release's.
- **Keep `"strict": true` in `tsconfig.json`.** Without it the lint misses
  type assertions the community scan reports.
- **Use Obsidian-friendly APIs the linter enforces:** `window.setTimeout`,
  CSS classes / `setCssProps` instead of inline styles, Obsidian CSS
  variables only (light and dark themes).
- **Sentence case** for headings, setting names and UI text.
- **Made-up data only** — samples, tests, screenshots and docs use
  fictitious names and `example.com` addresses.
- New user-facing behaviour is reflected in the **User Guide** (`docs/`),
  when notable in the **What's new** note (`src/whatsNew/whatsNew.ts`) and,
  when it changes what the plugin is about, the **README**.

---

## 4. Development workflow

### Branch naming

Always branch from an up-to-date `main`. **Never commit directly to `main`.**
Use `type/short-kebab-description`:

| Type        | Prefix     | Example                  |
| ----------- | ---------- | ------------------------ |
| Feature     | `feature/` | `feature/kanban-view`    |
| Bug fix     | `fix/`     | `fix/table-sort-dates`   |
| Docs only   | `docs/`    | `docs/dashboard-widgets` |
| Chore/infra | `chore/`   | `chore/bump-deps`        |

Lowercase, hyphen-separated, short and descriptive. One branch per logical
change.

### Commit messages — Conventional Commits

```
<type>(<optional-scope>): <summary>
```

- Types: `feat`, `fix`, `docs`, `refactor`, `chore`, `test`, `style`, `ci`.
- Scope encouraged, e.g. `feat(dashboard):`, `fix(table):`, `docs(guide):`.
- `fix` → patch, `feat` → minor, a `BREAKING CHANGE:` footer → major.
- Imperative mood ("add", "fix" — not "added").
- **No attribution lines** — no `Co-Authored-By: …` and no "Generated with …"
  in commits or pull requests. Commits use the Git identity from the config.

### Pull requests

- Open PRs into `main`. The template at `.github/pull_request_template.md` is
  applied automatically — fill it in, including **Area** and **Platform
  impact**.
- Link issues with a closing keyword: `Closes #123`.
- Keep build, lint, tests, formatting and the guide check green before
  requesting review. CI runs on PRs into `main` (see Releases below);
  merging publishes a release.

### Commands

| Task              | Command                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| Build (typecheck) | `npm run build` (tsc + esbuild)                                                                                     |
| Dev watch build   | `npm run dev`                                                                                                       |
| Lint              | `npm run lint:check` (or `npm run lint` to autofix), `npm run lint:css`                                             |
| Format            | `npm run format:check` (or `npm run format` to write)                                                               |
| Test (unit)       | `npm test` / `npm run test:unit`                                                                                    |
| Test (e2e)        | `npm run test:e2e` (sandboxed Obsidian, sample vault; local only, not in CI)                                        |
| User Guide        | `npm run docs:build` / `docs:check` / `docs:screenshots`                                                            |
| README hero       | `python3 scripts/hero.py` (needs Pillow)                                                                            |
| Run in Obsidian   | `make demo` (sandboxed Obsidian, temp copy of the sample vault), `make dev`, `make sandbox`, `make install VAULT=…` |

Run the full gate before pushing:

```
npm run build && npm run lint:check && npm test && npm run format:check && npm run docs:check
```

### User Guide (`docs/`)

The user documentation lives in `docs/`: one Markdown page per feature,
grouped in section folders, each with a `README.md` overview;
`docs/README.md` is the start page. The root `README.md` is a short,
use-case-led entry that links into the guide.

- **Pages and their order** are in `docs/guide.json`. `npm run docs:build`
  (`scripts/guide.ts`, then Prettier) writes what every page shares between
  `<!-- guide:… -->` markers: the menu and breadcrumb (`header`), previous /
  next (`footer`), the table of contents (`toc`, start page) and a section's
  page list (`pages`). Never edit inside the markers.
- **Every link is absolute** — pages as
  `https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/…`, images as
  `https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/…`.
  Obsidian shows the README in the plugin details and turns relative links
  into broken internal links. `npm run docs:check` fails on relative links,
  missing files or headings, images nobody uses and out-of-date navigation.
- **Screenshots** come from `npm run docs:screenshots`
  (`test/specs/user-guide.e2e.ts`, desktop and iPhone size, `mobile-` prefix):
  a sandboxed Obsidian with a temporary copy of the sample vault — never
  personal data. Images go straight into `docs/images/`; check the diff
  before committing. `python3 scripts/hero.py` rebuilds `assets/hero.png`
  from them.
- **Every new feature gets marked screenshots.** Show where to click, not
  just what it looks like:
  1. Add a step `it("marked: …")` to `test/specs/user-guide.e2e.ts`
     (desktop: `if (mobile) return;`). Bring the sandbox into the state to
     show, then `mark([...])` draws numbered orange frames (`at` selector,
     `has` text, `all` for a group, `pos` of the number), `shot(name)`,
     `unmark()`. Number in reading order, left to right, top to bottom.
  2. Take only the new pictures:
     `npm run build && GUIDE_ONLY=desktop npx wdio run ./wdio.guide.conf.mts --mochaOpts.grep "marked: …"`.
  3. Look at every picture before using it: numbers readable, not cut off,
     not covering what they point at or each other, no random sandbox
     names. Adjust `pos` and retake until it is right.
  4. Put the picture on the page with a numbered list right under it — one
     short sentence per number, same numbers as in the picture.
  5. Delete `docs/images/whats-new.png` (taken on every run, used nowhere).
  6. `npm run docs:build && npm run docs:check`.
- **Getting started stays visual.** Each page shows at least one picture;
  a workflow is numbered steps, each with its picture. Two examples are
  walked through: Mia's Kitchen (`sample-vault.md`) and the Home Library
  (`home-library.md`).
- **Two kinds of pages.** _Step by step_ (`docs/step-by-step/`) is task-led:
  how to plan, set up, link, build a dashboard and work every day, in
  numbered steps with screenshots. The other sections are the reference:
  one feature per page, every option. A new feature goes into the reference;
  when it changes how people set things up, also adjust the step-by-step page.
- Style: short sentences, sentence-case headings, second person, bold UI
  names, italic command names, made-up examples.
- **The guide is written in English** — every page, heading and example.
- **GitHub wiki:** `.github/workflows/wiki.yml` publishes the guide to the
  repository's wiki after every merge into `main` that touches `docs/`.
  `scripts/wiki.ts` (`npm run docs:wiki -- <folder>`) turns each page into a
  flat wiki page named after its title (`docs/README.md` → `Home`), points
  links between guide pages at the wiki, drops the header menu and writes
  `_Sidebar.md` and `_Footer.md`. `docs/` is the only source.

### Testing conventions

- Unit tests live in `tests/`, named `*.unit.test.ts`; `describe` blocks
  include **"Unit"** so `npm run test:unit` finds them.
- Obsidian is mocked in `tests/mocks/obsidian.ts`; extend it when a test needs
  a new API surface. Jest runs in Node — favour tests on the pure modules
  over view tests. A test that needs a DOM starts with the
  `@jest-environment jsdom` docblock and imports `tests/mocks/dom.ts`
  (Obsidian's `createEl`, `addClass` … on `HTMLElement`), e.g.
  `tests/links.unit.test.ts`.
- End-to-end specs live in `test/specs/` and run against
  `test/vaults/sample` (made-up data).
- **The sample vault is the product's showcase.** `test/vaults/sample/Mia's Kitchen`
  is a made-up food creator: `Brands`, `Packages`, `Collaborations` (brand +
  package = who booked what) and `Messages`, plus `Dashboard.md`. Keep its
  examples everyday and non-technical. `tests/sample-vault.unit.test.ts` pins
  what detection and the dashboard must make of it — change both together, then
  rerun `npm run docs:screenshots` and `python3 scripts/hero.py`.
  **Cooking Class** (`Lessons.csv` with a relation to itself, segments
  _Course order_ and _Progress board_, and a dashboard with search, grouped
  list, board and flows) is the example for 0.5's features;
  `test/specs/cooking-class.e2e.ts` covers it and `tests/helpers/lessons.ts`
  holds the same lessons for unit tests. Example dashboards beyond the
  overview: `Mia's Kitchen/Deal pipeline.md`, `Mia's Kitchen/Network.md`,
  `Home Library/Reading room.md` — `test/specs/dashboards.e2e.ts` renders all
  six without widget errors and tests the graph; `docs/dashboards/examples.md`
  walks through them.
  The README hero image is built from the everyday **Home Library** folder
  (`Books`, `Authors`, its dashboard): `npm run docs:screenshots` writes its
  screenshots to `assets/hero-src/`, `python3 scripts/hero.py` assembles them.
- `tests/fixtures/crm/` holds the older CRM CSVs that the dashboard unit tests
  compute against; they are test data only, not shown to users.

### Releases

Merging into `main` publishes a release (`.github/workflows/release.yml`):
it computes the next version from the Conventional Commits since the last
tag (`feat` → minor, everything else → patch, `!` / `BREAKING CHANGE` →
major; the first release uses `package.json`), runs format, lint, CSS lint,
unit tests and `npm run check:release`, builds, then commits the version
(`chore(release): x.y.z`), pushes the tag `x.y.z` (no `v`, equal to the
manifest version) and creates the GitHub release with `main.js`,
`manifest.json` and `styles.css` plus a build provenance attestation.

- Leave `version` in `package.json`, `manifest.json` and
  `versions.json` alone; the release workflow sets them together
  (`version-bump.mjs`).
- `npm run check:release` (`scripts/check-release.mjs`) enforces Obsidian's
  directory rules: `id` lowercase letters and hyphens without "obsidian";
  `name` and `description` without "Obsidian" or "plugin"; `description` 10–250
  characters, capital first, ends with a period, only letters, digits and
  `. , ! ? ' " -`; versions in step; `minAppVersion` never lower than an
  earlier release's; `README.md` and `LICENSE` present. In pull requests it
  runs with `--before-bump`: the manifest still names the last release, which
  may keep the older `minAppVersion` it shipped with.
- PR checks: `feature.yml` (format, lint with the scanner's rule set incl.
  `ui/sentence-case`, CSS lint, unit tests, guide check, release check, audit,
  build, wiki pages) and `lockfiles.yml` (npm lockfile in sync, no yarn/pnpm
  lockfile).
- **End-to-end tests run locally only, never in CI.** A desktop Obsidian in
  GitHub Actions costs too many minutes. Run `npm run test:e2e` before pushing
  changes to views, dashboards or saving, and note the result in the PR.
- `wiki.yml` publishes the User Guide to the GitHub wiki on pushes to `main`.
