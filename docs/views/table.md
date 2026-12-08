<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Table view**

<!-- /guide:header -->

# Table view

The table shows all records at once, like a spreadsheet. Use it to scan, sort and make quick changes.

![The customers in the table view](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/table.png)

## Read the table

- Every column header shows the field's icon and label.
- Values are formatted like on the card: links, dates, amounts, colored chips for choices, stars for ratings, ✓ for yes/no.
- [Relation](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md) columns show the linked record's name as a chip, not its ID. Click it to open that record.
- Large tables load in chunks while you scroll, so even thousands of rows stay quick.
- The number of records is shown at the bottom right.

![Support tickets with the linked customer shown as a chip](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/table-relations.png)

## Sort

Click a column header to sort by it. Click again to reverse the order, a third time to go back to the order of the file. Sorting only changes what you see; the file keeps its order.

## Edit a cell

- **Double-click** a cell, or select it and press **Enter**. On a touch screen, tap a cell to select it and tap it again to edit.
- Type the new value and press **Enter**, or click elsewhere. **Escape** cancels.
- Yes/no fields are checkboxes you tick directly.
- Long text, multiple choice, media and relation fields have more room in the form: editing one of them opens the record in the form.
- Invalid values aren't saved: the cell tells you what's wrong (see [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md)).

Fields that are [read-only](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#rules) can't be edited here.

## Row menu

Right-click a row for:

- **Open as card** — show the record in the card view.
- **Edit in form** — show the record in the form.
- **Duplicate** — add a copy of the record right below it. The copy gets a new ID; unique fields are left empty.
- **Delete** — remove the record, after you confirm.

To open a record without the menu, hover over its row number and select the open icon that appears there.

## Add a record

Select **New record** at the bottom left, or the **+** at the top right. The new record opens in the form.

## Choose the columns

Which fields appear as columns is part of each field's visibility. Turn off **Show in the table** in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#visibility) to hide a column.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/card.md"><b>Card view</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md"><b>Form view</b></a></td>
</tr></table>

<!-- /guide:footer -->
