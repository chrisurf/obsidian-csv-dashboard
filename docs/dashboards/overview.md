<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · **[Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md)** · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) › **How dashboards work**

<!-- /guide:header -->

# How dashboards work

A dashboard is an ordinary Markdown note. Add one property to its frontmatter and CSV Dashboard shows it as tiles for your databases, numbers, charts and lists — always up to date.

![The Mia's Kitchen dashboard: tiles for Brands, Packages, Collaborations and Messages, then the earnings of the year, payments still open and new messages](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard.png)

## Make a note a dashboard

Put this at the very top of a note:

```markdown
---
csv-dashboard: true
---
```

The next time you open the note, it opens as a dashboard. `csv-dashboard: yes` and `csv-dashboard: dashboard` work too. The quickest way to get a complete one is [Create a dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/create-a-dashboard.md).

## The sample dashboard

This is the whole `Dashboard.md` of the [sample vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md). Mia is a (made-up) food creator who makes recipe reels for brands. Her dashboard shows her four databases, what she earned this year, what is still unpaid, her next posts and her latest messages.

```markdown
---
csv-dashboard: true
---

# Mia's Kitchen

Brand deals, packages and messages of a (made-up) food creator — all in one place.

## Databases

| Database       | File                   | Open as | Icon      |
| -------------- | ---------------------- | ------- | --------- |
| Brands         | [[Brands.csv]]         | card    | store     |
| Packages       | [[Packages.csv]]       | card    | package   |
| Collaborations | [[Collaborations.csv]] | table   | handshake |
| Messages       | [[Messages.csv]]       | table   | mail      |

## This year

> [!metric] Earned in 2026
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes and Post date >= 2026-01-01

> [!metric] Waiting for payment
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Status = Posted and Paid = no

> [!metric] New messages
>
> - source: [[Messages.csv]]
> - value: count
> - where: Status = New

> [!progress] Goal for 2026
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes and Post date >= 2026-01-01
> - goal: 5000

> [!chart] Collaborations by status
>
> - source: [[Collaborations.csv]]
> - type: donut
> - group: Status

> [!chart] Earnings by brand
>
> - source: [[Collaborations.csv]]
> - group: Brand
> - value: sum(Fee)
> - where: Paid = yes

> [!list] Next posts
>
> - source: [[Collaborations.csv]]
> - where: Post date >= today
> - sort: Post date asc
> - show: Brand, Package, Post date

> [!list] Latest messages
>
> - source: [[Messages.csv]]
> - sort: Received desc
> - show: Brand, Status
```

What you see:

- **Earned in 2026** adds up the fees of all paid collaborations posted this year: _€3,450.00_.
- **Waiting for payment** adds up the fees of posts that went live but aren't paid yet: _€1,900.00_.
- **New messages** counts the messages Mia hasn't looked at yet: _4_.
- **Goal for 2026** shows the same _€3,450.00_ against her goal of _€5,000.00_: _69 %_.
- **Collaborations by status** is a donut: how many deals are requested, confirmed, in production or posted.
- **Earnings by brand** is a bar chart of the paid fees per brand — with brand names, not IDs.
- **Next posts** lists the collaborations that go live from today on, the soonest first.
- **Latest messages** lists the newest messages with their brand and status.

Everything else in the note — the heading, the sentence under it, the _Databases_ and _This year_ headings — is shown as normal Markdown. Use text, headings and links to explain and group your dashboard however you like.

## Database tiles

A Markdown table that links to CSV files becomes a row of tiles. Each tile shows the database's icon, its name and the number of records — plus, small and muted, how many [segments](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md) it has, such as _16 records · 3 segments_ — and four buttons: open as **cards**, as **table**, as **form**, and **+** to add a record (_New brand_, _New message_ …).

| Column       | What it does                                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Database** | The name on the tile.                                                                                                                                |
| **File**     | A link to the CSV, such as `[[Brands.csv]]`.                                                                                                         |
| **Open as**  | What a click on the tile opens: `card`, `table` or `form`.                                                                                           |
| **Icon**     | A [Lucide](https://lucide.dev/icons/) icon name, such as `store`.                                                                                    |
| **Segment**  | A [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md) the tile opens and counts, such as `Open deals`. |

- **Only the File column is needed.** Without a name, the file name is used (or the alias of the link, as in `[[Brands.csv|Partners]]`). Without _Open as_, the view from the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#views). Without an icon, the database's own icon.
- **A tile with a segment** shows only that segment's records — _7 of 16 records_ — and opens the database with the segment, in the cards and the form too. Its buttons are **Open as cards**, **Open as table**, **Open in the group form** and **+** for a record that fits the segment. Add several tiles for the same file with different segments, such as _Open deals_ and _Payments_ for _Collaborations.csv_. An unknown segment shows _Unknown segment “…”_ on the tile. See [Open a segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#open-a-segment). For a tile per segment without a table, use the [`[!segment]` and `[!segments]` widgets](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#segment--one-segment).
- **Other column titles work too.** _Name_ or _Title_ for the name, _Source_, _CSV_, _Link_ or _Path_ for the file, _View_ or _Mode_ for _Open as_, _Symbol_ for the icon, _Saved view_ (the older name) or _Gespeicherte Ansicht_ for the segment. A column called just _View_ means _Open as_ — the segment's column needs the word _Segment_ or _Saved view_.
- **Plain Markdown links work** as well as wiki links: `[Brands](Brands.csv)`.
- **Files in other folders:** write the path, such as `[[Mia's Kitchen/Brands.csv]]`. A link is looked up next to the dashboard first, then from the root of the vault, then like any Obsidian link.
- **A missing file** shows a tile with a warning and _File not found_, so you see what to fix.
- Tables without links to CSV files stay ordinary tables.

Hold **Ctrl** (**Cmd** on a Mac) while you click a tile, a button, a number, a progress bar or a list row to open the database in a new tab.

## Widgets

Widgets are written as **callouts**: `> [!metric]`, `> [!chart]`, `> [!list]`, `> [!progress]`, `> [!filter]`, `> [!segment]` and `> [!segments]`, followed by a title and a list of settings. Widgets that follow each other sit side by side in a grid; a heading or text between them starts a new group. The [widget reference](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md) lists every widget and setting.

![The Earnings by brand bar chart, the Next posts list and the Latest messages list of Mia's Kitchen](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-widgets.png)

- Click a **number or progress bar** to open its database as a table, and a **segment tile** to open the table with that segment.
- Click a **bar or a slice of a chart**, or a **choice in a list**, to filter the dashboard by that value; a `[!filter]` widget gives you buttons for it — see [Clickable filters](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md). The **table icon** at the top of a chart opens its database.
- Click a **row in a list** to open that record as a card. The **table icon** at the top of a list opens the whole database.
- **Links** in the Markdown of the dashboard open as usual, and show a page preview when you hover them.

## Dashboard or note

The same file is a dashboard and a note at once.

- In the dashboard, select the **file icon** at the top (_Open as note_) to edit the Markdown. It's also in the tab's **⋯** menu.
- In the note, select the **dashboard icon** at the top (_Open as dashboard_) to go back. It's also in the tab's **⋯** menu.
- The command _Toggle dashboard and note view_ switches either way.

Once you open a dashboard as a note, that tab keeps showing the note until you switch back — so you can edit in peace.

In the normal note view, the widgets stay readable callouts with their own colors and icons, and the database table stays a table. The note still makes sense if CSV Dashboard isn't installed.

![The Mia's Kitchen dashboard in Obsidian's normal note view: the database table and the widgets as callouts](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-as-note.png)

Prefer to open dashboards as notes? Turn off **Open dashboards as dashboards** in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#views).

## Always up to date

Dashboards update live. Mark a collaboration as paid, answer a message or add a new brand, and every open dashboard that uses that database shows the new numbers right away.

## When something is wrong

A widget that can't be shown — a missing `source`, a file that doesn't exist, a field name that doesn't match — shows a short message in its place, so you know what to fix. The rest of the dashboard keeps working. [Troubleshooting](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/troubleshooting.md#a-widget-shows-an-error) lists the messages.

A dashboard with nothing in it yet says so, and asks you to open it as a note to add databases and widgets.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md"><b>Dashboards</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md"><b>Widget reference</b></a></td>
</tr></table>

<!-- /guide:footer -->
