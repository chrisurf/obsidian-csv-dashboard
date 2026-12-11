<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Table views**

<!-- /guide:header -->

# Table views

When everything about a kind of thing lives in one database, the table gets wide. Mia's collaborations have a title, brand, package, status, two dates, a fee, a paid box, views, likes, a link, a preview, a discount code and notes — fifteen columns. Most of the time she only needs a few of them, and only some of the records.

A **segment** is a named part of a database: its own filter, its own columns in their own order and its own sort. Segments used to be called _saved table views_ — same thing, new name. This page shows how to make and use them in the table; the [Segments overview](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md) lists the segments of all your databases. Mia keeps two:

- **Open deals** — _Title_, _Brand_, _Status_ and _Shoot date_, only the collaborations that are _Requested_, _Confirmed_ or _In production_, sorted by _Shoot date_.
- **Payments** — _Title_, _Brand_, _Fee_ and _Paid_, only the unpaid ones, the biggest fee first.

In the Home Library, a **Reading list** segment of the books shows _Title_, _Author_ and _Pages_ for every book whose _Status_ is _To read_.

Segments only change what you see. The CSV keeps all its columns, rows and their order.

## Pick a segment

![The segment bar above the table, opened: All records, Open requests, Save as new segment, Choose columns and Sort](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/segment-picker.png)

1. The **segment bar** shows which segment you see.
2. Select it for the list: pick a segment, or save, choose columns and sort.

In the table, the **segment bar** above the records shows the current segment, such as **All records**. Select it to open the list of segments and pick another one. The table switches to the segment's columns, filter and sort at once.

**All records** is always there: it's the table you know, with every field that has **Show in the table** turned on in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#visibility), and the [pinned filter](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md#keep-a-filter), if there is one.

The tab remembers its segment: close Obsidian and open it again, and the table comes back with the same segment.

## Choose the columns

Select the **columns** button at the right of the bar — it reads _5 / 15_ when five of fifteen fields are shown — or **Choose columns…** in the list of segments. Tick the fields you want to see and drag them by their handle into order. On a phone, drag with your finger on the handle. [Lookup](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#show-values-of-the-linked-record) fields can be columns, too. Select **Apply**.

## Save a segment

Set up the table the way you want it: choose the columns, [filter](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md) the records and [sort](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md#sort) by a column. Then select **Save as segment** in the bar — or **Save as new segment…** in the list — enter a name such as _Open deals_ and select **Save segment**. The segment is selected right away, and dashboards that list segments show it at once.

Each name can be used once per database; _All records_ is taken by the built-in segment.

## Change a segment

Change the columns, the filter, the sort or the [board](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md#show-the-table-as-a-board) of a segment, and a small dot appears next to its name, with an **Update segment** button. Select it — or **Update this segment** in the list — to keep the changes. **Discard changes** goes back to what the segment saved.

The list also has:

- **Rename segment…** — give the segment a new name.
- **Delete segment…** — remove the segment, after you confirm. The records aren't touched.
- **Open with this segment** — the database opens with this segment from now on, on every device. The list marks it _(default)_. Choose **Open with this segment** on _All records_ to go back.

On _All records_, choosing other columns also shows the dot. Save them as a new segment, or select **Discard changes**. To change the columns of _All records_ for good, turn **Show in the table** on or off in **Configure fields**.

## Segments and filters

A segment's filter **is** the active filter while the segment is selected. It shows in the filter bar with the segment's name instead of _Pinned_, and the [card](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/card.md) and [form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md) step only through its records, like any filter. Pick _Payments_ in the table, switch to the card, and **→** goes from one unpaid collaboration to the next.

- Change the filter in the filter bar or a column's funnel, and the segment shows the dot. **Update segment** keeps the new filter with the segment.
- A segment has no pin for its filter: the filter is kept with the segment. The pin belongs to _All records_ — switching back to _All records_ brings back the pinned filter.
- **Clear all** in the filter bar hides the segment's filter for now; the toolbar's funnel offers _Restore the segment's filter_.

## Segments on a dashboard

A dashboard shows and opens segments directly:

- **`[!segment]`** — one segment as a tile: its count, such as _7_ _of 16 records_, its icon and color, and buttons to open it.
- **`[!segments]`** — every segment of a database as a grid of tiles, or the pinned segments of all databases.
- **`segment:`** on any other widget, or a **Segment** column in the dashboard's database table, opens that segment.

```markdown
> [!segment] Open deals
>
> - source: [[Collaborations.csv]]
> - segment: Open deals
```

- **Clicking the tile** opens _Collaborations_ as a table with _Open deals_ selected.
- **The card and table buttons** open it as cards or as a table — the segment's filter stays on, so **→** steps only through the open deals.
- **The form button** opens the segment's [group form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md#add-records-in-a-group): it steps through the open deals only.
- **+** starts a new collaboration in the group form, already set to _Requested_ — the first status of the segment's filter. Add one after another without setting the status again.

The older name `view:` still works. A segment that doesn't exist (any more) shows an error, such as _Unknown segment “Old deals” in Collaborations_. See the [segment widget](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#segment--one-segment) and [Open a segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#open-a-segment) for the details.

## Defaults for new records

Some groups can't be read from the filter alone, or you want more values filled in. Open the list of segments, select **Defaults for new records…** and add a field and a value per line — such as _Status_ _Requested_ and _Paid_ _no_ for _Open deals_. Choice fields offer their options.

- A new record of the segment starts with these values, in the [group form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md#add-records-in-a-group) and from a dashboard's **+**.
- They come **before** what the filter fills in.
- Only the fields the filter sets are locked in the form; your other defaults are ordinary starting values.
- They are kept with the segment, in the CSV's configuration line.

## Renamed and removed fields

Segments follow your fields. Rename _Fee_ to _Amount_ in **Configure fields**, and every segment shows _Amount_ in its columns, its filter and its sort. Remove a field, and it leaves every segment. When the last column of a segment is gone, the segment shows the columns of _All records_.

## Where segments are kept

Segments are stored with the database's [configuration](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md) in the CSV, like the form layout and the pinned filter, so they travel with the file. With **Store the configuration in the CSV** turned off in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md), a database without that line keeps its segments only until you close it.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md"><b>Table view</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md"><b>Filter records</b></a></td>
</tr></table>

<!-- /guide:footer -->
