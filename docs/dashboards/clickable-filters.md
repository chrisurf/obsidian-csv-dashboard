<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · **[Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md)** · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) › **Clickable filters**

<!-- /guide:header -->

# Clickable filters

Click a value on a dashboard and every widget on the same database — and on databases linked to it — shows only the matching records. Click it again and everything is back. Nothing is written to your note.

## Filter by clicking

In the [sample vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md), click _Confirmed_ in the **Collaborations by status** donut:

- **Earned in 2026**, **Waiting for payment** and **Goal for 2026** count only confirmed collaborations.
- **Next posts** lists only confirmed collaborations.
- **Earnings by brand** shows the paid fees of confirmed collaborations per brand.
- **New messages** and **Latest messages** show only the messages about a confirmed collaboration — _Messages_ links to _Collaborations_ (see [Filters follow relations](#filters-follow-relations)).

What you can click:

| Where       | What to click                                                                 |
| ----------- | ----------------------------------------------------------------------------- |
| A bar chart | A bar, with its label and number.                                             |
| A donut     | A slice, or an entry of the legend next to it.                                |
| A list      | A chip with the value of a choice, multiple choice, yes/no or relation field. |
| A filter    | A button of a [`filter` widget](#filter-buttons).                             |

A tap works the same on a phone or tablet. With a keyboard, move to a value with **Tab** and press **Enter** or **Space**.

The rest still opens things as before: a **list row** opens the record as a card when you click it outside its chips, a **number** or **progress bar** opens its database as a table, and the **table icon** at the top of a chart or list opens the whole database.

## Filter buttons

![The Deal pipeline with Posted clicked: the filter bar on top and Filtered on the widgets that follow](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-clicked-filter.png)

1. Click a value — here **Posted** in the _Status_ buttons.
2. The **filter bar** on top says what is filtered. **×** or **Clear all** removes it.
3. **Filtered** marks every widget that now shows less.

A `filter` widget shows the values of one field as buttons, with the number of records for each — handy for the filters you use all the time:

```markdown
> [!filter] Brand category
>
> - source: [[Brands.csv]]
> - field: Category
```

Click a button to choose that value, click it again to remove it, and click **All** to remove every value of the field. With `multiple: no` a click replaces the chosen value instead of adding one. The [widget reference](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#filter--buttons-to-filter-by) lists every setting.

The buttons are real buttons: they wrap onto more lines on a narrow screen, and with a keyboard you reach them with **Tab** and choose with **Enter** or **Space**.

## Filters follow relations

A filter also narrows the databases linked to the filtered one — one step, in both directions:

- **Towards a linked database.** _Collaborations_ has a _Brand_ field that links to _Brands_. Choose _Drinks_ in the **Brand category** buttons (a filter on _Brands_), and every collaboration widget shows only collaborations with a drinks brand. _Messages_ links to _Brands_ too, so **New messages** and **Latest messages** follow as well.
- **Back from a linked database.** In the Home Library, _Books_ links to _Authors_. Filter the books by _Status: Reading_, and a widget on _Authors_ shows only the authors with at least one book you're reading.

The rules:

- **One step only.** A filter narrows its own database and the databases with a relation to or from it — not databases linked to those.
- **A link in your direction wins.** When two databases link to each other, a widget follows its own relation field.
- **Several linked records.** A record that links to several others — such as a relation with several values — stays when any of them matches.
- **Different databases narrow down.** Filters on several databases all apply, like filters on different fields.
- **Any folder.** Relations to a database in another folder work the same.

A widget narrowed through a relation shows _Filtered_ like any other. Hold the pointer over it to see where the filter comes from, such as _Brands · Category: Drinks, through Brand_.

## The filter bar

As soon as a filter is on, a bar at the top of the dashboard shows it as a chip, such as _Status: Confirmed_. When the dashboard shows several databases, the chip names the database the filter is on: _Brands · Category: Drinks_.

- Click the **×** on a chip to remove that filter.
- Click **Clear all** to remove every filter.
- Click a chosen value in a chart or list again to remove it.

## Several values

- **Values of the same field** add up: click _Confirmed_ and then _In production_ to see the collaborations that are confirmed **or** in production.
- **Values of different fields** narrow down: _Status: Posted_ and _Paid: No_ show the posts that went live but aren't paid yet.

A chart doesn't filter itself by its own field. The donut grouped by _Status_ keeps showing all its slices: the chosen ones stand out and the others fade, so you can pick more. Other filters — such as a brand clicked in **Earnings by brand** — do change it.

## What a filter changes

- **Widgets on the same database** follow the filter, and so do widgets on [linked databases](#filters-follow-relations). A widget's own `where` still applies; the clicked filter comes on top.
- **Filtered widgets** show a small funnel and _Filtered_ next to their title (just the funnel on narrow screens).
- **Numbers and progress bars** count only the filtered records. A progress bar without a fixed `goal` compares against the filtered records too.
- **Segment tiles** — `[!segment]` and `[!segments]` — count only the filtered records of their segment, like a number does.
- **Database tiles** keep showing the number of all records (or of their segment).
- **Which segment opens** stays the same: a widget with [`segment:`](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#open-a-segment) opens its segment with the segment's own filter, whatever you clicked. Clickable filters only change what the dashboard shows, not the database you open from it.

## Search as a filter

A [search field](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#search--find-records-on-the-dashboard) with `filter: on` works like a clickable filter: as you type, every widget on its databases shows only the records it finds. The filter bar shows it as _Search: “creme”_; its **×** and **Clear all** empty the field. A search and clicked filters work together — a record has to match both.

## How long a filter lasts

A filter is only a way of looking at the dashboard. It stays while you work — when you edit a record and the dashboard updates, the filter is kept. Close the dashboard or open another note in its tab, and the next time it starts without filters — or with the `default` values of its [filter buttons](#filter-buttons). **Clear all** removes the defaults too, until you open the dashboard again.

## Keep a widget out

Add `filter: off` to a widget that should always show everything. Its values can't be clicked, and filters from other widgets don't change it.

```markdown
> [!metric] All collaborations
>
> - source: [[Collaborations.csv]]
> - value: count
> - filter: off
```

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/examples.md"><b>Example dashboards</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/create-a-dashboard.md"><b>Create a dashboard</b></a></td>
</tr></table>

<!-- /guide:footer -->
