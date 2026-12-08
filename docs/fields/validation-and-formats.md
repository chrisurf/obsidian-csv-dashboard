<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Validation and formats**

<!-- /guide:header -->

# Validation and formats

CSV Dashboard checks every value while you type and shows it in a format that's easy to read — without changing how it's written in the file.

## What is checked

Each [field type](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md) has its own rules: a number must be a number, a date a real date, an email an email address. On top of that, you can add rules per field in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#rules):

| Rule                  | What it means                                                     |
| --------------------- | ----------------------------------------------------------------- |
| **Required**          | The field can't be empty.                                         |
| **Unique**            | No two records may have the same value — good for SKUs or emails. |
| **Read-only**         | Shown, but not editable.                                          |
| **Minimum / Maximum** | For numbers the smallest and largest value; for text the length.  |
| **Pattern**           | A regular expression the value must match.                        |
| **Pattern message**   | What to say when the pattern doesn't match.                       |

For example, a pattern `^[A-Z]{3}-\d{4}$` with the message _Use three letters, a dash and four digits, e.g. PLN-1001_ keeps SKUs consistent.

## How errors are shown

Messages appear under the field, in plain words:

![An invalid email address, with the message under the field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-validation.png)

- _Enter a valid email address, e.g. name@example.com._
- _Enter a valid phone number, e.g. +1 555 0100._
- _Enter a web address starting with https://._
- _Enter an amount, e.g. 1250.00._
- _“PLN-1001” is already used by another record._
- _Customer name is required._

An invalid value is never written to the file. In the table, the cell shows the message and stays open until you fix the value or press **Escape**.

## Numbers and currencies

- **Decimals** — how many decimals to show. Currency shows 2 by default.
- **Decimal separator in the file** — _Dot (1250.50)_ or _Comma (1250,50)_. This is how the number is _written_ in the CSV, so files from a German or French spreadsheet keep working.
- **Currency** — for example EUR, USD, GBP or CHF. Empty: the currency from the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#formats).
- **Locale** — the language used to show the number, for example `en-US` (_€48,500.00_) or `de-DE` (_48.500,00 €_). Empty: the setting _Language for numbers and dates_.

You always type numbers the usual way in the form; CSV Dashboard writes them in the file's format.

## Dates and times

Date and date & time fields have two formats:

- **Format in the file** — how the date is written in the CSV: `YYYY-MM-DD` (_2022-03-14_, the default), `DD.MM.YYYY`, `D.M.YYYY`, `MM/DD/YYYY`, `DD/MM/YYYY`, `YYYY/MM/DD`, or a custom format. Date & time adds formats such as `YYYY-MM-DD HH:mm`.
- **Display format** — how the date is shown: _14 Mar 2022_, _Mar 14, 2022_, _Monday, 14 March 2022_, _14.03.2022_ and more, or a custom one. Empty: the setting _Date display_.

A live preview shows today's date in both formats while you choose. In the form, the button next to a date input fills in today (or now, for times).

## Yes / no

**Stored values** — the two values written for yes and no: _yes/no_, _true/false_, _ja/nein_, _1/0_, _x_ and empty, or your own. The toggle in the form and the checkbox in the table write exactly these.

## Default values

A default is filled into every new record. Write it as it's stored in the file — `EUR`, `Open`, `yes`. For dates, `today` means the day the record is created; for date & time, `now`.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md"><b>Configure fields</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md"><b>Automatic detection</b></a></td>
</tr></table>

<!-- /guide:footer -->
