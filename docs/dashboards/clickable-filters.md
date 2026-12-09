<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · **[Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md)** · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) › **Clickable filters**

<!-- /guide:header -->

# Clickable filters

Click a value on a dashboard and every widget on the same database shows only the records with that value. Click it again and everything is back. Nothing is written to your note.

## Filter by clicking

In the [sample vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md), click _Confirmed_ in the **Collaborations by status** donut:

- **Earned in 2026**, **Waiting for payment** and **Goal for 2026** count only confirmed collaborations.
- **Next posts** lists only confirmed collaborations.
- **Earnings by brand** shows the paid fees of confirmed collaborations per brand.
- **New messages** and **Latest messages** stay as they were — they read _Messages_, another database.

What you can click:

| Where       | What to click                                                                 |
| ----------- | ----------------------------------------------------------------------------- |
| A bar chart | A bar, with its label and number.                                             |
| A donut     | A slice, or an entry of the legend next to it.                                |
| A list      | A chip with the value of a choice, multiple choice, yes/no or relation field. |

A tap works the same on a phone or tablet. With a keyboard, move to a value with **Tab** and press **Enter** or **Space**.

The rest still opens things as before: a **list row** opens the record as a card when you click it outside its chips, a **number** or **progress bar** opens its database as a table, and the **table icon** at the top of a chart or list opens the whole database.

## The filter bar

As soon as a filter is on, a bar at the top of the dashboard shows it as a chip, such as _Status: Confirmed_. When the dashboard shows several databases, the chip names the database too: _Collaborations · Status: Confirmed_.

- Click the **×** on a chip to remove that filter.
- Click **Clear all** to remove every filter.
- Click a chosen value in a chart or list again to remove it.

## Several values

- **Values of the same field** add up: click _Confirmed_ and then _In production_ to see the collaborations that are confirmed **or** in production.
- **Values of different fields** narrow down: _Status: Posted_ and _Paid: No_ show the posts that went live but aren't paid yet.

A chart doesn't filter itself by its own field. The donut grouped by _Status_ keeps showing all its slices: the chosen ones stand out and the others fade, so you can pick more. Other filters — such as a brand clicked in **Earnings by brand** — do change it.

## What a filter changes

- **Only widgets on the same database** follow the filter. A widget's own `where` still applies; the clicked filter comes on top.
- **Filtered widgets** show a small funnel and _Filtered_ next to their title (just the funnel on narrow screens).
- **Numbers and progress bars** count only the filtered records. A progress bar without a fixed `goal` compares against the filtered records too.
- **Database tiles** keep showing the number of all records.

## How long a filter lasts

A filter is only a way of looking at the dashboard. It stays while you work — when you edit a record and the dashboard updates, the filter is kept. Close the dashboard or open another note in its tab, and the next time it starts without filters.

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
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md"><b>Widget reference</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/create-a-dashboard.md"><b>Create a dashboard</b></a></td>
</tr></table>

<!-- /guide:footer -->
