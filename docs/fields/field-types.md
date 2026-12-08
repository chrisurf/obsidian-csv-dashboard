<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Field types**

<!-- /guide:header -->

# Field types

Every field has a type. The type decides how a value is shown, which input the form uses and what is checked. Changing a type never changes the values in the file — only how CSV Dashboard reads them.

## Text and numbers

| Type          | Holds                               | In the form                    | On the card and in the table |
| ------------- | ----------------------------------- | ------------------------------ | ---------------------------- |
| **Text**      | A short line of text                | Text box                       | The text                     |
| **Long text** | Paragraphs, may contain line breaks | Text area that grows           | Rendered as Markdown         |
| **Number**    | Whole numbers                       | Number input                   | With thousands separators    |
| **Decimal**   | Numbers with decimals               | Number input                   | In your language's format    |
| **Currency**  | Amounts                             | Number input with the currency | _€48,500.00_, per language   |
| **Percent**   | Percentages                         | Number input with _%_          | _12.5 %_                     |
| **Rating**    | 0 to 5 stars (or another maximum)   | Stars to tap                   | Stars                        |
| **ID**        | The unique key of a record          | Read-only                      | The key                      |

## Dates and times

| Type            | Holds          | In the form      | Shown as                              |
| --------------- | -------------- | ---------------- | ------------------------------------- |
| **Date**        | A day          | Date picker      | _14 Mar 2022_, or a format you choose |
| **Date & time** | A day and time | Date-time picker | A format you choose                   |
| **Time**        | A time of day  | Time picker      | _09:30_                               |

Dates can be written in the file as _2022-03-14_, _14.03.2022_, _03/14/2022_ and more. See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md#dates-and-times).

## Contact and links

| Type      | In the form                                | On the card and in the table |
| --------- | ------------------------------------------ | ---------------------------- |
| **Email** | Email keyboard, a button to write an email | A link that writes an email  |
| **Phone** | Phone keyboard, a button to call           | A link that calls            |
| **URL**   | URL keyboard, a button to open the page    | A link that opens the page   |

## Choices

| Type                | Holds                           | In the form                   | Shown as       |
| ------------------- | ------------------------------- | ----------------------------- | -------------- |
| **Yes / no**        | Two values, like _yes_ and _no_ | A toggle                      | ✓ Yes / – No   |
| **Choice**          | One value from a list           | A drop-down with colored dots | A colored chip |
| **Multiple choice** | Several values, like tags       | Chips with a picker           | Colored chips  |

- **Yes / no** works with whatever your file uses: _yes/no_, _true/false_, _ja/nein_, _1/0_, _x_ and empty — you set the two stored values.
- **Choice** offers the options you configured _and_ every value that is already in the column. Each option can have a color. Turn on **Allow new values** to type a new one right in the form.
- **Multiple choice** stores the values in one cell, separated by a comma and a space: `Design, Print, Web`.

How to set up the options: [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#choices).

## Media and files

| Type      | Shown as                               |
| --------- | -------------------------------------- |
| **Image** | The picture                            |
| **Audio** | A player                               |
| **Video** | A player                               |
| **File**  | A link that opens the file in Obsidian |

A value can be a path in your vault, a `[[wikilink]]` or a web address. See [Images, audio and video](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md).

## Relation

A **Relation** links a record to one or more records of another database in the same folder — the customer of an order, the products of a quote. The file stores the linked record's ID; CSV Dashboard shows its name. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md"><b>Fields and relations</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md"><b>Configure fields</b></a></td>
</tr></table>

<!-- /guide:footer -->
