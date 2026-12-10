<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · **[Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md)** · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) › **Widget reference**

<!-- /guide:header -->

# Widget reference

Every widget is a callout: the type in brackets, a title after it, and its settings as a list, one per line.

```markdown
> [!metric] New messages
>
> - source: [[Messages.csv]]
> - value: count
> - where: Status = New
```

The examples on this page use the databases of the [sample vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md): _Brands_, _Packages_, _Collaborations_ (who booked what, with a _Fee_, a _Post date_ and _Paid_) and _Messages_.

## Writing a widget

- **The type** is `metric`, `chart`, `list`, `progress`, `filter`, `segment` or `segments`. Upper and lower case don't matter. A `+` or `-` after the brackets (`> [!list]-`) is allowed and ignored.
- **The title** follows the brackets. Leave it out and the widget shows the database's name.
- **Settings** are written as `name: value`, one per line. The dash in front is optional. Setting names don't care about upper and lower case.
- **Settings you don't need** can be left out. Every setting has a sensible default.
- **Unknown settings** are ignored.

Every widget needs a **source**: a link to the CSV file it reads. Only `[!segments]` can do without one.

| How you write it                       | Works                                           |
| -------------------------------------- | ----------------------------------------------- |
| `source: [[Collaborations.csv]]`       | Yes — the usual way.                            |
| `source: [[Collaborations]]`           | Yes — `.csv` is added for you.                  |
| `source: Collaborations.csv`           | Yes — plain text works too.                     |
| `source: [[Mia's Kitchen/Brands.csv]]` | Yes — a path, for a database in another folder. |

A link is looked up next to the dashboard first, then from the root of the vault, then like any Obsidian link.

These settings work on every widget:

