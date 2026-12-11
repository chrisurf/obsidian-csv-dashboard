<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · **[Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md)** · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) › **Databases and dashboards overviews**

<!-- /guide:header -->

# Databases and dashboards overviews

Three icons in the ribbon on the left show everything CSV Dashboard knows about in your vault:

- **Databases** (database icon) lists every CSV file.
- **Dashboards** (dashboard icon) lists every note with `csv-dashboard: true`.
- **Segments** (layers icon) lists every saved segment of every database, such as _Open deals_. It has [its own page](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md).

You can also open them with the commands _Open databases overview_, _Open dashboards overview_ and _Open segments overview_. Each overview opens in its own tab, and clicking the icon again brings that tab back.

## What you see

![The databases overview: a tile per database, grouped by folder, with search, star, layout buttons and a segments link](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/overview-databases.png)

1. **Search** — type part of a name or folder.
2. **Tiles or table** — switch how the list looks.
3. **Star** — make it a favorite; favorites come first.
4. **2 segments** — show only this database's segments.

Every database shows its name, the folder it lives in, how many records, fields and relations it has, and when it last changed. A database with [segments](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md) also shows how many, such as **2 segments**: click it to see just those in the Segments overview. The name is the one you gave the database in **Configure fields**. Without one, it is the file name.

Every dashboard shows its name, its folder, how many database tiles and widgets it has, and the databases it reads. Click a database chip to open that database.

![The dashboards overview: a tile per dashboard note with the databases it reads](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/overview-dashboards.png)

The overviews update by themselves when you add, rename, change or delete files.

## Open and edit

Click a database or dashboard to open it. Hold Ctrl (Cmd on a Mac) to open it in a new tab.

A database has buttons to open it as **Cards**, **Table** or **Form**. **Configure fields** (sliders icon) opens the field settings, and **More options** (⋯) has the rest of the file menu, like _Create dashboard_ and _Export clean CSV_.

A dashboard has **Open**, which shows the dashboard, and **Edit**, which opens the note in the editor so you can change its tables and widgets. **More options** offers _Open in new tab_ and _Open as note_.

**New database** and **New dashboard** at the top ask for a folder and create one there.

## Favorites

Click the star on a database or dashboard to make it a favorite. Favorites always come first, in their own **Favorites** group, and the rest follows below under **Databases** or **Dashboards**. Click the star again to remove it. Favorites stay when you rename or move a file.

## Search, filter and sort

- **Search** finds entries by name and folder. Every word you type must match, and accents don't matter. While you type, suggestions appear: pick a database or dashboard to open it right away, or pick a folder to show only that folder.
- **Folder** shows only the entries of one folder (it appears when there is more than one folder).
- **Star** next to it shows favorites only.
- **Group by folder** (folder icon) splits the list into one group per folder, or puts everything side by side. It starts on for databases, since a folder often holds databases that belong together, and off for dashboards. The folder always shows on each entry.
- **Sort** by folder, name, last change or size (records of a database, tiles and widgets of a dashboard). The arrow button switches between ascending and descending.

## Tiles or table

The two buttons on the right switch between **tiles** and a **table**. The table has one row per entry: click a column header to sort by it, and click it again to reverse the order. On a narrow pane or a phone the table hides the less important columns.

Your choice of view and sort is remembered for each overview.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/home-library.md"><b>Example: a home library</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md"><b>Segments</b></a></td>
</tr></table>

<!-- /guide:footer -->
