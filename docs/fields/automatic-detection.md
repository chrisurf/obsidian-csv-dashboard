<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Automatic detection**

<!-- /guide:header -->

# Automatic detection

When you open a CSV that CSV Dashboard hasn't seen before, it looks at the column names and the values and picks a type for every column. Most files look right straight away.

## What is detected

| Detected as         | When                                                                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ID**              | A column named like `id`, `key`, `uuid` or `nr` whose values are all different.                                                                    |
| **Email**           | A column named _Email_ or _Mail_, or values that are all email addresses.                                                                          |
| **Phone**           | A name like _Phone_, _Mobile_, _Tel_ or _Telefon_, or values that look like phone numbers.                                                         |
| **URL**             | A name like _Website_ or _Link_, or values that start with `https://`.                                                                             |
| **Image**           | A name like _Photo_, _Image_, _Logo_ or _Avatar_, or values ending in `.png`, `.jpg`, `.svg` …                                                     |
| **Audio / Video**   | Values ending in `.mp3`, `.m4a`, `.mp4`, `.webm` …                                                                                                 |
| **Date**            | Values like _2024-03-14_, _14.03.2024_ or _03/14/2024_. The format in the file is remembered.                                                      |
| **Date & time**     | Values like _2024-03-14 09:30_.                                                                                                                    |
| **Time**            | Values like _09:30_.                                                                                                                               |
| **Number**          | Whole numbers.                                                                                                                                     |
| **Decimal**         | Numbers with a dot or a comma as decimal separator — both work.                                                                                    |
| **Currency**        | Values with a currency sign (_€_, _$_, _£_, _CHF_ …), or a name like _Price_, _Amount_, _Revenue_, _Total_ or _Betrag_.                            |
| **Percent**         | Values like _12.5 %_.                                                                                                                              |
| **Yes / no**        | Two values that form a pair: _yes/no_, _true/false_, _ja/nein_, _1/0_ or _x_ and empty.                                                            |
| **Rating**          | A name like _Rating_ or _Stars_ with values from 0 to 5.                                                                                           |
| **Choice**          | A few values that repeat, such as _Open_, _In progress_, _Closed_.                                                                                 |
| **Multiple choice** | Comma-separated values that repeat, or a name like _Tags_, _Labels_ or _Skills_.                                                                   |
| **Relation**        | A column named after another CSV in the same folder — _Customer_ or _customer_id_ next to _Customers.csv_ — whose values are all IDs of that file. |
| **Text**            | Everything else.                                                                                                                                   |

CSV Dashboard also picks a **title** (a column like _Name_, _Title_, _Subject_ or _Product_), a **subtitle** (_Company_, _Email_, _Status_ …) and an **image** field for the card.

## When the detection is saved

The detected configuration is used right away, but it isn't written into the file until you save something — a record or the field configuration. Until then, the CSV stays exactly as it was.

Two ways to write it sooner:

- The command _Store the detected schema in all CSV files_ writes it into every CSV that has no configuration yet.
- The setting **Configure all CSV files automatically** does the same on every start. It's off by default, because other tools may read your CSV files. See [Settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#saving).

## Detect again

Changed a lot of values, or imported new data? Open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md) and select **Detect types again**. CSV Dashboard guesses every column afresh. Review the result and select **Save** — or **Cancel** to keep what you had.

## When a guess is wrong

Open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md), select the field and pick another type. Your values stay exactly as they are.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md"><b>Validation and formats</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md"><b>Images, audio and video</b></a></td>
</tr></table>

<!-- /guide:footer -->
