<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Table view**

<!-- /guide:header -->

# Table view

The table shows all records at once, like a spreadsheet. Use it to scan, sort and make quick changes — all of Mia's brands on one screen, or every collaboration with its status and dates.

![All ten brands in the table view, with logos, emails, phone numbers and category chips](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/table.png)

## Read the table

- Every column header shows the field's type icon and its label.
- The first column, **#**, shows each record's position in the file.
- Values are formatted like on the card: links, dates, amounts, colored chips for choices, stars for ratings, a check for yes/no, small pictures for images. Long text is cut to a short preview.
- [Relation](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md) columns show the linked record's name as a chip, not its ID. Click it to open that record: in the collaborations, _Nonna Rosa Pasta_ in the _Brand_ column opens that brand's card.
- Large tables load in chunks of 150 rows while you scroll, so even thousands of rows stay quick.
- The number of records is shown at the bottom right, such as _16 records_.

![Collaborations in the table: the Brand and Package columns show linked names as chips, next to status and dates](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/table-relations.png)

Links in text fields — `[[Welcome]]` or `[a shop](https://example.com)` — are clickable in the table too: a click opens the link instead of editing the cell. See [Links and Markdown in text](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md#links-and-markdown-in-text).

## Sort

Click a column header to sort by it; an arrow shows the direction. Click again to reverse the order, a third time to go back to the order of the file. Dates sort as dates, amounts and ratings as numbers, text from A to Z, and choices in the order of their options (_High, Medium, Low_). Empty values always come last. Sorting only changes what you see; the file keeps its order.

To see Mia's next posts first, sort the collaborations by _Post date_.

### Sort by several fields

Lessons by chapter, then by number; tasks by priority, then by due date:

- **Shift-click** another column header to sort by it too, as the next step. Shift-click it again for the other direction, a third time to drop it.
- The headers show the direction and the step: _Chapter ↑1_, _Nr ↑2_.
- The **sort button** (↑↓) above the table sets up to three fields with their direction — the way to do it on a phone. Its number says how many fields sort the table.
- A plain click on a header sorts by that column alone again.
- [Linked records](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md) sort by the linked record's name, [lookups](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md#lookup) by their value.

A [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md) keeps the whole sort.

## Show the table as a board

The **board button** above the table shows the records as cards in columns, one column per value of a field — lessons per _Status_, tasks per stage, recipes per category. Pick the field from its menu; **Rows** goes back to the table.

- Every value of the field is a column; records without one are in _None_ at the end. Choices come in the order of their options.
- The cards show the title and the first few columns of the table, in the table's sort order. Click a card to open it.
- **Drag a card to another column** to change its value, like editing the cell. **Undo** takes it back.
- The filter, the search and the sort of the table apply to the board too.
- Fold a column with a click on its heading. On a narrow pane the board scrolls sideways.
- A [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md) keeps the board, so _Progress board_ always opens as one.

![The lessons of the Cooking Class as a board by Status: Done, In progress and Next side by side, each card with its chapter and minutes](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/table-board.png)

## Edit a cell

- **Click** a cell to select it, then **double-click** it to edit. On a touch screen, tap a cell to select it and tap it again to edit.
- Type the new value and press **Enter**, or click elsewhere. **Escape** cancels.
- Choices open a list to pick from, ratings show stars, dates a date picker.
- Yes/no fields are checkboxes you tick directly, such as _Paid_.
- A relation cell opens the [record picker](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#the-picker): type a name and select the record to link.
- Long text, multiple choice and media fields have more room in the form: editing one of them opens the record in the form.
- Invalid values aren't saved: the cell stays open and tells you what's wrong, until you fix it or press **Escape** (see [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md)).

ID fields and fields that are [read-only](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#rules) can't be edited here.

## Row menu

Right-click a row for:

- **Open as card** — show the record in the card view.
- **Edit in form** — show the record in the form.
- **Duplicate** — add a copy of the record right below it. The copy gets a new ID; unique fields are left empty. Handy when a brand books the same package again.
- **Delete** — remove the record. **Undo** in the notice or in the toolbar brings it back. See [Undo changes](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/undo.md).

The menu names the record, for example _Duplicate brand_, when the database has a [record name](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry).

To open a record without the menu, hover over its row number and select the open icon that appears there. The record opens as a card.

## Add a record

Select **New record** at the bottom left (it says _New brand_ when the record name is _Brand_), or the **+** at the top right. The new record opens in the form.

## Choose the columns

Which fields appear as columns is part of each field's visibility. Turn off **Show in the table** in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#visibility) to hide a column — the long _Notes_ of every brand, for example. The columns follow the order of the field list there.

For a quick choice, the **columns** button above the table ticks and orders the columns for now. To keep several sets of columns — _Open deals_ and _Payments_ for the collaborations, each with its own filter and sort — save them as [table views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md).

## Filter the table

Every column header has a funnel to filter by that column: tick the statuses you want to see, keep the fees above 500, or the posts going live this week. Active filters appear as chips above the table, with a count such as _4 of 16 records_. See [Filter records](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md).

## Search in the table

Search highlights the matching rows and can hide all others. See [Search and navigation](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/search-and-navigation.md#in-the-table).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/card.md"><b>Card view</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md"><b>Table views</b></a></td>
</tr></table>

<!-- /guide:footer -->
