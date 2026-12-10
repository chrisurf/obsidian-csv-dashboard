<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Configure fields**

<!-- /guide:header -->

# Configure fields

The field configurator is where you tell CSV Dashboard what each column is and how it behaves. Open it from:

- the **sliders icon** in the toolbar of a database,
- the tab's **⋯** menu → **Configure fields**,
- the file's right-click menu in the file explorer → **Configure fields**,
- the command _Configure fields_,
- **Settings → CSV Dashboard → Databases**, with the sliders button next to a file.

On the left is the list of fields, on the right the details of the selected one. On a phone you see the list first; select a field to open its details and **All fields** to go back.

**Nothing is written until you select Save.** While something is changed, the footer says _Unsaved changes_. **Cancel**, **Escape** or **×** ask _Discard changes?_ first, so you don't lose work by accident.

## The database entry

The first entry, **Database**, holds what belongs to the whole database. Here it is for _Collaborations_ in Mia's Kitchen:

![The Database entry of Collaborations: display name, record name, icon and the special fields](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-database.png)

- **Display name** — the name in the toolbar and on dashboards, for example _Collaborations_.
- **Record name** — what one record is called, for example _Collaboration_. It's used in buttons and messages such as _New collaboration_ or _Link collaboration_.
- **Icon** — any [Lucide](https://lucide.dev/icons/) icon name, such as `store`, `package`, `handshake` or `mail`. The preview next to it shows the icon. It appears in the toolbar, on relation chips and on the card's list of linked records.
- **ID field** — the column with a unique key for every record. Relations from other databases store this key. If there is none, select **Add ID column**: CSV Dashboard adds an `id` column as the first column and numbers the existing records 1, 2, 3 … when you save.
- **Title field** — names a record in the card header, in pickers and in search. _First value_ uses the first column.
- **Subtitle field** — shown under the title on the card and in pickers, for example the _Contact person_ of a brand.
- **Image field** — the picture on the card, for example the _Logo_ of a brand. Without an image field, the card shows the record's initials.

## A field

Select a field in the list to see its details. Here is the _Fee_ of a collaboration, a currency field:

![The details of the Fee field: type Currency, two decimals, the currency and the locale](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-field.png)

The header shows the type and the column, for example _Currency · column “Fee”_. After a rename it shows both names, and a new field says _added to the file on save_.

### General

- **Column name** — the header in the CSV file. Renaming it renames the column in the file and keeps all values. A column name can't be empty, can't start or end with a space and can't start with `#`.
- **Label** — the name shown in the form, on the card and in the table header. Leave it empty to use the column name.
- **Type** — one of the [field types](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md). Values in the file are never changed when you change the type.
- **Help text** — a hint shown under the field in the form, for example _The amount agreed with the brand, before tax_.
- **Placeholder** — a hint inside an empty input.
- **Default value** — filled into new records, written as it's stored in the file: `Requested` for a status, `no` for _Paid_. For dates use `today`, for date & time `now`. ID fields don't need one — new IDs are generated.

When you change the type, a note tells you how the values in the column fit: _All 16 existing values are valid as currency_, or _3 of 16 existing values are not valid as number_. Values that don't fit stay unchanged in the file and are shown as errors until you fix them.

### Visibility

Three switches: **Show in the table**, **Show in the form**, **Show on the card**. Keep the long _Notes_ of a collaboration out of the table, or hide an internal field from the card but keep it in the form.

### Rules

- **Required** — a record can't be saved without a value.
- **Unique** — no two records may have the same value, for example the _Email_ of a brand.
- **Read-only** — shown, but not editable in the form and table.

### Validation

For number, decimal, currency and percent fields, and for text, long text, email, URL and phone fields:

- **Minimum** and **Maximum** — for numbers the smallest and largest value, for text the number of characters.
- **Pattern** and **Pattern message** — a regular expression the value must match, and the message to show when it doesn't. A pattern with a mistake is marked right away. ID fields can have a pattern too.

See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md).

### Format

Depending on the type:

- **Number, decimal, currency, percent** — the number of **Decimals**, the **Decimal separator in the file**, the **Currency** and the **Locale**.
- **Date, date & time, time** — the **Format in the file**, the **Display format** with a live preview, and the **Locale** for month and weekday names.
- **Yes / no** — **Stored values**: the **Value for yes** and the **Value for no**.

See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md).

### Choices

Choice and multiple-choice fields have a list of options. Here is the _Status_ of a collaboration:

![The choices of the Status field: Requested, Confirmed, In production and Posted, each with a color](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-choices.png)

- **Add** a choice: type it under the list and press **Enter** or select **Add**.
- Give each choice a **color** — blue, green, orange, purple, red, yellow, cyan, pink, gray — or none. Select the colored dot to change it.
- **Drag** choices to change their order — the order of the drop-down.
- **×** deletes a choice. Renaming or deleting a choice doesn't change values already in the file.
- **Add values found in the data** adds every value of the column that isn't a choice yet.
- **Allow new values** lets you type a new value right in the form. Turn it off to accept only the listed choices.

### Rating

**Number of stars** — the highest rating, 5 by default.

### Relation

For a **Relation**: the **Linked database** (any CSV of the vault, those in the same folder first), **Link to several records**, and the **Shown field** (what pickers and cards show for a linked record — the title field if you don't choose one). If the linked database has no ID field, CSV Dashboard warns you and offers **Add ID column to …**. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

### Lookup

For a **Lookup**: the **Relation** it reads through and the **Field to show** of the linked database. A lookup has a **Name** instead of a column name, because it isn't a column: nothing is added to the file, and deleting it changes nothing there. Placeholder, default value and rules don't apply. See [Lookup](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md#lookup).

## The field list

Each field in the list shows its type icon, its label and small badges:

- **New** — added, written to the file on save.
- **Renamed** — the column gets a new name on save.
- **Required** — the field must not be empty.
- **Hidden**, or _No table_, _No form, card_ … — where the field is not shown.
- A **warning triangle** — something needs your attention, for example a relation without a linked database.

While a field needs attention, **Save** is turned off and the footer names the problem — select it to jump to the field. CSV Dashboard checks for:

- a column name that is empty, used twice or starts with `#`,
- a pattern that isn't a valid regular expression,
- a minimum that is larger than the maximum,
- a relation without a linked database,
- a choice that is empty or listed twice.

## Add, reorder and remove fields

- **Add a field** — type a name in **New field name** at the bottom of the list, pick a type and press **Enter** or select **+**. A new column is added to the file when you save.
- **Reorder** — drag fields by their handle. The order is the order of the table's columns.
- **Delete** — select the trash icon in the details of a field. CSV Dashboard tells you how many values the column holds before you confirm. The column and its values are removed from the file when you save.
- **Changed your mind?** Deleted fields are listed under **Removed on save** in the Database entry until you save. Select **Keep** to bring one back.
- **Detect types again** — let CSV Dashboard guess the type and format of every column from its values again, as if the file were new. Column names, labels, help texts and visibility stay. Review the result and save, or cancel. See [Automatic detection](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md).

When you select **Save**, CSV Dashboard renames, adds and removes columns, writes the configuration and says _Fields saved_. Open views and dashboards update right away.

## Where the configuration is saved

In the CSV file itself, as one hidden line at the top. See [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md"><b>Field types</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md"><b>Validation and formats</b></a></td>
</tr></table>

<!-- /guide:footer -->
