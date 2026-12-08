<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · **[Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md)** · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) › **Commands and shortcuts**

<!-- /guide:header -->

# Commands and shortcuts

## Commands

Open the command palette (**Ctrl+P**, or **Cmd+P** on a Mac) and type _CSV Dashboard_:

| Command                                        | What it does                                                                                                                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Create new database**                        | Opens the [New database](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md#create-a-new-database) dialog for the current folder.                     |
| **Create dashboard for this folder**           | Opens the [Create dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/create-a-dashboard.md) dialog.                                                               |
| **Show as card**                               | Switches the open database to the card view.                                                                                                                                                           |
| **Show as table**                              | Switches to the table view.                                                                                                                                                                            |
| **Show as form**                               | Switches to the form view.                                                                                                                                                                             |
| **Add a new record**                           | Opens a new, empty record in the form.                                                                                                                                                                 |
| **Search records**                             | Opens the search of the open database.                                                                                                                                                                 |
| **Configure fields**                           | Opens the [field configurator](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md).                                                                          |
| **Edit form layout**                           | Switches the form to [layout editing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md).                                                                         |
| **Export clean CSV (without the schema line)** | Writes a copy of the CSV without the configuration line. See [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md#export-a-clean-csv). |
| **Store the detected schema in all CSV files** | Writes the detected configuration into every CSV that has none yet.                                                                                                                                    |
| **Toggle dashboard and note view**             | Switches a dashboard note between the dashboard and the Markdown.                                                                                                                                      |

## Your own hotkeys

Every command can have a hotkey. Open **Settings → Hotkeys**, search for _CSV Dashboard_ and select the **+** next to a command. Good candidates: _Add a new record_ and the three _Show as_ commands.

## Built-in shortcuts

| Keys                        | Where              | What it does                             |
| --------------------------- | ------------------ | ---------------------------------------- |
| **Ctrl+F** / **Cmd+F**      | Any database view  | Opens the search.                        |
| **↑** / **↓**, **Enter**    | Search suggestions | Pick a suggestion and go to it.          |
| **Enter** / **Shift+Enter** | Search             | Next / previous match.                   |
| **Escape**                  | Search             | Closes the suggestions, then the search. |
| **←** / **→**               | Card and form      | Previous / next record.                  |
| **Enter** or double-click   | Table              | Edit the selected cell.                  |
| **Escape**                  | Table cell         | Cancel editing.                          |

## Menus

**Right-click a CSV file** in the file explorer: _Open as cards_, _Open as table_, _Open as form_, _Configure fields_, _Create dashboard_, _Export clean CSV_.

**Right-click a folder**: _New database_, and _Create dashboard_ when the folder holds CSV files.

**The tab's ⋯ menu** of an open database: _Configure fields_, _Edit form layout_, _Create dashboard_, _Export clean CSV_. Of a dashboard: _Open as note_.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md"><b>Settings</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md"><b>Your data stays a CSV</b></a></td>
</tr></table>

<!-- /guide:footer -->
