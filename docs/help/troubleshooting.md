<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · **[Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)**

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md) › **Troubleshooting**

<!-- /guide:header -->

# Troubleshooting

## My CSV file doesn't show up

- Make sure CSV Dashboard is enabled under **Settings → Community plugins**. CSV files only appear in the file explorer while it's on.
- The file must end in `.csv`. Files ending in `.tsv` or `.txt` aren't opened, even if they hold CSV — rename them to `.csv`.

## A column has the wrong type

Open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md), select the field and choose the right type. Your values aren't changed. To let CSV Dashboard guess again after a big import, select **Detect types again**.

## Dates or numbers look wrong

- **Dates are swapped (3 Feb instead of 2 Mar)** — the file writes dates in another order than detected. Set **Format in the file** for the field to the right one, for example `DD/MM/YYYY`. See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md#dates-and-times).
- **1.250 shows as 1.25** — the file uses a comma as decimal separator. Set **Decimal separator in the file** to _Comma (1250,50)_.
- **The wrong currency or language** — set **Currency** and **Locale** for the field, or the defaults in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#formats).

## I can't save a record

A field shows a message in red. Fix that value — invalid values are never written. With _Save automatically_ on, a **new** record is saved only once all required fields are filled in correctly; until then **Save** and **Discard** stay at the bottom.

## An image shows "File not found"

The path in the cell points to a file that doesn't exist. Check the spelling, or select the folder button in the form to choose the file again. Paths are looked up relative to the CSV's folder first, then from the root of the vault. See [Images, audio and video](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md).

## A relation shows an ID instead of a name

- The linked record doesn't exist (any more) — for example it was deleted.
- The two CSV files are in different folders. Relations work between databases in the **same folder**.
- The linked database has no ID field, or another one than the values point to. Check the **ID field** in its [Database entry](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry).

## The card doesn't list linked records

Only databases in the same folder are searched, and only fields of type **Relation** count. Check that the field in the other database is a relation pointing to this file. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

## A dashboard opens as a normal note

- Check the frontmatter: `csv-dashboard: true`, at the very top of the note, between `---` lines.
- Check that **Open dashboards as dashboards** is on in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#views).
- Use the dashboard icon at the top of the note, or the command _Toggle dashboard and note view_.

## A widget shows an error

The message says what's missing:

- _Add “source: [[File.csv]]”_ — the widget has no source.
- _File not found_ — the link in `source` doesn't point to a CSV. Check the name, or write the path, such as `[[CRM/Orders.csv]]`.
- _Unknown field “…”_ — use the column name or the label of a field of that database. See [Field names](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#field-names).

## The first row in my spreadsheet looks strange

That's CSV Dashboard's configuration line. It's one cell starting with `#csv-dashboard`. Leave it there, or use **Export clean CSV** for a copy without it. See [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md).

## Still stuck?

[Open an issue](https://github.com/chrisurf/obsidian-csv-dashboard/issues) with your Obsidian version, your device, what you did and what you expected. A small example CSV with made-up data helps a lot.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md"><b>Help</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/faq.md"><b>FAQ</b></a></td>
</tr></table>

<!-- /guide:footer -->
