<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · **[Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md)** · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) › **Set up a database**

<!-- /guide:header -->

# Set up a database

This page takes one database from a plain CSV file to something you enjoy using: the right field types, a readable name for each record, rules that catch typos, and a tidy form. It takes about ten minutes. The example is Mia's `Collaborations.csv`.

## Step 1: Bring in the data

Pick one:

- **You have a spreadsheet.** Export it as CSV (in Excel or Numbers: _File → Export → CSV_), copy the file into a folder of your vault and click it. It opens as a database.
- **You start from scratch.** Right-click a folder in the file explorer and select **New database**. Enter a name and pick a template, such as **Orders** — it comes with the usual fields already typed. See [Your first database](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md#create-a-new-database).

CSV Dashboard looks at every column and guesses its type: dates, amounts, emails, choices, yes/no, even links to other files in the same folder. Most of the time the guess is right. The next steps check it.

## Step 2: Name the database and its records

Select **Configure fields** — the sliders icon in the toolbar. The first entry in the list, **Database**, belongs to the whole file:

![The Database entry of Collaborations: display name, record name, icon and the special fields](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-database.png)

Fill in, from top to bottom:

1. **Display name** — _Collaborations_. Shown in the toolbar and on dashboards.
2. **Record name** — _Collaboration_. Buttons then say _New collaboration_ and _Link collaboration_.
3. **Icon** — a [Lucide](https://lucide.dev/icons/) name such as `handshake`. It marks the database everywhere, also on links from other databases.
4. **ID field** — a column with a unique key per record, such as `id`. **Needed for relations.** No such column? Select **Add ID column**, and CSV Dashboard numbers the records for you.
5. **Title field** — what names a record: _Title_. It's what you see in the card header, in search results and in pickers.
6. **Subtitle field** and **Image field** — optional: a second line under the title, such as the _Status_, and a picture for the card.

## Step 3: Check the field types

Select each field in the list and look at **Type**. A few that are worth getting right:

- **Choice** for a column with a handful of values, like _Status_. Give each choice a color — the table, the card and the dashboard charts use it.

  ![The choices of the Status field: Requested, Confirmed, In production and Posted, each with a color](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-choices.png)

- **Currency**, **Number** or **Percent** for amounts, so they add up on dashboards. Set the **Currency** and the **Decimals** under _Format_.
- **Date** for dates, so you can sort, filter by _this month_ and see what's next.
- **Yes / no** for checkboxes, such as _Paid_.
- **Relation** for a column that holds IDs of another database. [Link two databases](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/link-two-databases.md) covers it.

![The details of the Fee field: type Currency, two decimals, the currency and the locale](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-field.png)

Changing a type never changes the values in the file. If some values don't fit — a date that is really text — a note tells you how many, and the form marks them until you fix them. [Field types](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md) lists all of them.

## Step 4: Add rules

Still in each field, under **Rules** and **Validation**:

- **Required** — the _Title_ and the _Brand_ of a collaboration must be filled in.
- **Unique** — no two brands with the same _Email_.
- **Minimum** and **Maximum** — a _Fee_ can't be negative.

The form then explains a mistake right under the field, in plain words, and doesn't save until it's fixed. See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md).

## Step 5: Decide what shows where

Under **Visibility**, every field has three switches: **table**, **form** and **card**. Keep long notes out of the table; keep internal fields off the card. Then select **Save**. Nothing is written to the file before that.

## Step 6: Arrange the form

Open the database in the **Form** view and select **Edit form layout**. Drag fields into sections such as _Deal_, _Dates_ and _Results_, set their width — two dates side by side, a note across the whole width — and select **Done**.

![The form layout editor with sections, fields in a grid and their widths](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/layout-editor.png)

See [Form layout](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md).

## Check: is it ready?

- [ ] Every record has a readable name (**Title field**).
- [ ] There's an **ID field**, if other databases are going to link here.
- [ ] Amounts are **Currency** or **Number**, dates are **Date**, statuses are **Choice** with colors.
- [ ] Required fields are marked **Required**.
- [ ] The form has the fields in the order you fill them in.

Next: [Link two databases](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/link-two-databases.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/how-it-fits-together.md"><b>How it fits together</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/link-two-databases.md"><b>Link two databases</b></a></td>
</tr></table>

<!-- /guide:footer -->
