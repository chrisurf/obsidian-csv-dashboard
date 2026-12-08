# CSV Dashboard — Concept

> Turn CSV files in your Obsidian vault into small relational databases with a
> table, a form and a card view — and tie them together with a dashboard
> written in plain Markdown. Enough to run a simple CRM, inventory or
> ticket system without leaving Obsidian.

This document describes what the plugin is for, how it behaves and the
decisions behind it. It is the brief the implementation follows.

---

## 1. The idea

Obsidian is great at notes, but structured records — customers, products,
support tickets, orders — are awkward as notes. One Markdown file per record
works, yet it clutters folders and is hard to edit in bulk.

A CSV file is the natural home for records: one row per record, one column per
field, readable by every spreadsheet and script. What is missing in Obsidian is
the **database experience** around it:

- the CSV is not even visible in the file explorer by default,
- there is no way to say _what_ a column is (a date, an amount in EUR, a phone
  number, a link to another table),
- there is no comfortable way to enter or browse records on a phone,
- and there is no overview across several related tables.

CSV Dashboard adds exactly that, while the data stays a plain CSV file.

**Scope of the first version:** CSV files only. Rendering folders of Markdown
notes as records is intentionally left out.

## 2. Everything lives in the CSV

All configuration of a database — field types, formats, validation, visibility,
the form layout, relations — is stored **inside the same CSV file**. Copy the
file and the whole database comes with it; nothing needs to be configured
again.

Plain text cannot truly hide anything, so the plugin uses the least intrusive
form there is: **one single first line**

```
#csv-dashboard:v1:eyJ2ZXJzaW9uIjoxLCJmaWVsZHMiOlt7…
```

- It is compact base64 (URL-safe) of a JSON document, so it contains no comma,
  semicolon or quote. Spreadsheet apps show it as one cell in the first row;
  tools such as pandas (`comment="#"`) skip it.
- The plugin hides it in every view and keeps it intact on every save.
- A command **Export clean CSV** writes a copy without the line for tools that
  need pure CSV.
- Files without the line still work: the schema is detected automatically.

## 3. Views of a database

Opening a `.csv` file shows the CSV Dashboard view. A segmented switch at the top
changes between three views; the default view is a setting.

| View      | Purpose                                                                                   | Editable |
| --------- | ----------------------------------------------------------------------------------------- | -------- |
| **Table** | Spreadsheet-like overview: sort, scan, edit cells inline.                                 | yes      |
| **Form**  | One record at a time, laid out as a responsive form for quick entry.                      | yes      |
| **Card**  | One record at a time as a clean, read-only profile with images, audio and video rendered. | no       |

Shared by all three:

- **Search** at the top (collapsible): type to get autocomplete suggestions
  across all fields, see how many records match, step through matches, jump to
  the record (table: scroll + highlight the row; form/card: show the record).
- **Record navigator** at the bottom (form and card): first · previous ·
  "12 of 240" (tap to jump to a number) · next · last, plus _New record_.
- The **⋯ menu** of the tab (and the file's context menu in the explorer)
  offers _Configure fields_, _Edit form layout_, _Create dashboard_, _Export
  clean CSV_.
- Fully responsive: desktop, tablet and phone, using container queries so the
  layout follows the width of the pane, not of the screen.

## 4. Fields

### 4.1 Types

| Type                         | Stored as                                              | Form input                            | Card / table display        |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------- | --------------------------- |
| Text                         | text                                                   | text box                              | text                        |
| Long text                    | text (may contain line breaks)                         | auto-growing text area                | paragraph(s)                |
| Number                       | integer                                                | numeric                               | grouped digits              |
| Decimal                      | number, configurable separator                         | numeric                               | locale format               |
| Currency                     | number, configurable separator                         | numeric + currency sign               | `€ 1,250.00` per locale     |
| Percent                      | number                                                 | numeric + `%`                         | `12.5 %`                    |
| Yes / No                     | configurable pair (true/false, yes/no, 1/0, ja/nein …) | toggle                                | ✓ / –                       |
| Date                         | configurable format (ISO default)                      | date picker                           | configurable display format |
| Date & time                  | configurable format                                    | date-time picker                      | configurable display format |
| Time                         | `HH:mm`                                                | time picker                           | `HH:mm`                     |
| Email                        | text                                                   | email keyboard                        | mailto link                 |
| Phone                        | text                                                   | phone keyboard                        | tel link                    |
| URL                          | text                                                   | url keyboard                          | link                        |
| Choice                       | one value                                              | dropdown with search, _add new value_ | colored chip                |
| Multiple choice              | values separated by `, `                               | chip picker with search, _add new_    | chips                       |
| Rating                       | 0–5                                                    | stars                                 | stars                       |
| Image / Audio / Video / File | vault path, `[[wikilink]]` or URL                      | path + _pick from vault_ + preview    | rendered media              |
| Relation                     | ID(s) of records in another CSV                        | searchable record picker              | link to the record          |
| ID                           | unique key, generated                                  | read-only                             | text                        |

Choice options are the configured list **plus** every value already present in
the column; a new value can be added right in the form.

### 4.2 Automatic detection

When a CSV has no stored schema, CSV Dashboard looks at the header names and the
values and proposes types: `id`/`key` columns become the ID, `email`/`phone`/
`url` by name or content, dates in ISO or common European/US formats, numbers
and decimals (dot or comma), yes/no pairs, image/audio/video by file
extension, and columns with few distinct repeating values become _Choice_.

- By default the detected schema is used in memory and written into the file
  the first time something is saved (a record or the configuration).
- A setting can write the detected schema into **all** CSV files of the vault
  automatically. It is off by default, because CSV files may also be used by
  other tools.

### 4.3 Per-field options

- **Label** (display name; the CSV header stays untouched), help text,
  placeholder, default value.
- **Visibility per view:** table, form and card independently (e.g. an
  internal note visible in the form but not on the card).
- **Validation:** required, unique, min/max (value or length), regular
  expression with a custom message, and the type's own rules (valid date,
  email, phone, amount …).
