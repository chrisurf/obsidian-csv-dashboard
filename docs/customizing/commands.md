<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · **[Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md)** · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) › **Commands and shortcuts**

<!-- /guide:header -->

# Commands and shortcuts

## Commands

Open the command palette (**Ctrl+P**, or **Cmd+P** on a Mac) and type _CSV Dashboard_:

| Command                                        | What it does                                                                                                                                                                                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Show what's new**                            | Shows the note with the latest features — the one that greets you after an update.                                                                                                                                                                                  |
| **Open databases overview**                    | Opens the [Databases overview](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/overviews.md) with every CSV of the vault, like the database icon in the ribbon.                                                                   |
| **Open dashboards overview**                   | Opens the [Dashboards overview](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/overviews.md) with every dashboard note, like the dashboard icon in the ribbon.                                                                   |
| **Open segments overview**                     | Opens the [Segments overview](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md) with every segment of every database, like the layers icon in the ribbon.                                                              |
| **Open segment…**                              | Lists every segment of every database. **Enter** opens it as a table, **Ctrl+Enter** (**Cmd+Enter** on a Mac) as cards. See [Segments](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md#open-a-segment-from-anywhere). |
| **Create new database**                        | Opens the [New database](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md#create-a-new-database) dialog for the folder of the open file.                                                                         |
| **Create dashboard for this folder**           | Opens the [Create dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/create-a-dashboard.md) dialog for the folder of the open file.                                                                                            |
| **Show as card**                               | Switches the open database to the card view.                                                                                                                                                                                                                        |
| **Show as table**                              | Switches to the table view.                                                                                                                                                                                                                                         |
| **Show as form**                               | Switches to the form view.                                                                                                                                                                                                                                          |
| **Add a new record**                           | Opens a new, empty record in the form — a new brand in _Brands_, a new message in _Messages_.                                                                                                                                                                       |
| **Search records**                             | Opens the search of the open database.                                                                                                                                                                                                                              |
| **Configure fields**                           | Opens the [field configurator](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md).                                                                                                                                       |
| **Edit form layout**                           | Switches to the form and turns [layout editing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md) on or off.                                                                                                                  |
| **Export clean CSV (without the schema line)** | Writes a copy of the CSV without the configuration line. See [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md#export-a-clean-csv).                                                              |
| **Store the detected schema in all CSV files** | Writes the detected configuration into every CSV of the vault that has none yet, and tells you how many files it changed.                                                                                                                                           |
| **Toggle dashboard and note view**             | Switches a dashboard note between the dashboard and the Markdown.                                                                                                                                                                                                   |

The commands from _Show as card_ to _Export clean CSV_ only appear while a database is open. _Toggle dashboard and note view_ only appears while a dashboard note is open. Without an open file, _Create new database_ and _Create dashboard for this folder_ use the root of the vault.

## Your own hotkeys

Every command can have a hotkey. Open **Settings → Hotkeys**, search for _CSV Dashboard_ and select the **+** next to a command. Good candidates: _Add a new record_ and the three _Show as_ commands.

## Built-in shortcuts

| Keys                           | Where                       | What it does                                                          |
| ------------------------------ | --------------------------- | --------------------------------------------------------------------- |
| **Ctrl+F** / **Cmd+F**         | Any database view           | Opens the search.                                                     |
| **↑** / **↓**, **Enter**       | Search suggestions          | Pick a suggestion and go to it.                                       |
| **Enter** / **Shift+Enter**    | Search                      | Next / previous match.                                                |
| **Escape**                     | Search                      | Closes the suggestions, then the search.                              |
| **←** / **→**                  | Card and form               | Previous / next record (not while you type in a field).               |
| **Enter** / **Escape**         | Record number               | Click the record number (_3 of 10_), type a number, then go / cancel. |
| Double-click                   | Table cell                  | Edit the cell. On a phone or tablet: tap a selected cell.             |
| **Enter**                      | Text field                  | Saves the value and leaves the field.                                 |
| **Escape**                     | Table cell                  | Stops editing the cell.                                               |
| **Enter** or **,**             | Multiple choice field       | Adds what you typed as a choice.                                      |
| **Backspace**                  | Empty multiple choice field | Removes the last choice.                                              |
| **Ctrl**-click / **Cmd**-click | Dashboard                   | Opens a tile, widget or list row in a new tab.                        |
| **Enter** or **Space**         | Dashboard                   | Opens the focused tile, widget or list row.                           |

## Menus

**Right-click a CSV file** in the file explorer: _Open as cards_, _Open as table_, _Open as form_, _Configure fields_, _Create dashboard_, _Export clean CSV_.

**Right-click a folder**: _New database_, and _Create dashboard_ when the folder holds CSV files.

**Right-click a row in the table** (long-press on a phone): _Open as card_, _Edit in form_, _Duplicate_ and _Delete_ the record — such as _Duplicate brand_. See [Table view](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md).

**The tab's ⋯ menu**:

- of an open database: _Configure fields_, _Edit form layout_, _Create dashboard_, _Export clean CSV_,
- of a dashboard: _Open as note_,
- of a dashboard note shown as a note: _Open as dashboard_.

## Buttons at the top

**A database** has these buttons at the top right: **search**, **edit form layout** (in the form), **configure fields** and **+** for a new record. The **card**, **table** and **form** buttons switch the view.

**A dashboard** has a **file icon** to open it as a note. **A dashboard note** has a **dashboard icon** to open it as a dashboard.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md"><b>Settings</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md"><b>Your data stays a CSV</b></a></td>
</tr></table>

<!-- /guide:footer -->
