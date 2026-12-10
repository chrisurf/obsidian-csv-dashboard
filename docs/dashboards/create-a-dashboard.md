<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · **[Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md)** · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) › **Create a dashboard**

<!-- /guide:header -->

# Create a dashboard

CSV Dashboard can write a complete starter dashboard for a folder of databases. You can change everything afterwards — it's just a note.

## Start

Any of these opens the dialog:

- Right-click a **folder** in the file explorer → **Create dashboard**. The entry is there when the folder holds CSV files.
- Right-click a **CSV file** → **Create dashboard** (for the file's folder).
- The tab's **⋯** menu of an open database → **Create dashboard**.
- The command _Create dashboard for this folder_ — for the folder of the file you have open, or the root of the vault when nothing is open.

A folder without CSV files shows the message _There are no CSV files in this folder._

## Choose what to include

![The Create dashboard dialog for Mia's Kitchen with Brands, Collaborations, Messages and Packages ticked](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/create-dashboard.png)

Every CSV file of the folder is listed, in alphabetical order, and ticked.

- **Tick** the databases to show. Untick the ones you don't need.
- **Name** — the name on the tile, such as _Brands_. The file name is shown under it.
- **Open as** — what a click on the tile opens: **Cards**, **Table** or **Form**. It starts with the view from the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#views).
- **Note name** — the name of the new note. Default: _Dashboard_. It's saved in the same folder. If a note with that name exists, CSV Dashboard adds a number — _Dashboard 2_.

Select **Create**. The new dashboard opens right away — as a note instead, when **Open dashboards as dashboards** is off in the settings. **Create** is grayed out until at least one database is ticked.

## What you get

For Mia's Kitchen with all four databases ticked, the new note has:

- **A heading** with the folder's name: _Mia's Kitchen_.
- **A _Databases_ section** with a table of database tiles: names, the view to open and an icon that suits each name — `store` for brands, `package` for packages, `handshake` for collaborations, `mail` for messages, `users` for clients and contacts, `shopping-cart` for orders. A database with its own icon keeps it.
- **An _Overview_ section** with:
  - a **metric** with the number of records for every database,
  - a **donut chart** for every database with a choice field, grouped by its first one — _Brands by category_, _Collaborations by status_, _Messages by channel_,
  - a **list of the five latest records** of the first database with a date field, sorted by that date — _Latest brands_, newest partner first.

```markdown
> [!chart] Collaborations by status
>
> - source: [[Collaborations.csv]]
> - type: donut
> - group: Status
```

From there, edit the note to add filters, sums, progress bars or text. The [widget reference](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md) shows every option; [How dashboards work](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/overview.md#dashboard-or-note) shows how to switch to the note. A good next step is a metric like _Earned in 2026_ from the [sample dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/overview.md#the-sample-dashboard).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md"><b>Clickable filters</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md"><b>Customizing</b></a></td>
</tr></table>

<!-- /guide:footer -->