| Setting   | What it does                                                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `source`  | The CSV file to read. Needed.                                                                                                                                                                                               |
| `where`   | Which records to include (see [Filters](#filters)).                                                                                                                                                                         |
| `icon`    | A [Lucide](https://lucide.dev/icons/) icon next to the title, such as `wallet` or `mail`.                                                                                                                                   |
| `filter`  | `off` keeps the widget out of [clickable filters](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md).                                                                       |
| `segment` | A [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md) of the source to open, such as `Open deals` (see [Open a segment](#open-a-segment)). The older name `view` still works. |

### Open a segment

A `metric`, `chart`, `list` or `progress` widget can name a [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md) of its database — a saved part of it, with its own filter, columns and sort. Clicking the widget then opens the database **with that segment** instead of all records. To show the segment itself as a tile, use [`[!segment]`](#segment--one-segment).

```markdown
> [!metric] Open deals
>
> - source: [[Collaborations.csv]]
> - value: count
> - where: Status is any of Requested, Confirmed, In production
> - segment: Open deals
```

- **Four buttons** appear next to the widget's title: **Open as cards**, **Open as table**, **Open in the group form** and **+** for a new record. Their tooltips name the segment, such as _Open “Open deals” as cards_.
- **In the cards and the form** the segment's filter stays on: the navigator and the arrow keys step only through its records, such as _1 of 7_ with a small funnel.
- **The form and + open the group form.** The form keeps to the segment's records, and **+** starts a record that already belongs to the group — _Status_ is _Requested_ for _Open deals_. See [Add records in a group](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md#add-records-in-a-group) for what is filled in and how.
- **The name** is the segment's name as you saved it; upper and lower case don't matter. The segment's id works too.
- **`view:`** is the older name of the setting and still works: `view: Open deals` is the same as `segment: Open deals`.
- **An unknown segment** — misspelled, renamed or deleted — shows _Unknown segment “…”_ under the widget. The widget still shows its value and opens all records.
- **`where` and `segment` are separate.** `where` decides what the widget counts, `segment` what opens. Give them the same conditions when the number should match the records you see — or use [`[!segment]`](#segment--one-segment), which counts the segment's own records.
- [Clickable filters](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md) don't change which segment opens.

## metric — one number

Shows one value, such as the money earned this year or the number of new messages. Click it to open the database as a table.

```markdown
> [!metric] Earned in 2026
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes and Post date >= 2026-01-01
> - icon: wallet
> - caption: Paid collaborations only
```

| Setting   | What it does                                                                                   |
| --------- | ---------------------------------------------------------------------------------------------- |
| `value`   | What to show (see [Values](#values)). Default: `count`.                                        |
| `where`   | Which records to include.                                                                      |
| `icon`    | A Lucide icon next to the title.                                                               |
| `caption` | Your own text under the number. Without it, CSV Dashboard writes what was counted (see below). |

The number is shown in the field's format: a currency field shows _€3,450.00_, a date field shows a date. When there is nothing to show — for example the average of an empty column — you see _–_.

Without a `caption`, the line under the number says what it is:

| Widget                                 | Caption                          |
| -------------------------------------- | -------------------------------- |
| `value: count`                         | _records in Messages_            |
| `value: count`, `where: Status = New`  | _of 14 records in Messages_      |
| `value: sum(Fee)`                      | _Total of Fee_                   |
| `value: sum(Fee)`, `where: Paid = yes` | _Total of Fee · 8 of 16 records_ |

`avg` says _Average of …_, `min` _Lowest of …_, `max` _Highest of …_ and `unique` _Distinct of …_.

More metrics for Mia's Kitchen:

```markdown
> [!metric] Average views per reel
>
> - source: [[Collaborations.csv]]
> - value: avg(Views)
> - where: Status = Posted
> - icon: eye

> [!metric] Brands I worked with
>
> - source: [[Collaborations.csv]]
> - value: unique(Brand)
> - where: Status = Posted

> [!metric] Next shoot
>
> - source: [[Collaborations.csv]]
> - value: min(Shoot date)
> - where: Shoot date >= today
> - icon: camera

> [!metric] Active partners
>
> - source: [[Brands.csv]]
> - value: count where Status = Active partner
```

## chart — bars or a donut

Groups the records by a field and shows how many there are in each group, or a sum per group. Click a bar, a slice or a legend entry to [filter the dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md) by that group; the **table icon** at the top opens the database as a table.

```markdown
> [!chart] Collaborations by status
>
> - source: [[Collaborations.csv]]
> - type: donut
> - group: Status
```

```markdown
> [!chart] Earnings by brand
>
> - source: [[Collaborations.csv]]
> - group: Brand
> - value: sum(Fee)
> - where: Paid = yes
> - limit: 5
```

| Setting | What it does                                                                                                |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| `group` | The field to group by. Needed. `by` works too.                                                              |
| `type`  | `bar` (the default) or `donut`. `pie` works as `donut`. Any other word shows bars.                          |
| `value` | `count` (the default), or `sum(Field)`, `avg(Field)`, `min(Field)` or `max(Field)` per group. Not `unique`. |
| `where` | Which records to include.                                                                                   |
| `limit` | How many groups to show. Default: 8.                                                                        |
| `icon`  | A Lucide icon next to the title.                                                                            |

How the groups are shown:

- **Largest first.** Groups are sorted by their value, the largest on top.
- **The rest as _Other_.** With more groups than `limit`, the remaining ones are added up in a gray _Other (3)_ group. This happens for `count` and `sum`; for averages and other values, the rest is left out.
- **Empty values** form a gray group called _None_ — for example messages that belong to no collaboration.
- **Choice fields keep their colors.** _Posted_ is the same color in the chart as in the table. Other fields get colors in turn.
- **Relation fields show names.** Group collaborations by `Brand` and you see _Nonna Rosa Pasta_, not _3_.
- **Multiple choice fields** count a record once for every choice. Group packages by `Platforms`, and a package for Instagram and TikTok counts in both groups.
- **Yes/no fields** make two groups, _Yes_ and _No_.
- **Bars** are as long as their value compared to the largest group, with the value next to them.
- **A donut** shows the total in the middle — the number of records for `count`, otherwise the total value — and a legend with every group and its value. Hover a segment to see its group and value.
- **No records** — when nothing matches, the chart says so.

More charts for Mia's Kitchen:

```markdown
> [!chart] Messages by channel
>
> - source: [[Messages.csv]]
> - type: pie
> - group: Channel

> [!chart] Packages by platform
>
> - source: [[Packages.csv]]
> - group: Platforms

> [!chart] Views by package
>
> - source: [[Collaborations.csv]]
> - group: Package
> - value: sum(Views)
> - where: Status = Posted

> [!chart] Paid or not
>
> - source: [[Collaborations.csv]]
> - type: donut
> - group: Paid
> - value: sum(Fee)
> - where: Status = Posted
```

## list — the top records

Shows a few records, sorted, with the fields you choose. Each row shows the record's title and the fields next to it. Click a row to open that record as a card; the **table icon** at the top opens the whole database. Values of choice, yes/no and relation fields show as small chips: click one to [filter the dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md) by it.

```markdown
> [!list] Next posts
>
> - source: [[Collaborations.csv]]
> - where: Post date >= today
> - sort: Post date asc
> - show: Brand, Package, Post date
> - limit: 5
```

| Setting | What it does                                                                                                                                                                    |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sort`  | The field to sort by, then `asc` (smallest or oldest first) or `desc` (largest or newest first). Default: `asc`. Empty values always go last. Without `sort`, the file's order. |
| `limit` | How many records to show. Default: 5.                                                                                                                                           |
| `show`  | The fields to show next to the title, separated by commas. `columns` works too. Default: the subtitle and the sort field.                                                       |
| `where` | Which records to include.                                                                                                                                                       |
| `icon`  | A Lucide icon next to the title.                                                                                                                                                |

- Values are shown in their format — _€650.00_, _12 Dec 2026_ — and relation fields show the linked record's name.
- When more records match than fit, the line under the list says how many, such as _5 of 6 collaborations_.
- When nothing matches, the list says _No records_.

More lists for Mia's Kitchen:

```markdown
> [!list] Latest messages
>
> - source: [[Messages.csv]]
> - sort: Received desc
> - show: Brand, Status

> [!list] Still to answer
>
> - source: [[Messages.csv]]
> - where: Status != Done and Received >= today - 30
> - sort: Received asc
> - show: Brand, Channel, Received
> - icon: mail

> [!list] Best reels
>
> - source: [[Collaborations.csv]]
> - where: Views is not empty
> - sort: Views desc
> - show: Brand, Views, Likes
> - limit: 3

> [!list] Packages
>
> - source: [[Packages.csv]]
> - where: Active = yes
> - sort: Price desc
> - show: Price, Delivery days
```

## progress — a value against a goal

Shows a value as a bar towards a goal, with the value, the goal and the percentage. The bar turns complete at 100 %; the percentage can go above it. Click it to open the database as a table.

```markdown
> [!progress] Goal for 2026
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes and Post date >= 2026-01-01
> - goal: 5000
```

This shows _€3,450.00 of €5,000.00 · 69 %_.

| Setting   | What it does                                                                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `value`   | What to measure. Default: `count`.                                                                                                  |
| `where`   | Which records count towards the value.                                                                                              |
| `goal`    | A number, such as `5000`, or a value such as `sum(Fee)` or `count where Status = Posted`. Default: the same value over all records. |
| `caption` | Text under the bar. Default: none.                                                                                                  |
| `icon`    | A Lucide icon next to the title.                                                                                                    |

**Without a goal**, the value is measured against all records: the `where` filter is left out for the goal. That makes a share in one line:

```markdown
> [!progress] Messages answered
>
> - source: [[Messages.csv]]
> - where: Status = Done
```

This shows _8 of 14 · 57 %_ — the answered messages of all messages.

A goal written as a value is computed over all records, too. This one shows how much of all fees is paid:

```markdown
> [!progress] Fees paid
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes
> - goal: sum(Fee)
> - caption: Everything that went live is paid within a month.
```

## filter — buttons to filter by

Shows the values of one field as buttons. Click one and the whole dashboard shows only the matching records — the same [clickable filters](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md) a click on a chart sets, so they work together. The widget spans the full width of the dashboard.

```markdown
> [!filter] Brand category
>
> - source: [[Brands.csv]]
> - field: Category
```

This shows **All**, then _Bakery & pasta 2_, _Coffee 1_, _Drinks 2_, _Grocery 3_ and _Kitchenware 2_. Click _Drinks_ and the collaborations and messages of Bloom Oat Drinks and Fizz & Leaf Tea remain — through their _Brand_ relation.

| Setting    | What it does                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| `field`    | The field whose values become buttons. Needed.                                                       |
| `default`  | One or more values, separated by commas, chosen whenever the dashboard opens. Default: none.         |
| `multiple` | `no` allows one value at a time: a click replaces the chosen value. Default: several values.         |
| `limit`    | How many values show before **More**. Default: 12. A chosen value always shows.                      |
| `where`    | Which records the numbers on the buttons count. The buttons still filter every widget the usual way. |
| `icon`     | A Lucide icon next to the title.                                                                     |

What the buttons show:

| Field type                 | Buttons                                                       |
| -------------------------- | ------------------------------------------------------------- |
| Choice and multiple choice | The choices in their order and colors, then any other values. |
| Yes/no                     | _Yes_ and _No_.                                               |
| Relation                   | The linked records by their name, sorted.                     |
| Any other field            | The values in the file, sorted.                               |

- **The number** on a button is how many records have that value, with the other filters applied. A value without records fades but can still be chosen.
- **All** removes the filter on this field. It is highlighted when no value is chosen.
- **Several values** of the field add up (**or**), filters on different fields narrow down (**and**), just like clicks on charts.
- **Records without a value** have no button.
- **A lookup field** works too: the buttons show the values of the linked records, such as the countries of the authors for a `[!filter]` on _Books_ with `field: Author country`.

Start with a filter already on:

```markdown
> [!filter] Status
>
> - source: [[Collaborations.csv]]
> - field: Status
> - default: Confirmed, In production
```

The defaults are set each time you open the dashboard. **Clear all** in the filter bar removes them too, until you open the dashboard again. A default can name a linked record by its name, such as `default: Bloom Oat Drinks` on a _Brand_ field.

## segment — one segment

Shows one [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md) as a tile: how many records are in it, out of how many, with the segment's icon and color. Click the tile to open the database as a table with the segment selected. Put a segment on a dashboard in one step with **Add to dashboard…** in the [Segments overview](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md).

```markdown
> [!segment] Open deals
>
> - source: [[Collaborations.csv]]
> - segment: Open deals
```

This shows a big _7_ with _of 16 records_ below — seven of Mia's sixteen collaborations are still open.

| Setting       | What it does                                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `segment`     | The segment's name (or id). Needed. `view` works too.                                                                                                |
| `icon`        | A Lucide icon next to the title. Default: the segment's icon, else a funnel.                                                                         |
| `color`       | An accent on the tile's edge and icon: `blue`, `green`, `orange`, `purple`, `red`, `yellow`, `cyan`, `pink` or `gray`. Default: the segment's color. |
| `description` | `hide` leaves out the segment's description. Default: shown when the segment has one.                                                                |
| `filter`      | `off` keeps the count out of [clickable filters](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md). |

- **The title** is the callout's title; without one, the segment's name.
- **The filter is the segment's.** The count is exactly what the segment shows in the table. A `where` on this widget is ignored — change the segment's filter in the table instead, and the tile follows.
- **Four buttons** next to the title open the segment as **cards**, as a **table**, in its **group form**, or start a new record in it with **+** — the same as on [any widget with a segment](#open-a-segment).
- **Clickable filters** narrow the count like they narrow a number: click _Drinks_ in a brand chart and the tile counts only the open deals with a drinks brand. The buttons still open the whole segment.
- **Lookups** work in the segment's filter, such as _Brand category is Drinks_.
- **An unknown segment** — or no `segment:` at all — shows an error in place of the tile, such as _Unknown segment “Old deals” in Collaborations_.

## segments — all segments

Shows the segments of a database as a grid of small tiles, each with its icon, its name, _7 of 16 records_ and the buttons to open it. The widget spans the full width of the dashboard. It is the dashboard's counterpart of the [Segments overview](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md).

```markdown
> [!segments] Deals
>
> - source: [[Collaborations.csv]]
```

| Setting       | What it does                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------------- |
| `source`      | The database whose segments to show. Without it: the **pinned** segments of every database in the vault. |
| `only`        | Only these segments, separated by commas, in this order.                                                 |
| `exclude`     | Leave these segments out, separated by commas.                                                           |
| `limit`       | At most this many tiles.                                                                                 |
| `sort`        | `name` (default) or `count`, the biggest first. Pinned segments always come first.                       |
| `description` | `show` adds each segment's description to its tile. Default: hidden, to keep the tiles small.            |
| `icon`        | A Lucide icon next to the title. Default: a funnel.                                                      |
| `filter`      | `off` keeps the counts out of clickable filters.                                                         |

- **The title** is the callout's title; without one, the database's name — or _Pinned segments_ without a source.
- **Without a source**, each tile names its database: _Collaborations · 7 of 16 records_. With `only`, the named segments come from all segments, pinned or not.
- **A new segment shows up at once.** Save one in the table with **Save as new segment…** and every open dashboard with a `[!segments]` widget shows it, without editing the note.
- **Hover a tile** to see the segment's filter in words, such as _Status is Requested_.
- **No segments yet?** The widget says so, and how to save one.

Pinned segments of every database, the biggest first:

```markdown
> [!segments] My segments
>
> - sort: count
> - limit: 6
```

## Values

`value` says what a metric, chart or progress bar computes.

| Value           | Means                                      | Example           |
| --------------- | ------------------------------------------ | ----------------- |
| `count`         | The number of records. The default.        | `count`           |
| `sum(Field)`    | The total of a number or currency field.   | `sum(Fee)`        |
| `avg(Field)`    | The average.                               | `avg(Views)`      |
| `min(Field)`    | The smallest value, or the earliest date.  | `min(Shoot date)` |
| `max(Field)`    | The largest value, or the latest date.     | `max(Post date)`  |
| `unique(Field)` | The number of different values in a field. | `unique(Brand)`   |

- **Empty cells** are skipped. A sum over nothing is _0_; an average, lowest or highest over nothing is _–_.
- **Yes/no fields** count as 1 and 0, so `sum(Paid)` is the number of paid collaborations.
- **Multiple choice fields** count every choice for `unique`: `unique(Platforms)` on Packages is _3_ (Instagram, TikTok, Blog).
- **A filter can follow the value directly:** `value: sum(Fee) where Paid = yes`. When the widget also has a `where`, both must match.
- **Lookup fields** work like the field they show: `avg(Author born)` averages the birth years of the books' authors. A book linked to several authors counts each author's value. See [Lookups](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#lookups).

## Filters

A `where` filter keeps only the records that match. Join several conditions with `and` when all of them must match, and with `or` when one is enough.

```markdown
> - where: Status != Done and Received >= today - 30
```

| Condition                                 | Matches when the field …                           |
| ----------------------------------------- | -------------------------------------------------- |
| `Status = Posted`                         | is _Posted_. `==` works too.                       |
| `Status != Done`                          | is not _Done_. `<>` works too.                     |
| `Fee > 500`                               | is larger than 500.                                |
| `Fee < 500`                               | is smaller than 500.                               |
| `Fee >= 500`                              | is 500 or more.                                    |
| `Fee <= 500`                              | is 500 or less.                                    |
| `Notes contains viral`                    | contains the text.                                 |
| `Title not contains cookie`               | doesn't contain the text.                          |
| `Discount code is empty`                  | has no value. `Discount code =` works too.         |
| `Discount code is not empty`              | has a value. `Discount code !=` works too.         |
| `Status is Posted`                        | is _Posted_ — the same as `=`.                     |
| `Status is not Posted`                    | is not _Posted_ — the same as `!=`.                |
| `Status is any of New, Waiting for reply` | is one of the values. `Status any of …` works too. |
| `Platforms all of TikTok, Instagram`      | has every one of the values (multiple choice).     |
| `Status none of Done, Posted`             | is none of the values.                             |

How values are compared:

- **Text** is compared without regard to upper and lower case or accents. `status = posted` matches _Posted_.
- **Values with spaces** need no quotes: `Status = In production`. Quotes are allowed, and removed: `Title = "Oat latte pancakes"`.
- **Numbers and amounts** are compared as numbers, so `Fee > 500` finds _€650.00_. Write numbers with a dot for decimals.
- **Yes/no fields** match `yes` and `no` (or `true` and `false`), whatever the file stores.
- **Multiple choice fields** match `=` when one of their choices matches: `Platforms = TikTok`. `!=` matches when none does.
- **Relation fields** match by the linked record's name or by its ID: `Brand = Nonna Rosa Pasta` and `Brand = 3` both find the collaborations of _Nonna Rosa Pasta_, and `Brand contains bloom` finds those of _Bloom Oat Drinks_. For a relation with several links, `=` matches when one of them fits.
- **Empty cells** never match `=`, `>`, `<`, `>=` or `<=`, and always match `!=`.
- **Dates without a year** such as `--12-24` (birthdays) match `--12-24` itself, `anniversary in` and `in` a period; they are never before or after a date with a year. See [Dates without a year](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md#dates-without-a-year).
- **Lists** for `any of`, `all of` and `none of` are separated by commas. Put a value that contains a comma in quotes: `Title any of "Salt, pepper and more", Oat latte pancakes`.

### And, or and brackets

`and` binds tighter than `or`, as in everyday language:

```markdown
> - where: Status = Posted or Status = In production and Paid = no
```

keeps every posted collaboration, plus the ones in production that aren't paid yet — 11 in the sample vault. Use brackets to say it the other way round:

```markdown
> - where: (Status = Posted or Status = In production) and Paid = no
```

keeps only the posted and in-production collaborations that aren't paid yet — 3.

A value may contain the words _and_ or _or_ when it's in quotes: `Title = "Salt and pepper"`.

When a widget has a `where` and its value has its own filter too (`value: count where …`), both must match — each as a whole, whatever `or` they contain.

### Dates

Dates are compared as dates, however the file writes them.

| You write    | Means                                  |
| ------------ | -------------------------------------- |
| `today`      | Today.                                 |
| `today - 30` | 30 days ago.                           |
| `today + 7`  | In 7 days. `today + 7 days` works too. |
| `2026-01-01` | A fixed date (year-month-day).         |
| `01.01.2026` | A fixed date (day.month.year).         |
| `01/31/2026` | A fixed date (month/day/year).         |

A date written the way the field stores it works, too.

#### Periods

`in` keeps the dates within a period that moves with the calendar; `not in` the others.

| You write                                | Means                                             |
| ---------------------------------------- | ------------------------------------------------- |
| `Post date in today`                     | Today. `yesterday` and `tomorrow` work too.       |
| `Post date in this week`                 | Monday to Sunday of this week.                    |
| `Post date in last week`, `in next week` | The week before or after.                         |
| `Received in this month`                 | This calendar month (`last month`, `next month`). |
| `Post date in this year`                 | This calendar year (`last year`, `next year`).    |
| `Received in last 30 days`               | From 30 days ago up to today.                     |
| `Shoot date in next 7 days`              | From today up to 7 days ahead.                    |
| `Received not in this month`             | Every date outside this month, and no date.       |

`last` and `next` also take weeks, months and years: `in next 2 weeks`, `in last 6 months`.

#### Anniversaries

`anniversary in` compares only the day and month and ignores the year — for birthdays, partnerships and renewals that come back every year:

```markdown
> - where: Partner since anniversary in next month
```

lists the brands whose partnership with Mia started in that month of an earlier year — in December, _Little Green Grocer_, a partner since 15 January 2025. `anniversary in` takes the same periods as `in`, and `anniversary is today` works too. A date on 29 February counts on 28 February in other years. A date without a year, such as `--12-24`, is found by `anniversary in` and by `in` alike.

```markdown
> - where: Post date >= today and Post date <= today + 7
```

shows the posts that go live within the next week.

```markdown
> - where: Received >= 2026-11-01 and Received < 2026-12-01
```

keeps the messages of November.

#### Placeholders

When day and month live in number or choice columns of their own, put a placeholder in the value. It's replaced with today's date each time the dashboard updates:

| Placeholder                                    | Becomes on 9 December 2026 |
| ---------------------------------------------- | -------------------------- |
| `{today}`                                      | 2026-12-09                 |
| `{this day}`                                   | 9 — the day of the month   |
| `{this month}`, `{next month}`, `{last month}` | 12, 1, 11 — months 1 to 12 |
| `{this year}`                                  | 2026                       |
| `{this week}`                                  | 50 — the ISO week number   |

```markdown
> [!list] Birthdays this month
>
> - source: [[Authors.csv]]
> - where: Birth month = {this month} and Birth day >= {this day}
> - sort: Birth day
```

lists the authors whose birthday is still ahead this month. A month placeholder on its own also matches the month's name in a text or choice field: `Month = {next month}` finds _January_, _Jan_ and _1_ in December, in English and in the language set for numbers and dates. Placeholders can sit inside a longer value, too: `Reading goal = Week {this week}`.

## Lookups

A [lookup](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#show-values-of-the-linked-record) shows a value of the linked record, and widgets can use it like any other field — in `where`, `group`, `show`, `sort` and in values such as `unique(…)`. With a lookup _Author country_ on _Books_ that reads the author's _Country_:

```markdown
> [!chart] Books by author country
>
> - source: [[Books.csv]]
> - group: Author country
> - type: donut
```

```markdown
> [!metric] Italian authors
>
> - source: [[Books.csv]]
> - where: Author country = Italy
```

- **Typed like the linked field.** A lookup of a number compares and sums as a number, of a date as a date, of a choice with that choice's colors in a chart.
- **Several linked records** give several values: the lookup then behaves like a multiple choice. `=` matches when one value fits, `!=` when none does, and a chart counts the record once for each different value.
- **No linked record**, or a link to a record that is gone: the lookup is empty. In a chart such records are grouped under _None_.
- A chart grouped by a lookup is a [clickable filter](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md) like any other: click _Italy_ in _Books by author country_ and the widgets on _Books_ show the books by Italian authors.

## Field names

Use a field's column name or its label — upper and lower case don't matter. Lookup fields count too. `Post date`, `post date` and a label such as _Goes live_ all work, as long as they name a field of the source. A name that doesn't match shows _Unknown field “…”_ in place of the widget.

## Everything else

Any other Markdown in the note — headings, paragraphs, lists, links, images, ordinary callouts such as `> [!note]`, code blocks — is shown as it is. Use headings to group widgets, as the sample dashboard does with _Databases_ and _This year_.

A callout with a `source` but a type CSV Dashboard doesn't know, such as `> [!gauge]`, shows _Unknown widget type “gauge”_ — so a typo doesn't go unnoticed.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/overview.md"><b>How dashboards work</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md"><b>Clickable filters</b></a></td>
</tr></table>

<!-- /guide:footer -->
