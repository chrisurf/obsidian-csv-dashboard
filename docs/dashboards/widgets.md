<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · **[Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md)** · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) › **Widget reference**

<!-- /guide:header -->

# Widget reference

Every widget is a callout: the type in brackets, a title after it, and its settings as a list, one per line.

```markdown
> [!metric] Open tickets
>
> - source: [[Support.csv]]
> - value: count
> - where: Status != Closed
```

Every widget needs a **source**: a link to the CSV file it reads. The other settings depend on the widget. Settings you don't need can be left out.

## metric — one number

Shows one value, such as the number of open tickets or the revenue of the year.

```markdown
> [!metric] Revenue
>
> - source: [[Orders.csv]]
> - value: sum(Amount)
> - where: Paid = yes
> - icon: banknote
> - caption: Paid orders only
```

| Setting   | What it does                                                                                        |
| --------- | --------------------------------------------------------------------------------------------------- |
| `value`   | What to show (see [Values](#values)). Default: `count`.                                             |
| `where`   | Which records to include (see [Filters](#filters)).                                                 |
| `icon`    | A Lucide icon next to the title.                                                                    |
| `caption` | Text under the number. Default: how many records were counted, e.g. _5 of 10 records in Customers_. |

Amounts are shown in the field's format — a currency field shows _€7,642.00_.

## chart — bars or a donut

Groups the records by a field and shows how many there are in each group, or a sum per group.

```markdown
> [!chart] Tickets by status
>
> - source: [[Support.csv]]
> - type: donut
> - group: Status
> - value: count
> - limit: 8
```

| Setting | What it does                                                                                |
| ------- | ------------------------------------------------------------------------------------------- |
| `group` | The field to group by. Needed.                                                              |
| `type`  | `bar` (the default) or `donut`. `pie` works as `donut`.                                     |
| `value` | `count` (the default), or `sum(Field)`, `avg(Field)`, `min(Field)`, `max(Field)` per group. |
| `where` | Which records to include.                                                                   |
| `limit` | How many groups to show, largest first. Default: 8. The rest are summed up as _Other_.      |
| `icon`  | A Lucide icon next to the title.                                                            |

Choice fields keep their colors. Relation fields show the linked record's name — group orders by `Customer` and you see customer names, not IDs.

## list — the top records

Shows a few records, sorted, with the columns you choose. Click a row to open the record.

```markdown
> [!list] Latest orders
>
> - source: [[Orders.csv]]
> - sort: Order date desc
> - limit: 5
> - show: Customer, Amount, Paid
> - where: Amount > 100
```

| Setting | What it does                                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------------------------------- |
| `sort`  | The field to sort by, then `asc` (smallest or oldest first) or `desc` (largest or newest first). Empty values go last. |
| `limit` | How many records to show. Default: 5.                                                                                  |
| `show`  | The fields to show next to the title, separated by commas. Default: the subtitle and the sort field.                   |
| `where` | Which records to include.                                                                                              |
| `icon`  | A Lucide icon next to the title.                                                                                       |

The line under the list says how many records matched, e.g. _5 of 12 orders_.

## progress — a value against a goal

Shows a value as a bar towards a goal, with the percentage.

```markdown
> [!progress] Closed tickets
>
> - source: [[Support.csv]]
> - value: count
> - where: Status = Closed
> - goal: 10
```

| Setting   | What it does                                                                                                                                       |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`   | What to measure. Default: `count`.                                                                                                                 |
| `where`   | Which records count towards the value.                                                                                                             |
| `goal`    | A number, or a value such as `sum(Budget)`. Default: the same value over all records — so the example above shows _closed tickets of all tickets_. |
| `caption` | Text under the bar.                                                                                                                                |
| `icon`    | A Lucide icon next to the title.                                                                                                                   |

## Values

| Value           | Means                                      |
| --------------- | ------------------------------------------ |
| `count`         | The number of records.                     |
| `sum(Field)`    | The total of a number or currency field.   |
| `avg(Field)`    | The average.                               |
| `min(Field)`    | The smallest value (or the earliest date). |
| `max(Field)`    | The largest value (or the latest date).    |
| `unique(Field)` | The number of different values in a field. |

A filter can also follow the value directly: `value: sum(Amount) where Paid = yes`.

## Filters

A `where` filter keeps only the records that match. Join several conditions with `and`; all of them must match.

```markdown
> - where: Status != Closed and Opened >= today - 90
```

| Condition                       | Matches when the field …              |
| ------------------------------- | ------------------------------------- |
| `Status = Open`                 | is _Open_                             |
| `Status != Closed`              | is not _Closed_                       |
| `Amount > 100`, `<`, `>=`, `<=` | is larger, smaller, at least, at most |
| `Subject contains invoice`      | contains the text                     |
| `Subject not contains test`     | doesn't contain the text              |
| `Closed is empty`               | has no value                          |
| `Closed is not empty`           | has a value                           |

- **Text** is compared without regard to upper and lower case.
- **Yes/no fields** match `yes` and `no`, whatever the file stores.
- **Multiple choice fields** match `=` when one of their values matches: `Tags = urgent`.
- **Dates** are compared as dates, however they're written in the file. Use `today`, `today - 30` or `today + 7` for dates relative to today.
- **Numbers and amounts** are compared as numbers.

## Field names

Use a field's column name or its label — upper and lower case don't matter. `Order date`, `order date` and the label _Date of order_ all work, as long as they name a field of the source.

## Everything else

Any other Markdown in the note — headings, paragraphs, lists, links, images, ordinary callouts — is shown as it is. Use headings to group widgets into sections, as in the sample dashboard's _Databases_ and _Overview_.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/overview.md"><b>How dashboards work</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/create-a-dashboard.md"><b>Create a dashboard</b></a></td>
</tr></table>

<!-- /guide:footer -->
