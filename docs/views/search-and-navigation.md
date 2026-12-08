<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Search and navigation**

<!-- /guide:header -->

# Search and navigation

Every database has a search across all its fields and, in the card and form views, a navigator to step through the records.

## Search

Select the magnifying glass in the toolbar, or press **Ctrl+F** (**Cmd+F** on a Mac).

![Searching the customers for "consult": suggestions, the match count and the highlighted rows](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/search.png)

- **Type anything** — a name, part of an email, a city, a status. Every field is searched, in the way it's shown (so _14 Mar 2022_ finds a date stored as _2022-03-14_).
- **Accents don't matter** — _garcia_ finds _García_.
- **Several words** must all match, each in any field: _lucas retail_ finds Lucas Moreau, whose industry is Retail.
- **Suggestions** appear as you type: up to eight records, each with the field that matched. Use **↑** and **↓** to pick one and **Enter** to go there, or click it.
- **The match count** shows how many records match. The arrow buttons next to it — or **Enter** and **Shift+Enter** — step through all matches.
- **Escape** closes the suggestions; press it again to close the search.

### In the table

The table scrolls to the match and highlights every matching row. Tick **Show only matching records** to hide the rest.

### In the card and form views

Going to a match shows that record.

## The record navigator

At the bottom of the card and form views:

| Control            | What it does                                   |
| ------------------ | ---------------------------------------------- |
| « and »            | First and last record                          |
| ‹ and ›            | Previous and next record                       |
| _3 of 10_          | Where you are. Tap it to type a record number. |
| The bar underneath | How far through the records you are            |

The **←** and **→** keys step through records too, as long as you aren't typing in a field.

## The toolbar

At the top of every database, from left to right:

- the database's **icon and name**, and the **number of records**,
- the **view switch**: Card, Table, Form,
- **Search** (Ctrl/Cmd+F),
- **Edit form layout** (only in the form view),
- **Configure fields**,
- **+** to add a new record.

The tab's **⋯** menu has more: _Configure fields_, _Edit form layout_, _Create dashboard_ and _Export clean CSV_.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md"><b>Form layout</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/mobile.md"><b>On iPhone, iPad and Android</b></a></td>
</tr></table>

<!-- /guide:footer -->
