<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Field types**

<!-- /guide:header -->

# Field types

Every field has a type. The type decides how a value is shown, which input the form uses and what is checked. Changing a type never changes the values in the file — only how CSV Dashboard reads them.

There are 23 types. The examples come from Mia's Kitchen, the [sample vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md); a few are made up to show types the sample doesn't use.

## Text and numbers

| Type          | Holds                               | In the form            | On the card and in the table                     | Example                                          |
| ------------- | ----------------------------------- | ---------------------- | ------------------------------------------------ | ------------------------------------------------ |
| **Text**      | A short line of text                | Text box               | The text; Markdown in it is rendered (see below) | _Brand_: Bloom Oat Drinks                        |
| **Long text** | Paragraphs, may contain line breaks | Text area that grows   | Card: rendered as Markdown. Table: one line      | _What's included_ of a package                   |
| **Number**    | Whole numbers                       | Number input           | With thousands separators: _96,400_              | _Views_, _Likes_, _Delivery days_                |
| **Decimal**   | Numbers with decimals               | Number input           | In your language's format: _12.5_                | _Average watch time_ in seconds (made up)        |
| **Currency**  | Amounts                             | Number input           | _€650.00_, per language                          | _Fee_ of a collaboration, _Price_ of a package   |
| **Percent**   | Percentages                         | Number input with _%_  | _8.1 %_                                          | _Engagement rate_ (made up)                      |
| **Rating**    | 0 to 5 stars (or another maximum)   | Stars to tap           | Stars: ★★★★☆                                     | _Rating_ of a brand                              |
| **ID**        | The unique key of a record          | Read-only, with a lock | The key                                          | _id_: `1` for Bloom Oat Drinks, `101` for a deal |

- **Rating** — tap a star to set the rating; tap the same star again to clear it.
- **ID** — filled in for every new record, and never typed by hand. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#ids).

### Links and Markdown in text

Text and long text fields can hold Obsidian Markdown. The card and the table render it, so links are clickable:

- **Links to notes** — `[[Welcome]]`, `[[Recipes/Pesto|the pesto recipe]]` or `[[Brands#Contacts]]` — open the note, like in Obsidian. Hold **Ctrl** (**Cmd** on a Mac) for a new tab; hover for a page preview.
- **Web links** — `[the shop](https://example.com)` or a bare `https://example.com` — open in the browser.
- **Emphasis and tags** — `**bold**`, `_italic_`, `==highlight==`, `` `code` `` and `#tags` look like in a note.

A text without any of these stays plain text. In the table, a value stays on one line; a click on a link opens it instead of editing the cell. The form shows the Markdown as you wrote it, so you can change it.

Obsidian doesn't read CSV files for links: a note linked from a database doesn't list it under **Backlinks**, and it doesn't show up in the graph.

## Dates and times

| Type            | Holds          | In the form                      | Shown as                             | Example                                         |
| --------------- | -------------- | -------------------------------- | ------------------------------------ | ----------------------------------------------- |
| **Date**        | A day          | Date picker and a _Today_ button | _6 Mar 2026_, or a format you choose | _Shoot date_, _Post date_, _Partner since_      |
| **Date & time** | A day and time | Date-time picker and _Today_     | A format you choose                  | _Live class starts_: 2026-11-20 18:00 (made up) |
| **Time**        | A time of day  | Time picker and a _Now_ button   | _18:30_                              | _Best time to post_: 18:30 (made up)            |

Dates can be written in the file as _2026-03-06_, _06.03.2026_, _03/06/2026_ and more. See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md#dates-and-times).

### Dates without a year

A birthday or a yearly renewal often has no year you know or want to keep. A **Date** field also holds a day and month alone, written `--MM-DD` in the file — `--12-24` is 24 December. It's the ISO 8601 way to write such a date, and it works whatever format the field's other dates use.

- **In the form**, select the **repeat** button next to the date picker to store the date without its year; select it again to keep the year. The picker shows the day in the current year, and the note under it says _Every year — no year stored_.
- **Shown as** your date format without the year and weekday: _24 Dec_ for _D MMM YYYY_, _Dec 24_ for _MMM D, YYYY_, _24.12_ for _DD.MM.YYYY_.
- **Valid** when the day exists in some year: `--02-29` is fine, `--02-30` isn't.
- **Sorted** by month and day, before the dates with a year.
- **Filters:** `anniversary in` and `in` find it by day and month — _in this month_ finds `--12-24` every December. It's never before or after a date with a year. See [Filter records](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md#dates-periods-and-anniversaries).

