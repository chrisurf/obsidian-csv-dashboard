/**
 * "What's new": a note shown once after a fresh install or an update, so new
 * users find their way in and long-time users discover what was added. The
 * text and the version check are pure — no Obsidian dependency — so they are
 * unit tested; `WhatsNewModal.ts` shows them.
 *
 * Update `WHATS_NEW` when a release brings something worth knowing: newest
 * first, plain words, made-up examples from the sample vault.
 */

const REPO = "https://github.com/chrisurf/obsidian-csv-dashboard";
const GUIDE = `${REPO}/blob/main/docs`;

/** The README hero, loaded remotely; the modal hides it when offline. */
export const HERO_IMAGE_URL =
  "https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/assets/hero.png";

/** "Buy me a coffee": the one place the plugin asks for optional support. */
export const BUY_ME_A_COFFEE_URL = "https://buymeacoffee.com/chrisurf";
export const BUY_ME_A_COFFEE_IMAGE_URL =
  "https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/assets/buymeacoffee.png";

/** The User Guide, linked at the end of the note. */
export const GUIDE_URL = `${GUIDE}/README.md`;

/** Markdown shown in the modal: the newest changes first, then the basics. */
export const WHATS_NEW = `## 🕸️ See who is linked to whom

- 🔵 **Graph** — \`[!graph]\` draws records as dots and their links as lines, like Obsidian's graph view — across several databases. Point at a dot to see its neighbours, drag it, click it to open the record.
- 🔀 **Many-to-many** — \`via: [[Collaborations.csv]]\` turns a connections table into lines: which brands booked which packages, at a glance.
- 🎯 **Around one record** — \`start: Bloom Oat Drinks\` and \`depth: 2\` show its neighbourhood. Every card shows its own graph at the bottom.
- 🧭 **More examples** — the sample vault has new dashboards: a deal pipeline, a network, a reading room. The guide walks through all six, with ideas for your own.

[Graph](${GUIDE}/dashboards/widgets.md#graph--who-is-linked-to-whom) · [Example dashboards](${GUIDE}/dashboards/examples.md)

## 🗂️ Boards, groups and the way through

- 📋 **Grouped lists** — \`group: Chapter\` puts a heading over each chapter with its lessons below. A new value is a new group by itself; fold the ones you don't need.
- 🧱 **Boards** — \`[!board]\` shows the groups as columns of cards. Drag a card to another column to change its status. The table can show a database as a board too, and a segment remembers it.
- 🧭 **Flow** — \`[!flow]\` draws records that depend on each other as boxes from left to right: what comes first, what comes next. A lesson's card shows the lessons around it.

[Board](${GUIDE}/dashboards/widgets.md#board--groups-side-by-side) · [Flow](${GUIDE}/dashboards/widgets.md#flow--the-way-along-dependencies)

## 🔎 Search on a dashboard

\`[!search]\` finds records as you type — in every field, linked names and lookups too, with the words marked where they were found. \`creme\` finds _Crème brûlée_. With \`filter: on\` the whole dashboard follows.

[Search](${GUIDE}/dashboards/widgets.md#search--find-records-on-the-dashboard)

## 🔗 Lists that link to themselves, sorted in steps

- 🔁 **A relation to the same database** — a lesson requires another lesson, a task waits for another task. The card shows both directions, under a name you choose, such as _Needed for_.
- ↕️ **Sort by several fields** — chapter, then number: Shift-click a second column, or use the new sort button. Segments keep it, and lists read \`sort: Chapter, Nr\`. Choices sort in the order of their options.
- 🩹 **Fixed:** a click on a linked record's chip opens it again, in the card, the table and the form.

[Link records of the same database](${GUIDE}/fields/relations.md#link-records-of-the-same-database) · [Sort by several fields](${GUIDE}/views/table.md#sort-by-several-fields)

## ↩️ Undo any change

A status picked by mistake while scrolling, a wrong date, a deleted record — take it back with one tap.

- 🔔 **Undo right away** — after every change a notice says what changed, with **Undo**.
- ⏪ **Undo and redo in the toolbar** — press and hold to see the latest changes; **Ctrl/Cmd+Z** and **Ctrl/Cmd+Shift+Z** on a computer.
- ✏️ **Reset a field** — **Escape** (or the toolbar's round arrow) puts back what a field had before you started typing.
- 🛡️ **Safe** — exactly that change is turned back, and a value changed elsewhere in the meantime isn't overwritten without asking. **Delete** no longer asks first: undo brings the record back.
- 💾 **Save when you leave a record** — a new setting between saving right away and only with **Save**.

[Undo changes](${GUIDE}/views/undo.md)

## 🧭 The guide, step by step

New pages in the User Guide show how to use CSV Dashboard, not just what it can do: plan your databases, set one up, link two of them, build a dashboard, and the moves of everyday work — with pictures from Mia's Kitchen.

[Step by step](${GUIDE}/step-by-step/README.md)

## 🔗 Clickable links in your records

Text fields now show Markdown the way a note does: \`[[Welcome]]\` opens the note, a web link opens the page, and **bold**, _italic_ and #tags look right — in the card and in the table.

- 👆 **One click** opens a linked note; **Ctrl/Cmd-click** opens it in a new tab, and hovering shows a preview.
- 📋 **In the table** a link opens instead of starting to edit the cell.
- 🔗 **Link from the other side** — on a brand's card, the new **link** icon next to **+** links an existing collaboration: search by name, select it, done. The link is saved in the collaboration; **×** unlinks it again. A relation cell in the table opens the same search. [Link an existing record](${GUIDE}/fields/relations.md#link-an-existing-record-from-the-card)
- 🗑️ **Delete from the card** — a **Delete** button next to **Edit** removes the record; **Undo** brings it back.
- 🎛️ **Clearer filter bar** — conditions are outlined chips, the buttons next to them look like buttons, all at one height, readable with any accent color.
- 📱 **Fold the filter bar** to one line — count and number of conditions — so a long filter leaves room for your records. On a phone it starts folded.

[Links and Markdown in text](${GUIDE}/fields/field-types.md#links-and-markdown-in-text)

## 🎯 Dashboards open your saved views

A widget or tile on a dashboard can now name a **saved table view** — \`view: Open deals\`. One click takes you straight to the records that matter.

- 🗂️ **Cards, table, form or +** — buttons next to the widget's title open the view as cards, as a table or in its group form, or start a new record.
- 🔁 **The filter comes along** — in the cards and the form, the arrows step only through the view's records.
- ✍️ **Group forms** — **+** opens a form that keeps to the view's records and fills in what makes the group, such as the status _Requested_ for _Open deals_. Add one record after another; the group's fields are locked until you open the lock.
- 🧷 **Defaults per view** — set extra values new records of a view start with.
- 🧮 **Tiles per view** — add a _Saved view_ column to the database table and the tile counts only its records: _7 of 16 records_.
- 🏷️ **Segment tiles** — \`[!segment]\` shows one segment with its count, icon and color; \`[!segments]\` shows all segments of a database, or the pinned ones of every database. A segment you save in the table appears right away.
- 🧱 **A segments overview** — a third icon in the ribbon (layers) lists every saved view of every database with its count, such as _3 of 18 records_. Open one as cards, table or form, add a record to it, pin it, give it an icon and a color, or put it on a dashboard. The command _Open segment…_ jumps to any of them. [Segments](${GUIDE}/getting-started/segments.md)

[Segment widgets](${GUIDE}/dashboards/widgets.md#segment--one-segment) · [Open a segment](${GUIDE}/dashboards/widgets.md#open-a-segment) · [Add records in a group](${GUIDE}/views/form.md#add-records-in-a-group)

## ⭐ All your databases and dashboards in one place

Two new icons in the ribbon on the left open an overview of **every database** and **every dashboard** in your vault.

- 🗂️ **Tiles or a table** — switch with one click. Group by folder, or see everything side by side.
- 🔎 **Search with suggestions**, a folder filter and sorting by name, folder, last change or size.
- ⭐ **Favorites** — star what you use most; it always stays on top.
- ✏️ **One click to work** — open a database as cards, table or form, configure its fields, or open and edit a dashboard.

[More about the overviews](${GUIDE}/getting-started/overviews.md)

## 🔍 Filter your tables

- 🧲 **A filter on every column** — pick values from a list, or type with suggestions. Combine filters with **and** or **or**.
- 📌 **Pin a filter** and it stays: the card and the form then step only through the matching records.
- 🗃️ **Table views** — save your own sets of columns, filter and sort, like _Open deals_ or _Reading list_, and switch between them.

[Filter records](${GUIDE}/views/filters.md) · [Table views](${GUIDE}/views/table-views.md)

## 📊 Dashboards you can click

- 👆 **Click a bar or a value** and the whole dashboard follows — also lists of linked databases: click a country in _Authors_ and the _Books_ list shows their books.
- 🔘 **Filter buttons** — the new \`[!filter]\` widget shows the values of a field as buttons, with a filter that is already on when you open the dashboard.
- 📅 **Smarter conditions** — \`or\`, brackets and dates like _this month_ or _last 30 days_, birthdays with \`anniversary in next 7 days\`, and placeholders like \`{this month}\`.

[Clickable filters](${GUIDE}/dashboards/clickable-filters.md) · [Widget reference](${GUIDE}/dashboards/widgets.md)

## 🔗 Keep every value in one place

- 🧩 **Lookup fields** show a value of the linked record — the author's country right on the book — without copying it. Filter, group and count by them too.
- 🌍 **Relations across folders** — link to a database anywhere in your vault. Set it up once in **Configure fields**.
- ➕ **New linked record from the form** — create the brand or author right where you need it, without leaving the record.
- 👁️ **Sections that appear when they apply** — show the _Loan_ section only when a book is _Lent out_.
- 🎂 **Dates without a year** — enter \`--12-24\` for a birthday when you don't know the year.

[Relations and lookups](${GUIDE}/fields/relations.md) · [Form layout](${GUIDE}/views/form-layout.md)

## ✨ CSV Dashboard at a glance

Every CSV file opens as a small database — as **cards**, a **table** or a **form**, with field types, validation and links between databases. A note with \`csv-dashboard: true\` becomes a **dashboard** of tiles, numbers, charts and lists. Your data stays a plain CSV, on desktop and mobile.

New here? Try the sample vault in the [User Guide](${GUIDE_URL}), or open the overview of your databases with the button below.`;

/**
 * Whether to show the note for the running version: whenever it differs
 * from the last version the user has seen — after a fresh install (nothing
 * seen yet) and after an update, but never twice for the same version.
 */
export function shouldShowWhatsNew(currentVersion: string, lastSeenVersion: string): boolean {
  return currentVersion !== "" && currentVersion !== lastSeenVersion;
}
