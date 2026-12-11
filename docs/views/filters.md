<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Filter records**

<!-- /guide:header -->

# Filter records

A filter shows only the records you want to see right now — the messages still waiting for a reply, the collaborations that aren't paid yet, the brands whose partnership anniversary is this month. Filters never change the CSV: hidden records are still in the file, and clearing the filter shows them again.

## Filter a column

In the [table](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md), every column header has a small funnel. On a computer it appears when you point at the header; on a phone or tablet it's always there. Select it to open the column's filter. What you can choose depends on the [field type](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md):

| Field                                      | Filter                                                                                                                                                                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choice, multiple choice, yes/no            | A list of the values to tick, such as _Waiting for reply_ and _New_ for the _Status_ of a message. **is any of** keeps records with one of them, **is none of** hides them. Multiple choice fields also offer **has all of**. Tick _(Empty)_ for records without a value. |
| Relation                                   | The linked records by name, to tick: the collaborations of _Bloom Oat Drinks_ and _Nonna Rosa Pasta_.                                                                                                                                                                     |
| Number, decimal, currency, percent, rating | An operator (**=**, **≠**, **>**, **<**, **≥**, **≤**) and a number: _Fee_ > 500.                                                                                                                                                                                         |
| Date, date & time                          | **is within** a period such as _this month_ or _next 7 days_, **is before**, **is after** or **is on** a date, or **anniversary within** (see below).                                                                                                                     |
| Text and everything else                   | **contains**, **does not contain**, **is** or **is not**, with suggestions from the values already in the column as you type.                                                                                                                                             |
| Lookup                                     | The same as the field it shows from the linked records — see below.                                                                                                                                                                                                       |

Every field also has **is empty** and **is not empty**.

A filter applies as soon as you choose — there's nothing to confirm. Select **Done**, press **Escape** or click anywhere else to close the panel. **Clear** removes the column's filter.

![The filter panel of the Status column: Waiting for reply is ticked, Done closes the panel](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/filter-popover.png)

1. Tick the values you want to see — here _Waiting for reply_. The table follows at once.
2. Select **Done** to close the panel.

### Lookup columns

