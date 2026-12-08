<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Configure fields**

<!-- /guide:header -->

# Configure fields

The field configurator is where you tell CSV Dashboard what each column is and how it behaves. Open it from:

- the **sliders icon** in the toolbar of a database,
- the tab's **⋯** menu → **Configure fields**,
- the file's right-click menu in the file explorer → **Configure fields**,
- the command _Configure fields_,
- **Settings → CSV Dashboard → Databases**, with the sliders button next to a file.

On the left is the list of fields, on the right the details of the selected one. **Nothing is written until you select Save** — close with **Cancel** and everything stays as it was.

## The database entry

The first entry, **Database**, holds what belongs to the whole database:

![The database settings: display name, record name, icon and the special fields](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-database.png)

- **Display name** — the name in the toolbar and on dashboards, for example _Customers_.
- **Record name** — what one record is called, for example _Customer_. It's used in buttons and messages such as _New customer_.
- **Icon** — any [Lucide](https://lucide.dev/icons/) icon name, such as `users`, `package` or `life-buoy`. The preview next to it shows the icon.
- **ID field** — the column with a unique key for every record. Relations from other databases store this key. If there is none, select **Add ID column**: CSV Dashboard adds an `id` column and numbers the existing records.
- **Title field** — names a record in the card header, in pickers and in search.
- **Subtitle field** — shown under the title on the card.
- **Image field** — the picture on the card.

## A field

Select a field in the list to see its details:

![The details of a currency field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-field.png)

### General

- **Column name** — the header in the CSV file. Renaming it renames the column in the file and keeps all values.
- **Label** — the name shown in the form, on the card and in the table header. Leave it empty to use the column name.
- **Type** — one of the [field types](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md). Values in the file are never changed when you change the type.
- **Help text** — a hint shown under the field in the form.
- **Placeholder** — a hint inside an empty input.
- **Default value** — filled into new records. For dates use `today`, for date & time `now`.

### Visibility

Three switches: **Show in the table**, **Show in the form**, **Show on the card**. Hide an internal note from the card but keep it in the form, or keep a long description out of the table. The list on the left marks fields that are hidden somewhere, for example _No form, card_.

### Rules

- **Required** — the field must not be empty.
- **Unique** — no two records may have the same value.
- **Read-only** — shown, but not editable in the form and table.
- **Minimum** and **Maximum** — for numbers the value, for text the number of characters.
- **Pattern** and **Pattern message** — a regular expression the value must match, and the message to show when it doesn't.

See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md).

### Formats

Depending on the type: decimals, the decimal separator in the file, the currency and locale, how a date is written in the file and how it is shown (with a live preview), and the two values stored for yes and no. See [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md).

### Choices

Choice and multiple-choice fields have a list of options:

![The options of a choice field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/configure-choices.png)

- Give each option a **color**, or none.
- **Drag** options to change their order — the order of the drop-down.
- **Add values found in the data** adds every value of the column that isn't an option yet.
- **Allow new values** lets you type a new value right in the form.

### Rating and relation

- **Number of stars** — the highest rating, 5 by default.
- For a **Relation**: the **Linked database** (a CSV in the same folder), the **Shown field** (what pickers and cards show for a linked record) and **Link to several records**. If the linked database has no ID field, CSV Dashboard warns you and offers to add one. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

## Add, reorder and remove fields

- **Add a field** — type a name at the bottom of the list, pick a type and select **+**. A new column is added to the file when you save.
- **Reorder** — drag fields by their handle. The order is the order of the table's columns.
- **Delete** — select the trash icon in the details of a field. Its column and its values are removed from the file when you save.
- **Changed your mind?** Deleted fields are listed under **Removed on save** in the Database entry until you save. Select **Keep** to bring one back.
- **Detect types again** — let CSV Dashboard guess the type of every column from its values again, as if the file were new. Review the result and save, or cancel. See [Automatic detection](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md).

## Where the configuration is saved

In the CSV file itself, as one hidden line at the top. See [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md"><b>Field types</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md"><b>Validation and formats</b></a></td>
</tr></table>

<!-- /guide:footer -->
