<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · **[Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md)** · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) › **Build a dashboard**

<!-- /guide:header -->

# Build a dashboard

A dashboard answers the questions you ask every week — _How much did I earn? What's still unpaid? What's next?_ — on one page. It's a Markdown note, so you build it by writing a few lines. Don't worry: you start with one CSV Dashboard writes for you.

## Step 1: Let CSV Dashboard write a starter

Right-click the folder with your databases — _Mia's Kitchen_ — and select **Create dashboard**. Tick the databases to show, choose what a click on each tile opens, and select **Create**.

![The Create dashboard dialog for Mia's Kitchen with Brands, Collaborations, Messages and Packages ticked](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/create-dashboard.png)

The new note opens as a dashboard: a tile for every database, the number of records, a donut chart for each database with a choice field and the latest records.

![A generated dashboard for Mia's Kitchen: tiles for the four databases, record counts and donut charts by category, status and channel](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/starter-dashboard.png)

That's already useful. The next steps make it yours.

## Step 2: Open it as a note

Select the **file icon** at the top of the dashboard (_Open as note_). You see the Markdown behind it. Every widget is a [callout](https://help.obsidian.md/callouts) — a block of lines that start with `>`:

```markdown
> [!chart] Collaborations by status
>
> - source: [[Collaborations.csv]]
> - type: donut
> - group: Status
```

- `[!chart]` is the **kind** of widget: `metric`, `chart`, `list`, `board`, `flow`, `graph`, `search`, `progress`, `filter`.
- _Collaborations by status_ is the **title**.
- Each `- name: value` line is a **setting**. `source` says which database to read.

Write, then select the **dashboard icon** at the top to see the result. Text, headings and links between the widgets show as normal Markdown.

![The Mia's Kitchen dashboard as a note: the frontmatter, the table of database tiles and the callouts](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-as-note.png)

## Step 3: Add a number

What did Mia earn this year? Add up the _Fee_ of the paid collaborations posted since January:

```markdown
> [!metric] Earned in 2026
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes and Post date >= 2026-01-01
```

- `value` is what to compute: `count`, `sum(Fee)`, `avg(Fee)`, `min(…)`, `max(…)`.
- `where` picks the records, in plain words: `Status = Posted`, `Paid = no`, `Post date >= today`, `Received in last 7 days`. Combine with `and` and `or`.

A click on the number opens exactly those records in the table.

## Step 4: Add a chart

Which brands bring in the money?

```markdown
> [!chart] Earnings by brand
>
> - source: [[Collaborations.csv]]
> - group: Brand
> - value: sum(Fee)
> - where: Paid = yes
```

`group` is the field to split by — a choice, a relation, a date. Without `value`, the chart counts records. `type: donut` makes a donut instead of bars.

## Step 5: Add a list

What's coming up?

```markdown
> [!list] Next posts
>
> - source: [[Collaborations.csv]]
> - where: Post date >= today
> - sort: Post date asc
> - show: Brand, Package, Post date
```

`sort` orders the records, `show` picks the fields next to each title, `limit` the number of rows (5 by default).

## Step 6: Add a goal

```markdown
> [!progress] Goal for 2026
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes and Post date >= 2026-01-01
> - goal: 5000
```

## Step 7: Make it clickable

Add filter buttons, and every widget follows them — also widgets of linked databases:

```markdown
> [!filter] Brand category
>
> - source: [[Brands.csv]]
> - field: Category
```

Click _Drinks_, and the earnings, the charts and the lists show only the collaborations of drink brands. A click on a chart bar or a chip filters the same way. See [Clickable filters](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md).

## The finished dashboard

![The Mia's Kitchen dashboard: tiles for Brands, Packages, Collaborations and Messages, then the earnings of the year, payments still open and new messages](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard.png)

The whole note of this dashboard is in [How dashboards work](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/overview.md#the-sample-dashboard) — copy it and change the names. Every widget and setting is in the [Widget reference](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md).

**Tips**

- Use the names of your fields exactly as they appear in the table header.
- A widget that can't be read says why, in place, such as _Unknown field “Fees”_ — the rest of the dashboard still works.
- Group widgets under headings, such as _This year_ and _Next up_; the dashboard lays them out in a grid.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/link-two-databases.md"><b>Link two databases</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/everyday-work.md"><b>Everyday work</b></a></td>
</tr></table>

<!-- /guide:footer -->