A [lookup](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#show-values-of-the-linked-record) shows a value of the linked record, and it filters like that value. _Author country_ in a library's books looks up the author's _Country_, a choice field — so its filter is a list to tick, made of the countries your authors have. A lookup of a number offers **>** and **<**, a lookup of a date offers periods and anniversaries.

When a record links to several others, the lookup has several values. It then behaves like a multiple choice: **is any of** keeps the record when one of its values is ticked, **has all of** when all ticked values are among them, **is none of** when none is. A record without a linked record has no value, so **is empty** finds it.

Sorting by a lookup column works as well: by its first value.

You don't need the table to filter: the **funnel** in the toolbar lists every field, in every view. That's handy on a phone, where the table's columns are narrow.

## The filter bar

![The filter bar above the table: 2 of 14 records, the chip Status: Waiting for reply, the pin and Clear all](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/filter-bar.png)

1. A **funnel** on the column shows it is filtered.
2. Each filter is a **chip**. Select it to change it, **×** to remove it.
3. The **pin** keeps the filter for next time (see [Keep a filter](#keep-a-filter)).

While a filter is active, a bar above the records shows:

- **how many records you see**, such as _2 of 14 records_,
- **one chip per filter**, such as _Status: Waiting for reply_ or _Fee > 500_. Select a chip to change that filter, or its **×** to remove it,
- **Match all** or **Match any**, once there are two filters or more. _Match all_ keeps the records that pass every filter (the default), _Match any_ the records that pass at least one,
- the **pin** (see below) and **Clear all**.

The toolbar's funnel shows how many filters are active, and the count next to the database's name reads _2 / 14_. So records hidden by a filter never look lost.

### Fold the bar

A long filter can take up much of a small screen. Select the **arrow** at the end of the bar, or tap the line with the count, to fold the bar to one line: _6 of 16 records · 3 conditions_. Select it again to see the chips. On a phone the bar starts folded; once you fold or unfold it, every database keeps your choice on that device.

## Every view follows the filter

A filter belongs to the open database, not just to the table. In the [card](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/card.md) and [form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md) views, the record navigator steps only through the records that match — it reads _1 of 2_ with a small funnel — and so do the **←** and **→** keys. [Search](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/search-and-navigation.md) looks only in those records, too.

When no record matches, the card and form say so and offer **Clear filter**.

### Records you add or change

A record you add, duplicate or edit while filtering stays in view, even when it no longer matches — so it doesn't vanish while you work on it. In the table such a row is shaded. It goes away the next time you change the filter.

## Dates: periods and anniversaries

**is within** takes a period that moves with the calendar:

| Period                                   | Means                                    |
| ---------------------------------------- | ---------------------------------------- |
| _today_, _yesterday_, _tomorrow_         | That day.                                |
| _this week_, _last week_, _next week_    | Monday to Sunday.                        |
| _this month_, _last month_, _next month_ | The calendar month.                      |
| _this year_, _last year_, _next year_    | The calendar year.                       |
| _last 7 days_, _last 30 days_, …         | From 7 (or 30 …) days ago up to today.   |
| _next 7 days_, _next 30 days_, …         | From today up to 7 (or 30 …) days ahead. |

**anniversary within** looks at the day and month only and ignores the year — for birthdays, partnerships and renewals that come back every year. _Partner since_ anniversary within _this month_ shows the brands that started working with Mia in this month of some year. A date on 29 February counts on 28 February in other years.

A [date without a year](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md#dates-without-a-year), such as `--12-24`, is a day that comes back every year. **is within** _this month_ and **anniversary within** _this month_ both find it in December. It is never before or after a date with a year; among each other such days sort by month and day.

## Placeholders: this month, this day

Some databases keep day and month in columns of their own — a _Birth month_ of 12 and a _Birth day_ of 24. For those, a filter value can hold a placeholder that is replaced with today's date every time the filter runs:

| Placeholder                                    | Becomes on 9 December 2026 |
| ---------------------------------------------- | -------------------------- |
| `{today}`                                      | 2026-12-09                 |
| `{this day}`                                   | 9 — the day of the month   |
| `{this month}`, `{next month}`, `{last month}` | 12, 1, 11 — months 1 to 12 |
| `{this year}`                                  | 2026                       |
| `{this week}`                                  | 50 — the ISO week number   |

Type a placeholder as the value of a number or text filter: _Birth month_ **=** `{this month}`. In a text or choice column, a month placeholder on its own also matches the month's name: _December_, _Dec_ and _12_ all count, in English and in the language of Obsidian. Placeholders work in the `where` of [dashboard widgets](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md) as well. Date filters in the table use a date picker, so there you choose a period such as _today_ instead.

## Keep a filter

A filter is temporary: it lasts as long as the tab is open. To keep it, select the **pin** in the filter bar. The filter is then stored with the database's [configuration](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md) and applies whenever the database opens — on every device the file syncs to. The bar shows _Pinned_.

- **Unpin** with the same button: the filter stays for now, but the database opens without it next time.
- **Clear all** hides a pinned filter for now. The toolbar's funnel offers _Restore pinned filter_ to bring it back.
- Change a pinned filter, then pin again to keep the new one.

A [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md#segments-and-filters) keeps its own filter instead: while it's selected, the filter bar shows the segment's name and has no pin. The pinned filter belongs to _All records_.

Pinning writes the configuration line, like any change to the fields or the form layout. With **Store the configuration in the CSV** turned off in the [settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md), a database without that line keeps a pinned filter only until you close it.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md"><b>Table views</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md"><b>Form view</b></a></td>
</tr></table>

<!-- /guide:footer -->
