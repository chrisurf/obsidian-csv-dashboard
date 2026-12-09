<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Table views**

<!-- /guide:header -->

# Table views

When everything about a kind of thing lives in one database, the table gets wide. Mia's collaborations have a title, brand, package, status, two dates, a fee, a paid box, views, likes, a link, a preview, a discount code and notes — fifteen columns. Most of the time she only needs a few of them.

A **table view** is a named way to look at the table: its own columns in its own order, its own filter and its own sort. Mia keeps two:

- **Open deals** — _Title_, _Brand_, _Status_ and _Shoot date_, only the collaborations that are _Requested_, _Confirmed_ or _In production_, sorted by _Shoot date_.
- **Payments** — _Title_, _Brand_, _Fee_ and _Paid_, only the unpaid ones, the biggest fee first.

In the Home Library, a **Reading list** view of the books shows _Title_, _Author_ and _Pages_ for every book whose _Status_ is _To read_.

Views only change what you see. The CSV keeps all its columns, rows and their order.

## Pick a view

In the table, a bar above the records shows the current view, such as **All fields**. Select it to open the list of views and pick another one. The table switches to the view's columns, filter and sort at once.

**All fields** is always there: it's the table you know, with every field that has **Show in the table** turned on in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#visibility), and the [pinned filter](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md#keep-a-filter), if there is one.

The tab remembers its view: close Obsidian and open it again, and the table comes back in the same view.

## Choose the columns

Select the **columns** button at the right of the bar — it reads _5 / 15_ when five of fifteen fields are shown — or **Choose columns…** in the list of views. Tick the fields you want to see and drag them by their handle into order. On a phone, drag with your finger on the handle. [Lookup](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#show-values-of-the-linked-record) fields can be columns, too. Select **Apply**.

## Save a view

Set up the table the way you want it: choose the columns, [filter](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md) the records and [sort](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md#sort) by a column. Then open the list of views, select **Save as new view…**, enter a name such as _Open deals_ and select **Save view**. The view is selected right away.

Each name can be used once per database; _All fields_ is taken by the built-in view.

## Change a view

Change the columns, the filter or the sort of a saved view, and a small dot appears next to its name, with an **Update view** button. Select it — or **Update this view** in the list — to keep the changes. **Discard changes** goes back to what the view saved.

The list also has:

- **Rename view…** — give the view a new name.
- **Delete view…** — remove the view, after you confirm. The records aren't touched.
- **Open with this view** — the database opens with this view from now on, on every device. The list marks it _(default)_. Choose **Open with this view** on _All fields_ to go back.

On _All fields_, choosing other columns also shows the dot. Save them as a new view, or select **Discard changes**. To change the columns of _All fields_ for good, turn **Show in the table** on or off in **Configure fields**.

## Views and filters

A view's filter **is** the active filter while the view is selected. It shows in the filter bar with the view's name instead of _Pinned_, and the [card](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/card.md) and [form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md) step only through its records, like any filter. Pick _Payments_ in the table, switch to the card, and **→** goes from one unpaid collaboration to the next.

- Change the filter in the filter bar or a column's funnel, and the view shows the dot. **Update view** keeps the new filter with the view.
- A saved view has no pin: its filter is kept with the view. The pin belongs to _All fields_ — switching back to _All fields_ brings back the pinned filter.
- **Clear all** in the filter bar hides the view's filter for now; the toolbar's funnel offers _Restore the view's filter_.

## Open a view from a dashboard

A dashboard can open a view directly. Name it in a widget with `view: Open deals`, or in the **Saved view** column of the dashboard's database table:

```markdown
> [!metric] Open deals
>
> - source: [[Collaborations.csv]]
> - value: count
> - view: Open deals
```

- **Clicking the widget** opens _Collaborations_ as a table with _Open deals_ selected.
- **The card and table buttons** next to the widget's title open it as cards or as a table — the view's filter stays on, so **→** steps only through the open deals.
- **The form button** opens the view's [group form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md#add-records-in-a-group): it steps through the open deals only.
- **+** starts a new collaboration in the group form, already set to _Requested_ — the first status of the view's filter. Add one after another without setting the status again.

A view that doesn't exist (any more) shows _Unknown view “…”_ on the widget. See [Open a saved view](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#open-a-saved-view) for the details.

## Defaults for new records

Some groups can't be read from the filter alone, or you want more values filled in. Open the list of views, select **Defaults for new records…** and add a field and a value per line — such as _Status_ _Requested_ and _Paid_ _no_ for _Open deals_. Choice fields offer their options.

- A new record of the view starts with these values, in the [group form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md#add-records-in-a-group) and from a dashboard's **+**.
- They come **before** what the filter fills in.
- Only the fields the filter sets are locked in the form; your other defaults are ordinary starting values.
- They are kept with the view, in the CSV's configuration line.

## Renamed and removed fields

Views follow your fields. Rename _Fee_ to _Amount_ in **Configure fields**, and every view shows _Amount_ in its columns, its filter and its sort. Remove a field, and it leaves every view. When the last column of a view is gone, the view shows the columns of _All fields_.

## Where views are kept

Views are stored with the database's [configuration](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md) in the CSV, like the form layout and the pinned filter, so they travel with the file. With **Store the configuration in the CSV** turned off in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md), a database without that line keeps its views only until you close it.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md"><b>Table view</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md"><b>Filter records</b></a></td>
</tr></table>

<!-- /guide:footer -->
