<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Search and navigation**

<!-- /guide:header -->

# Search and navigation

Every database has a search across all its fields and, in the card and form views, a navigator to step through the records.

## Search

Select the magnifying glass in the toolbar, press **Ctrl+F** (**Cmd+F** on a Mac) while the database is active, or run the command _Search records_.

![Searching the brands for "green": one match, Little Green Grocer, highlighted in the table](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/search.png)

- **Type anything** — a name, part of an email, a city, a status. Every field is searched, in the way it's shown (so _12 Mar 2025_ finds a date stored as _2025-03-12_).
- **Upper and lower case don't matter, nor do accents** — _cafe_ finds _Café_.
- **Linked records are found by their name.** In _Collaborations_, _bloom_ finds every deal of _Bloom Oat Drinks_, although the file only stores the brand's ID. The suggestion then shows _Brand: Bloom Oat Drinks_.
- **Several words** must all match, each in any field: _drinks active_ finds Bloom Oat Drinks and Fizz & Leaf Tea, the two drinks brands that are active partners.
- **Suggestions** appear as you type: up to eight records, best matches first, each with the field and value that matched when it isn't the title (such as _Category: Grocery_). Use **↑** and **↓** to pick one and **Enter** to go there, or click it. With more than eight matches, the list says how many more there are.
- **The match count** shows how many records match, such as _3 matches_, or _No matches_. Once you go to a match it shows where you are, such as _2 of 3_. The arrow buttons next to it — or **Enter** and **Shift+Enter** — step through all matches, best matches first, and start again at the top after the last one.
- **Escape** closes the suggestions; press it again to close the search. The **×** button closes it too.

### In the table

The table scrolls to the match and highlights every matching row. Tick **Show only matching records** to hide the rest; the count at the bottom then says, for example, _1 of 10 records_. Closing the search shows all records again.

### In the card and form views

Going to a match shows that record.

## The record navigator

At the bottom of the card and form views:

| Control            | What it does                                                            |
| ------------------ | ----------------------------------------------------------------------- |
| « and »            | First and last record                                                   |
| ‹ and ›            | Previous and next record                                                |
| _3 of 10_          | Where you are. Select it to type a record number, then press **Enter**. |
| The bar underneath | How far through the records you are                                     |

While you work on a new record, the number reads _New · 10 saved_.

While a [filter](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md) is active, the navigator, the arrow keys and the search only go through the records that match; a small funnel next to the number reminds you.

The **←** and **→** keys step through records too, as long as you aren't typing in a field. They don't work in the table, where you scroll instead.

Each tab remembers its view and its record, so Obsidian reopens it where you left off.

## The toolbar

At the top of every database, from left to right:

- the database's **icon and name**, and the **number of records**,
- the **view switch**: Card, Table, Form,
- **Search** (Ctrl/Cmd+F),
- **Filter** — pick a field to filter by; a number on it shows how many filters are active (see [Filter records](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md)),
- **Edit form layout** (only in the form view),
- **Configure fields**,
- **+** to add a new record.

The tab's **⋯** menu has more: _Configure fields_, _Edit form layout_, _Create dashboard_ and _Export clean CSV_.

## Keyboard shortcuts

| Keys                        | What they do                                      |
| --------------------------- | ------------------------------------------------- |
| **Ctrl+F** / **Cmd+F**      | Open the search                                   |
| **↑** / **↓**, **Enter**    | Pick a suggestion and go there                    |
| **Enter** / **Shift+Enter** | Next / previous match                             |
| **Escape**                  | Close the suggestions, then the search            |
| **←** / **→**               | Previous / next record (card and form)            |
| **Enter**                   | Finish a field in the form or a cell in the table |
| **Escape**                  | Cancel editing a cell in the table                |

The commands _Show as card_, _Show as table_, _Show as form_, _Add a new record_, _Search records_, _Configure fields_ and _Edit form layout_ have no shortcut by default. Give them one under **Settings → Hotkeys**. See [Commands and shortcuts](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/commands.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md"><b>Form layout</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/undo.md"><b>Undo changes</b></a></td>
</tr></table>

<!-- /guide:footer -->
