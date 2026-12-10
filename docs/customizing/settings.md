<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · **[Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md)** · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) › **Settings**

<!-- /guide:header -->

# Settings

Open **Settings → CSV Dashboard**. Every change applies right away, and open databases and dashboards update. From Obsidian 1.13 on, the search box at the top of the settings finds these settings too — type _currency_ or _save_, for example.

![The CSV Dashboard settings: views, saving, formats and the list of databases](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/settings.png)

## Views

| Setting                           | Default | What it does                                                                                                                                                                  |
| --------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Open databases as**             | Cards   | The view a CSV file shows first: _Cards — read and browse_, _Table — overview and quick edits_ or _Form — enter and edit_. You can switch at any time at the top of the view. |
| **Open dashboards as dashboards** | On      | Notes with `csv-dashboard: true` in their properties open as a dashboard. Off: they open as normal notes, and you switch from the tab's menu.                                 |

**Open databases as** is also the view a dashboard tile opens when its table has no _Open as_ column, and the first choice in the [Create dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/create-a-dashboard.md) dialog.

## Saving

| Setting                                   | Default | What it does                                                                                                                                                                                                                                                              |
| ----------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Save automatically**                    | On      | Every valid change is written to the CSV right away. Off: the form shows **Save** and **Discard**, and checks the whole record before saving. See [Form view](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md#saving).                    |
| **Save when leaving a record**            | Off     | With **Save automatically** off: changes in the form are kept while you edit a record and saved when you leave it — valid changes only. See [Undo changes](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/undo.md#save-when-you-leave-a-record). |
| **Store the configuration in the CSV**    | On      | When CSV Dashboard saves a CSV, it writes field types, layout and relations into one line at the top of the file, so they travel with it.                                                                                                                                 |
| **Configure all CSV files automatically** | Off     | On start, write the detected configuration into every CSV that has none yet. Leave this off if other tools read your CSV files.                                                                                                                                           |

About **Store the configuration in the CSV**: when it's off, saving a record doesn't add the configuration line to a file that doesn't have one yet — its fields are detected afresh every time you open it. Files that already have the line keep it, and saving in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md) always stores it. See [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md).

About **Configure all CSV files automatically**: when you turn it on, CSV Dashboard does it right away, tells you how many files it changed and updates the list of databases. To do it only once, use the command _Store the detected schema in all CSV files_ instead.

## Formats

| Setting                            | Default             | What it does                                                                                                                                  |
| ---------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Language for numbers and dates** | Empty               | For example `en-US`, `en-GB`, `de-DE` or `fr-FR`. Decides thousands separators, decimal commas and month names. Empty: Obsidian's language.   |
| **Currency**                       | EUR                 | Used for currency fields that don't name their own. Choose from EUR, USD, GBP, CHF, JPY, CAD, AUD, SEK, NOK, DKK, PLN, CZK, INR, CNY and BRL. |
| **Date display**                   | _14 Mar 2022_ style | How dates are shown when a field has no format of its own. The list shows today's date in every style. The file keeps its own format.         |

These are defaults. Every field can override them in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md) — Mia's _Fee_ and _Price_ fields, for example, show euros whatever the default is.

## Databases

At the end of the settings is a list of every CSV file in your vault, with its folder and its status:

- **Configured** — the file holds its configuration line.
- **Detected** — the file has no configuration line yet; its fields are [detected](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md) every time it's opened.

Each row shows the database's icon, the number of records and fields — _Mia's Kitchen · 16 records · 15 fields_ for _Collaborations_ — a **sliders** button to [configure its fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md) and a button to open it.

With no CSV files in your vault yet, the list tells you how to start: right-click a folder → **New database**.

## Where the settings are stored

These settings are stored like those of any plugin, in `.obsidian/plugins/csv-dashboard/data.json`. The configuration of each database is not — it lives in the CSV itself. See [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md"><b>Customizing</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/commands.md"><b>Commands and shortcuts</b></a></td>
</tr></table>

<!-- /guide:footer -->
