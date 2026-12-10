<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · **[Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md)** · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) › **Your data stays a CSV**

<!-- /guide:header -->

# Your data stays a CSV

CSV Dashboard doesn't lock your data in. Every database is a plain CSV file that any spreadsheet, script or tool can read — and everything CSV Dashboard knows about it travels inside the same file.

## One line at the top

When CSV Dashboard saves a CSV, it writes one extra line at the very top:

```
#csv-dashboard:v1:eyJ2ZXJzaW9uIjoxLCJmaWVsZHMiOlt7…
id,Brand,Logo,Contact person,Email,Phone,Category,Status
1,Bloom Oat Drinks,media/bloom.svg,Hannah Brooks,hannah@bloom.example.com,+1 555 0110,Drinks,Active partner
```

This line holds the whole configuration: field types and labels, formats, validation rules, visibility, the form layout, relations, a [pinned filter](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md#keep-a-filter), the database's name and icon. Copy or sync _Brands.csv_, and the database comes with it — nothing to set up again.

We chose this format to be as harmless as plain text allows:

- **It's one line.** Your header and records are untouched below it.
- **It has no commas, semicolons or quotes** — the configuration is encoded (base64), so spreadsheet apps show it as a single cell in the first row instead of breaking the columns.
- **It starts with `#`.** Many tools skip such lines as comments — for example pandas with `comment="#"`.
- **CSV Dashboard hides it** in every view and keeps it intact on every save.

To be honest about it: tools that don't skip comment lines will see it as an extra first row. If that's a problem for a file, use the clean export below, or turn the line off.

## What CSV Dashboard keeps as it is

When CSV Dashboard saves a file, it keeps:

- the **delimiter** — comma, semicolon, tab or `|`,
- the **line endings** — Windows or Unix,
- a **byte order mark** (BOM) at the start, if there is one,
- the **order** of records and columns,
- **values** as they are written — changing a field's type never rewrites them.

Quoting follows the CSV standard (RFC 4180): values with commas, quotes or line breaks are quoted, so a brand's notes over several lines stay in one cell.

Only [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md) changes columns — when you rename, add or remove a field and select **Save**.

## Export a clean CSV

Need the file without the configuration line, for example to send your list of brands to your accountant?

- Right-click the CSV → **Export clean CSV**,
- or the tab's **⋯** menu → **Export clean CSV**,
- or the command _Export clean CSV (without the schema line)_.

CSV Dashboard writes a copy next to the file, named like `Brands (clean).csv` — or `Brands (clean 2).csv` if that exists already — and tells you where. The original stays as it is.

## Files without the line

A CSV without the line works just as well: CSV Dashboard [detects](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md) the fields every time it opens the file. The line is only added when you save something.

- To never add it to files that don't have one yet, turn off **Store the configuration in the CSV** in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#saving). Saving in Configure fields still stores it, since that's where your configuration is kept.
- To add it to every CSV at once, run the command _Store the detected schema in all CSV files_, or turn on **Configure all CSV files automatically**.

The [Databases list](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#databases) in the settings shows which files have the line (_Configured_) and which don't (_Detected_).

## Editing the CSV elsewhere

You can keep editing the file in a spreadsheet or a text editor. Keep the first line as it is and CSV Dashboard picks up your changes. The configuration follows the file: columns you add elsewhere are detected, and fields whose column is gone are dropped. A column renamed elsewhere counts as a new one and loses its settings — rename columns in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#general) instead.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/commands.md"><b>Commands and shortcuts</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md"><b>Help</b></a></td>
</tr></table>

<!-- /guide:footer -->