A column with values like `--12-24` is detected as a date, also when some rows have full dates.

## Contact and links

| Type      | In the form                                | On the card and in the table                  | Example                                     |
| --------- | ------------------------------------------ | --------------------------------------------- | ------------------------------------------- |
| **Email** | Email keyboard, a button to write an email | A link that writes an email                   | _Email_: hannah@bloom.example.com           |
| **Phone** | Phone keyboard, a button to call           | A link that calls                             | _Phone_: +1 555 0110                        |
| **URL**   | URL keyboard, a button to open the page    | A link without `https://` that opens the page | _Website_ of a brand, _Post link_ of a reel |

On a phone, the form opens the matching keyboard — with _@_ for email, digits for phone numbers.

## Choices

| Type                | Holds                           | In the form                   | Shown as                              | Example                                               |
| ------------------- | ------------------------------- | ----------------------------- | ------------------------------------- | ----------------------------------------------------- |
| **Yes / no**        | Two values, like _yes_ and _no_ | A toggle                      | ✓ Yes / – No; a checkbox in the table | _Paid_ of a collaboration, _Active_ of a package      |
| **Choice**          | One value from a list           | A drop-down with colored dots | A colored chip                        | _Status_: Requested, Confirmed, In production, Posted |
| **Multiple choice** | Several values, like tags       | Chips with a picker           | Colored chips                         | _Platforms_: Instagram, TikTok                        |

- **Yes / no** works with whatever your file uses: _yes/no_, _true/false_, _ja/nein_, _1/0_, _x_ and empty — you set the two stored values.
- **Choice** offers the options you configured _and_ every value that is already in the column. Each option can have a color. On the card, choice fields appear as chips right under the title — a brand shows _Drinks_ and _Active partner_. With **Allow new values** on, type a new value and select **Create “…”**.
- **Multiple choice** stores the values in one cell, separated by a comma and a space: `Instagram, TikTok`. In the form, pick a value from the list, or type one and press **Enter** or **,**. **Backspace** in the empty input removes the last value; **×** on a chip removes that one.

Codes like _MIA10_ or _NONNA15_ in the _Discount code_ column are a good fit for **Choice**: a short list of values you use again and again.

How to set up the options: [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#choices).

## Media and files

| Type      | Shown as                                | Example                                              |
| --------- | --------------------------------------- | ---------------------------------------------------- |
| **Image** | The picture                             | _Logo_ of a brand, _Cover image_ of a package        |
| **Audio** | A player                                | _Voice-over draft_: `media/voice-over.m4a` (made up) |
| **Video** | A player                                | _Final reel_: `media/pasta-reel.mp4` (made up)       |
| **File**  | A link that opens the file in a new tab | _Contract_: `[[Contract Nonna Rosa.pdf]]` (made up)  |

A value can be a path in your vault, a `[[wikilink]]` or a web address. In the form, the folder button picks a file from your vault. See [Images, audio and video](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md).

## Relation

A **Relation** links a record to one or more records of another database — usually in the same folder, such as the brand and the package of a collaboration, but any CSV of the vault works. The file stores the linked record's ID; CSV Dashboard shows its name. In the form you pick the record from a searchable list. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

## Lookup

A **Lookup** shows a value of the linked record. It reads through a relation field of the same database:

- In _Home Library_, a lookup _Author country_ on _Books_ reads through the _Author_ relation and shows the author's _Country_.
- In _Mia's Kitchen_, a lookup _Brand email_ on _Collaborations_ reads through _Brand_ and shows the brand's _Email_ — so you can write to the brand without opening it.

A lookup is computed when it's shown. It's **not a column**: nothing is written into the records of the file, so the value is kept in one place and is never out of date. It's shown on the card, in the form (read-only) and in the table, where you can sort and [filter](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md#lookup-columns) by it. Dashboards can filter, group and add up lookups, too: `group: Author country`. See [Lookups](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#lookups). It looks like the field it comes from — an email as a link, an amount as currency, a date in your date format. A relation that links several records shows all their values.

To add one, open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md), type a name, choose the type **Lookup** and select **+**. Then choose the **Relation** it reads through and the **Field to show** of the linked database. Deleting a lookup changes nothing in the file. If the relation or the field is gone later, the lookup says so instead of showing a value.

## Read-only fields

Any field can be made **Read-only** in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#rules). It's shown, but can't be changed in the form or the table. ID fields are always read-only.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md"><b>Fields and relations</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md"><b>Configure fields</b></a></td>
</tr></table>

<!-- /guide:footer -->
