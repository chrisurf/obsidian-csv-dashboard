<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · **[Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)**

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md) › **Troubleshooting**

<!-- /guide:header -->

# Troubleshooting

## My CSV file doesn't show up

- Make sure CSV Dashboard is enabled under **Settings → Community plugins**. CSV files only appear in the file explorer while it's on.
- The file must end in `.csv`. Files ending in `.tsv` or `.txt` aren't opened, even if they hold CSV — rename them to `.csv`.

## Another plugin opens my CSV files

Only one plugin can own `.csv` files. If another one got there first, CSV Dashboard says so when it starts. Right-click the CSV in the file explorer and choose **Open as cards**, **Open as table** or **Open as form** — or turn the other plugin off.

## A column has the wrong type

Open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md), select the field and choose the right type. Your values aren't changed. To let CSV Dashboard guess again after a big import, select **Detect types again**.

## Dates or numbers look wrong

- **Dates are swapped (3 Feb instead of 2 Mar)** — the file writes dates in another order than detected. Set **Format in the file** for the field to the right one, for example `DD/MM/YYYY`. See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md#dates-and-times).
- **1.250 shows as 1.25** — the file uses a comma as decimal separator. Set **Decimal separator in the file** to _Comma (1250,50)_.
- **The wrong currency or language** — set **Currency** and **Locale** for the field, or the defaults in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#formats).

## I can't save a record

A field shows a message in red — for example an email address like _daniel@copperpan.example.com oops*. Fix that value — invalid values are never written. With \_Save automatically* on, a **new** record is saved only once all required fields are filled in correctly; until then **Save** and **Discard** stay at the bottom.

## An image shows "File not found"

The path in the cell points to a file that doesn't exist — like the logo of _Sunny Spice Market_ in the sample vault. Check the spelling, or select the folder button in the form to choose the file again. Paths are looked up relative to the CSV's folder first, then from the root of the vault. See [Images, audio and video](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md).

## A relation shows an ID instead of a name

- The linked record doesn't exist (any more) — for example the brand was deleted.
- The linked CSV was moved or renamed while CSV Dashboard was turned off. Pick it again as the **Linked database** in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#relation).
- The linked database has no ID field, or another one than the values point to. Check the **ID field** in its [Database entry](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry).

## The card doesn't list linked records

A brand's card lists its collaborations and messages because those databases have a **Brand** field of type **Relation** that points to _Brands.csv_. Databases in the same folder are searched, and databases in other folders whose relation was set up to point to this file. Only fields of type **Relation** count. Check that the field in the other database is a relation pointing to this file. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

## A dashboard opens as a normal note

- Check the frontmatter: `csv-dashboard: true`, at the very top of the note, between `---` lines.
- Check that **Open dashboards as dashboards** is on in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#views).
- Did you choose _Open as note_ in this tab before? The tab remembers it. Use the dashboard icon at the top of the note, or the command _Toggle dashboard and note view_.

## A widget shows an error

The message says what's wrong:

| Message                                       | What to do                                                                                                                                                                                                                                          |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _Add “source: [[File.csv]]”_                  | The widget has no `source`. Add one, such as `source: [[Collaborations.csv]]`.                                                                                                                                                                      |
| _File not found: …_                           | The link in `source` doesn't point to a CSV. Check the name, or write the path, such as `[[Mia's Kitchen/Messages.csv]]`.                                                                                                                           |
| _Unknown field “…”_                           | Use the column name or the label of a field of that database. See [Field names](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#field-names).                                                               |
| _Unknown value “…”_                           | `value` must be `count`, `sum(…)`, `avg(…)`, `min(…)`, `max(…)` or `unique(…)`. See [Values](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#values).                                                       |
| _sum(…) needs a field, e.g. sum(Amount)_      | Name the field in the brackets, such as `sum(Fee)`.                                                                                                                                                                                                 |
| _“…” has no numbers to sum_                   | The field holds text, not numbers. Pick a number or currency field, or use `count` or `unique(…)`.                                                                                                                                                  |
| _Cannot read the filter “…”_                  | A condition in `where` has no operator. Write it like `Status = Posted`. See [Filters](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#filters).                                                            |
| _A chart needs “group: Field”_                | Add the field to group by, such as `group: Status`.                                                                                                                                                                                                 |
| _Charts support count, sum, avg, min and max_ | A chart can't show `unique(…)`. Use a metric for that.                                                                                                                                                                                              |
| _Unknown segment “…” in …_                    | A `[!segment]` widget names a segment the database doesn't have (any more). Check the name in the table's segment bar. See [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#segment--one-segment). |
| _Add “segment: …” with the name of a segment_ | A `[!segment]` widget needs `segment: …`, such as `segment: Open deals`.                                                                                                                                                                            |
| _Unknown widget type “…”_                     | Use `metric`, `chart`, `list`, `board`, `flow`, `search`, `progress`, `filter`, `segment` or `segments` in the brackets.                                                                                                                            |

## A dashboard number looks too low or too high

- **Check the filter.** `Paid = yes and Post date >= 2026-01-01` counts only paid posts of this year. Open the database and search or sort to compare.
- **A relation filter needs the exact name.** `Brand = Nonna Rosa` matches nothing, because the brand is called _Nonna Rosa Pasta_ — write the full name, its ID (`Brand = 3`) or use `contains` (`Brand contains nonna`). The linked file must be in the folder the relation points to. See [Filters](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#filters).
- **`today` moves.** A widget with `today` shows different records from day to day — that's the point.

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
