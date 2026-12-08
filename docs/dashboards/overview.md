<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · **[Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md)** · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) › **How dashboards work**

<!-- /guide:header -->

# How dashboards work

A dashboard is an ordinary Markdown note. Add one property to its frontmatter and CSV Dashboard shows it as tiles for your databases, numbers, charts and lists — always up to date.

![The dashboard of the sample CRM: database tiles and the first widgets](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard.png)

## Make a note a dashboard

Put this at the very top of a note:

```markdown
---
csv-dashboard: true
---
```

The next time you open the note, it opens as a dashboard. The quickest way to get a complete one is [Create a dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/create-a-dashboard.md).

## A small example

```markdown
---
csv-dashboard: true
---

# Sample CRM

| Database  | File              | Open as | Icon          |
| --------- | ----------------- | ------- | ------------- |
| Customers | [[Customers.csv]] | card    | users         |
| Orders    | [[Orders.csv]]    | table   | shopping-cart |

> [!metric] Open tickets
>
> - source: [[Support.csv]]
> - value: count
> - where: Status != Closed

> [!chart] Tickets by status
>
> - source: [[Support.csv]]
> - type: donut
> - group: Status
```

This gives you a heading, two database tiles, a number and a donut chart. Everything else in the note — headings, text, links, lists — is shown as normal Markdown, so you can explain, group and annotate your dashboard however you like.

## Database tiles

A Markdown table that links to CSV files becomes a row of tiles. Each tile shows the database's icon, its name and the number of records, and four buttons: open as **card**, as **table**, as **form**, and **+** to add a record.

| Column       | What it does                                                      |
| ------------ | ----------------------------------------------------------------- |
| **Database** | The name on the tile.                                             |
| **File**     | A link to the CSV, such as `[[Customers.csv]]`.                   |
| **Open as**  | What a click on the tile opens: `card`, `table` or `form`.        |
| **Icon**     | A [Lucide](https://lucide.dev/icons/) icon name, such as `users`. |

Only the **File** column is needed. Without a name, the file name is used; without _Open as_, the view from the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#views); without an icon, the database's own icon.

Hold **Ctrl** (**Cmd** on a Mac) while clicking to open the database in a new tab.

## Widgets

Widgets are written as **callouts**: `> [!metric]`, `> [!chart]`, `> [!list]` and `> [!progress]`, followed by a title and a list of settings. The [widget reference](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md) lists them all.

![Charts, a progress bar and a list of the latest orders](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-widgets.png)

Click a row in a list to open that record; the table icon on a list opens the whole database.

## Dashboard or note

The same file is a dashboard and a note at once.

- In the dashboard, select the **file icon** at the top (_Open as note_) to edit the Markdown.
- In the note, select the **dashboard icon** at the top (_Open as dashboard_) to go back.
- The command _Toggle dashboard and note view_ switches either way.

In the normal note view, the widgets stay readable callouts and the database table stays a table — so the note still makes sense if CSV Dashboard isn't installed.

![The same dashboard in Obsidian's normal note view](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-as-note.png)

Prefer to open dashboards as notes? Turn off **Open dashboards as dashboards** in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#views).

## Always up to date

Dashboards update live. Add a record, close a ticket or change an amount, and every open dashboard that uses that database shows the new numbers right away.

## When something is wrong

A widget that can't be shown — a missing `source`, a file that doesn't exist, a field name that doesn't match — shows a short message in its place, so you know what to fix. The rest of the dashboard keeps working.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md"><b>Dashboards</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md"><b>Widget reference</b></a></td>
</tr></table>

<!-- /guide:footer -->
