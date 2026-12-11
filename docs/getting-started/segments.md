<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · **[Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md)** · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) › **Segments**

<!-- /guide:header -->

# Segments

A **segment** is a named part of a database: a filter, the columns and the sort of the table, saved under a name such as _Open deals_ or _Reading list_. You save one in the table with **Save as new segment…** (see [Table views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md)). The **Segments** overview then shows every segment of every database in one place, with how many records it holds right now.

Segments live in the CSV file's configuration line, like everything else CSV Dashboard knows about a database. Nothing is stored anywhere else.

## Open the overview

Select the **layers** icon in the ribbon on the left, or run the command _Open segments overview_. Like the [Databases and dashboards overviews](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/overviews.md), it opens in its own tab, and the icon brings that tab back.

![The segments overview: Open requests of Collaborations, Course order and Progress board of Lessons, each with its count and filter](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/overview-segments.png)

## What a tile shows

Every segment shows:

- its **icon** — its own, or the icon of its database,
- its **name**, the **database** and the **folder** it belongs to,
- how many records it holds, such as **3 of 18 records**,
- its **filter in words**, such as _Status is Requested_,
- its **description**, when it has one,
- its **color** as a stripe on the left, and a **pin** when it is pinned.

Counts follow your data: change a record and the overview updates by itself. Filters on [lookup fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md) count too.

## Open a segment

Each segment has four buttons:

- **Cards** opens the database as cards, showing only the segment's records. The arrows step through them, and the funnel next to the record number tells you a filter is on.
- **Table** opens the table with the segment selected.
- **Form** opens the segment's **group form**: it steps through the segment's records, and new records start with the segment's values. See [Add records in a group](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md#add-records-in-a-group).
- **+** starts a new record in the group form, already filled in from the segment — a new collaboration with the status _Requested_ in _Open requests_.

Clicking the tile itself opens the table. Hold Ctrl (Cmd on a Mac) to open it in a new tab.

## The ⋯ menu

- **Rename…** gives the segment a new name.
- **Icon and color…** sets a [Lucide](https://lucide.dev/icons/) icon name (with a preview), a color, a one-sentence description and whether the segment is pinned.
- **Edit filter** opens the table with the segment selected. Change the filter, the columns or the sort, then choose **Update this segment** in the segment bar.
- **Duplicate** adds a copy, such as _Open requests (copy)_, right after the segment.
- **Pin** / **Unpin**: pinned segments come first — in this overview, on dashboards and in _Open segment…_ — and show a pin on their tile.
- **Add to dashboard…** asks for a dashboard and adds a `[!segment]` widget for this segment at the end of the note. See the [Widget reference](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md).
- **Copy snippet** puts the same widget on the clipboard, to paste it wherever you like.
- **Delete…** asks first, then forgets the segment. The records stay as they are.

## Search, group and favorites

The overview works like the other two:

- **Search** finds segments by their name, their database and their folder. Suggestions appear while you type.
- **Group by database** (the default) puts the segments of each database together. Switch to **Group by folder** or **No groups** in the menu next to the star.
- **Star** a segment to make it a favorite. Favorites always come first and stay when you rename or move the database.
- **Sort** by name, folder, last change or the number of records.
- The **tiles** and **table** buttons switch the layout. The table has the columns _Segment_, _Database_, _Count_, _Filter_ and _Changed_.

## Segments of one database

In the **Databases** overview, a database with segments shows how many it has, such as **2 segments**. Click it to open the Segments overview with only that database's segments. The chip **Only Collaborations ✕** above the list shows the narrowed view; select it to see all segments again.

## Create a segment

Select **New segment** at the top. Pick a database, and it opens as a table. Filter it to the records you want — and choose columns and a sort if you like — then select **Save as new segment…** in the segment bar above the table.

## Open a segment from anywhere

The command _Open segment…_ lists every segment of every database, such as _Open requests — Collaborations_. Type a few letters and press **Enter** to open it as a table, or **Ctrl+Enter** (**Cmd+Enter** on a Mac) to open it as cards. Give the command a hotkey in **Settings → Hotkeys** to jump to your segments in a second.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/overviews.md"><b>Databases and dashboards overviews</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md"><b>Step by step</b></a></td>
</tr></table>

<!-- /guide:footer -->
