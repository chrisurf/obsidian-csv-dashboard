<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · **[Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md)** · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) › **Your first database**

<!-- /guide:header -->

# Your first database

A database in CSV Dashboard is a CSV file: one row per record, one column per field. You can start from a file you already have or create a new one.

## Open a CSV you already have

Copy a CSV file into your vault — an export from a spreadsheet, a contact list, a product catalog — and click it in the file explorer. It opens in the CSV Dashboard view.

CSV Dashboard looks at the column names and values and guesses what each column is: emails become links, dates are shown as dates, amounts as currency, columns with a few repeating values become colored choices. See [Automatic detection](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md).

## Create a new database

1. Right-click a folder in the file explorer and select **New database** (or run the command _Create new database_).
2. Enter a name, for example _Customers_.
3. Pick a starting point:
   - **Blank** — an ID and a name; add your own fields.
   - **Contacts** — people with email, phone, company and photo.
   - **Companies** — organizations with industry, website and address.
   - **Products** — a catalog with SKU, price, stock and image.
   - **Support tickets** — requests with status, priority and dates.
4. Select **Create**. The new CSV opens as a table.

![The New database dialog with its templates](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/new-database.png)

## Add a record

Select the **+** button at the top right. A new, empty form opens. Fill it in — the record is saved as soon as all required fields are valid. See [Form view](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md).

## Switch views

At the top of every database is a switch with three views:

- **Card** — read one record at a time, as a clean profile.
- **Table** — see all records, sort them and edit cells.
- **Form** — enter and change one record.

Which view a database opens in first is a [setting](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md).

## Tidy up the fields

Select **Configure fields** (the sliders icon) to rename fields, change their type, decide where they are shown and add rules such as _required_. Nothing is written until you select **Save**. See [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md).

## Where everything is stored

In the CSV file itself. When CSV Dashboard saves the file, it adds one line at the top that holds the field types, the form layout and the relations, so the database travels with the file. [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md) explains the details.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/install.md"><b>Install CSV Dashboard</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md"><b>The sample CRM</b></a></td>
</tr></table>

<!-- /guide:footer -->