- **Formats:** date storage format and display format; currency code, locale,
  decimals and decimal separator in the file; number of decimals.
- Read-only.

### 4.4 Validation and saving

- Values are validated as you type; errors appear under the field in plain
  language.
- **Auto-save** (default on): every valid change is written to the CSV
  immediately. Invalid values are never written; the field keeps your input and
  shows what is wrong.
- With auto-save **off**, the form shows _Save_ and _Discard_. _Save_ validates
  the whole record and only writes it when everything is valid.
- A new record is a draft until it is valid (e.g. required fields filled in).

## 5. Form layout

The form is a **responsive 12-column grid** divided into **sections**
("Contact", "Address", "Notes" …).

- **Edit layout** mode: drag fields by their handle to reorder them or move
  them between sections (mouse and touch); set the width per field (¼, ⅓, ½,
  ⅔, ¾, full); add, rename, reorder and remove sections; hide fields into a
  tray and bring them back.
- On narrow panes fields stack automatically (container queries): phones
  always show one column, tablets at most two.
- The card view uses the same sections and order, so arranging the form also
  arranges the card.

## 6. The card view

A read-only, easy-to-read profile of one record:

- **Header:** image (avatar or cover) of the configured image field, the title
  field and a subtitle field.
- **Media:** images, audio and video render from vault files or URLs. A file
  that cannot be found shows a clear "not found" placeholder with the path so
  it can be fixed; an empty image field shows a neutral default (initials
  avatar in the theme's accent color).
- **Formatting:** dates, currencies, numbers, booleans and links shown in their
  display format.
- **Related records:** records of other databases in the same folder that link
  to this one (e.g. the support tickets of a customer), each opening that
  record.

## 7. Relations

Databases in the **same folder** form one data set.

- Each database can have an **ID field**. If there is none, CSV Dashboard offers
  to add an `id` column; new records get the next number (or a short unique
  key for text IDs).
- A **Relation** field points to another CSV in the folder and stores the ID of
  the linked record (or several IDs for to-many). The form shows a searchable
  picker displaying the target's title field; the card shows a link.
- Reverse relations are derived automatically (see _Related records_ above).

## 8. Dashboards

A dashboard is a **Markdown note** with the frontmatter property

```yaml
---
csv-dashboard: true
---
```

It stays a perfectly readable note in Obsidian's normal views, and CSV Dashboard
renders it as a dashboard (by default, configurable; switch any time from the
tab's actions).

### 8.1 Databases

A Markdown table whose rows link to CSV files becomes a row of database tiles
with icons for _card_, _table_ and _form_ and the number of records:

```markdown
| Database  | File              | Open as | Icon      |
| --------- | ----------------- | ------- | --------- |
| Customers | [[Customers.csv]] | card    | users     |
| Products  | [[Products.csv]]  | table   | package   |
| Tickets   | [[Tickets.csv]]   | form    | life-buoy |
```

The name in the table is the database's display name; _Open as_ is what a
click on the tile opens.

### 8.2 Widgets

Widgets are written as **callouts** with a list of settings. In the normal
note view they render as readable callouts; in the dashboard view as widgets.

```markdown
> [!metric] Customers
>
> - source: [[Customers.csv]]
> - value: count

> [!chart] Tickets by status
>
> - source: [[Tickets.csv]]
> - type: donut
> - group: Status
```

| Widget     | Shows                                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| `metric`   | One number: `count`, `sum(Field)`, `avg(Field)`, `min(…)`, `max(…)`, `unique(Field)`, optional `where` filter. |
| `chart`    | Bar or donut chart of records grouped by a field (count or sum).                                               |
| `list`     | The top records by a sort field, with chosen columns.                                                          |
| `progress` | A value against a goal, e.g. closed tickets of all tickets.                                                    |

Everything else in the note (headings, text, links) is rendered as normal
Markdown, so the dashboard can be written by hand.

### 8.3 Creating a dashboard

Right-click a CSV (or a folder) → **Create dashboard**: choose which CSV files
of the folder to include and their names; CSV Dashboard writes the note with a
database table and a starter metric per database.

## 9. Settings

- Default view for databases (card, table or form).
- Auto-save (on) — off shows Save / Discard in the form.
- Write the detected schema into all CSV files automatically (off).
- Open dashboards as dashboards (on).
- Default locale, currency and date display format for new fields.
- **Databases:** every CSV in the vault, with its status (configured /
  detected) and buttons to configure fields or open it.

## 10. Engineering principles

- TypeScript strict, esbuild, ESLint with `eslint-plugin-obsidianmd`, Prettier,
  Jest — same toolchain as Obsidian Voice.
- Pure, unit-tested logic (CSV parsing, schema header, detection, formatting,
  validation, dashboard parsing, aggregations) separated from thin Obsidian
  glue (views, modals, settings).
- Robust CSV: RFC 4180 quoting, multi-line cells, `,` `;` and tab delimiters
  (detected and preserved), UTF-8 BOM and line endings preserved.
- Theme-aware styling with Obsidian CSS variables only; light and dark themes.
- Desktop and mobile (`isDesktopOnly: false`); end-to-end tests in a sandboxed
  Obsidian with made-up sample data only.
- No personal data anywhere in the repository: all samples are fictitious.
