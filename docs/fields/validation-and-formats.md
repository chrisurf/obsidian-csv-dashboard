<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Validation and formats**

<!-- /guide:header -->

# Validation and formats

CSV Dashboard checks every value while you type and shows it in a format that's easy to read — without changing how it's written in the file.

## What is checked

Each [field type](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md) has its own rules: a number must be a number, a date a real date, an email an email address. On top of that, you can add rules per field in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#rules):

| Rule                  | What it means                                                                  |
| --------------------- | ------------------------------------------------------------------------------ |
| **Required**          | The field can't be empty — every message needs a _Brand_.                      |
| **Unique**            | No two records may have the same value — good for the _Email_ of a brand.      |
| **Read-only**         | Shown, but not editable.                                                       |
| **Minimum / Maximum** | For numbers the smallest and largest value; for text the number of characters. |
| **Pattern**           | A regular expression the value must match.                                     |
| **Pattern message**   | What to say when the pattern doesn't match.                                    |

For example, Mia's discount codes are capital letters followed by two digits: _MIA10_, _NONNA15_, _GREEN10_. A pattern `^[A-Z]+\d{2}$` with the message _Use capital letters and two digits, e.g. MIA10_ keeps new codes in the same style. Or give the _Fee_ a **Minimum** of `0`, so a typo can't turn it negative.

ID fields are always unique, even without the switch.

## How errors are shown

Messages appear under the field, in plain words. Here the email of _Copper Pan Cookware_ has a typo:

![The Brands form of Copper Pan Cookware: the email "daniel@copperpan.example.com oops" with the message under the field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-validation.png)

| Message                                                         | When                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------- |
| _Brand is required._                                            | A required field is empty.                                    |
| _Enter a valid email address, e.g. name@example.com._           | An email field.                                               |
| _Enter a valid phone number, e.g. +1 555 0100._                 | A phone field: digits, spaces, `+ ( ) - / .`, 5 to 20 digits. |
| _Enter a web address starting with https://._                   | A URL field. `www.` at the start works too.                   |
| _Enter a whole number._                                         | A number or rating field.                                     |
| _Enter a number._                                               | A decimal or percent field.                                   |
| _Enter an amount, e.g. 1250.00._                                | A currency field.                                             |
| _Enter a valid date._ / _Enter a valid time._                   | A date, date & time or time field.                            |
| _Choose yes or no._                                             | A yes / no field with a value that is neither.                |
| _“SUMMER5” is not one of the choices._                          | A choice field with **Allow new values** off.                 |
| _Must be at least 0._ / _Must be at most 5._                    | A number outside **Minimum** or **Maximum**.                  |
| _Use at least 3 characters._ / _Use at most 80 characters._     | A text that is too short or too long.                         |
| _“hannah@bloom.example.com” is already used by another record._ | A unique field or an ID.                                      |
| _Doesn't match the expected format._                            | A pattern without a pattern message.                          |

An invalid value is never written to the file. In the table, the cell shows the message and stays open until you fix the value or press **Escape**. In the form, a new record stays a draft until every field is valid — see [The form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md).

Values that were already in the file are never changed. If a cell doesn't fit its field — say, a date written in a way the field can't read — it stays as it is and is shown as an error until you fix it. A date input shows such a value as _Stored as “…”_.

When you **duplicate** a record, unique fields are left empty in the copy, so you don't end up with the same value twice.

## Numbers and currencies

- **Decimals** — how many decimals to show. Currency shows 2 by default; the others choose automatically.
- **Decimal separator in the file** — _Dot (1250.50)_ or _Comma (1250,50)_. This is how the number is _written_ in the CSV, so files from a German or French spreadsheet keep working.
- **Currency** — an ISO code such as EUR, USD, GBP or CHF. Empty: the currency from the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#formats).
- **Locale** — the language used to show the number, for example `en-US` (_€650.00_) or `de-DE` (_650,00 €_). Empty: the setting _Language for numbers and dates_.

The _Fee_ of a collaboration is written `650.00` in the file and shown as _€650.00_. You always type numbers the usual way in the form; CSV Dashboard writes them in the file's format.

## Dates and times

Date and date & time fields have two formats:

- **Format in the file** — how the date is written in the CSV: `YYYY-MM-DD` (_2026-03-06_, the default), `DD.MM.YYYY`, `D.M.YYYY`, `MM/DD/YYYY`, `DD/MM/YYYY`, `YYYY/MM/DD`, or a custom format. Date & time adds formats such as `YYYY-MM-DD HH:mm` and `DD.MM.YYYY HH:mm`.
- **Display format** — how the date is shown in the table and on the card: _6 Mar 2026_, _Mar 6, 2026_, _Friday, 6 March 2026_, _06.03.2026_ and more, or a custom one. Empty: the setting _Date display_.
- **Locale** — the language for month and weekday names. Empty: the setting _Language for numbers and dates_.

A custom format uses these tokens: `YYYY` (year), `MM` (month, two digits), `MMM` (_Mar_), `MMMM` (_March_), `DD` (day, two digits), `D` (day), `dddd` (_Friday_), `HH` (hour), `mm` (minutes).

A live preview shows today's date in both formats while you choose. In the form, the button next to a date input fills in today (or now, for times).

## Yes / no

**Stored values** — the **Value for yes** and the **Value for no** written in the file: _yes/no_, _true/false_, _ja/nein_, _1/0_, _x_ and empty, or your own. The toggle in the form and the checkbox in the table write exactly these. The _Paid_ column of Mia's collaborations uses _yes_ and _no_.

## Default values

A default is filled into every new record. Write it as it's stored in the file — `Requested`, `no`, `EUR`. For dates, `today` means the day the record is created; for date & time, `now`.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md"><b>Configure fields</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md"><b>Automatic detection</b></a></td>
</tr></table>

<!-- /guide:footer -->
