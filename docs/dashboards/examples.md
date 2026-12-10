<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · **[Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md)** · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) › **Example dashboards**

<!-- /guide:header -->

# Example dashboards

The [sample vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md) has six dashboards, each made for a different job: an overview of a small business, a sales pipeline, a map of who works with whom, a home library, a reading room to look things up in, and a course plan. This page walks through them — what each one is for, which widgets make it, and what to click. Open any of them as a note (the file icon at the top) to copy what you like.

All names, brands and books are made up.

## Mia's Kitchen — the overview

**File:** `Mia's Kitchen/Dashboard.md` · **For:** seeing at a glance how the business is doing.

- **Database tiles** open each list with one click, as cards or as a table.
- **Numbers** — earned this year, waiting for payment, new messages — and a **progress bar** toward the year's goal.
- A **donut** of the collaborations by status and **bars** of the earnings by brand.
- **Lists** of the next posts and the latest messages.
- A **filter** of the brand categories: click _Drinks_ and every number, chart and list shows only what belongs to drink brands — through the relations, so the collaborations and messages follow too.

![The Mia's Kitchen dashboard: database tiles, numbers, the goal and charts](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard.png)

## Deal pipeline — work through the deals

**File:** `Mia's Kitchen/Deal pipeline.md` · **For:** moving deals from the first request to the paid invoice.

- A **search** over the collaborations and the messages at the top, with `filter: on`: type _oat_ and the whole page shows only the oat deals and messages.
- **Filter buttons** for the status, the brand category and _Paid_ — combine them freely.
- Three **numbers**: deals, booked, waiting for payment.
- A **board** of the collaborations by status, in the order the work runs (`order: Requested, Confirmed, In production, Posted`). Drag a card to the next column when a deal moves on; **Undo** takes it back.
- A **grouped list** of the deals per brand, newest first, three per brand.
- A **chart** of the fees per package, and the **messages still to answer, grouped by channel** — oldest first, so nothing waits too long.

![The Deal pipeline: filter buttons, numbers and the board from Requested to Posted](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-pipeline.png)

```markdown
> [!board] Pipeline
>
> - source: [[Collaborations.csv]]
> - group: Status
> - order: Requested, Confirmed, In production, Posted
> - sort: Post date asc
> - show: Brand, Fee, Post date
```

## Who works with whom — the network

**File:** `Mia's Kitchen/Network.md` · **For:** seeing the relations instead of reading them.

- **Brands and the packages they booked** — a [graph](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#graph--who-is-linked-to-whom) with `via: [[Collaborations.csv]]`: the collaborations become lines, so you see the many-to-many at once. _Recipe Reel_ sits in the middle of the busiest group.
- **Everything around Bloom Oat Drinks** — `start` and `depth: 2`: the brand, its deals, their packages and its messages, like Obsidian's local graph.
- **The whole business** — every record of all four lists. Point at a dot to see its neighbours; zoom in to read the names.
- A **filter** of the brand categories fades the brands that don't match.

![Brands and packages joined by their collaborations](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-graph.png)

## Home Library — the reading year

**File:** `Home Library/Dashboard.md` · **For:** an everyday list, kept simple.

Numbers for the books and pages read this year and what you are reading right now, a **progress bar** for the reading challenge, a **donut** of the genres, **bars** of the formats and two **lists**: what's up next and the favourites. A good start for any collection — records, plants, recipes.

## Reading room — look things up

**File:** `Home Library/Reading room.md` · **For:** a dashboard as a reference you search and browse.

- A **search** over the books _and_ the authors: names, notes, tags, linked authors. With `filter: on` the rest of the page follows.
- **Filter buttons** for genre and format.
- A **board** of the books by status — _Want to read_, _Reading_, _Read_ — best rated first.
- **The best of each genre**, as a grouped list sorted by rating, then by length.
- A **donut** of what was read by genre, and a **graph** of the authors and their books.

![The Reading room: the search, genre and format buttons and the numbers](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-reading-room.png)

## Cooking Class — a course plan

**File:** `Cooking Class/Dashboard.md` · **For:** steps that build on each other — lessons, project tasks, recipes with preparations.

- One database, `Lessons.csv`, with a [relation to itself](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#link-records-of-the-same-database): _Requires_.
- A **search** for any lesson, **filters** for status and chapter, **numbers** for lessons done and minutes to go.
- The **course plan** grouped by chapter, a **progress board** and two **flows**: the whole learning path, and the lessons before and after the lasagne.
- A **graph** of how the lessons connect.

## Ideas for your own

Every dashboard above is a plain note. Start from the one closest to your job and change the sources and fields:

| You want to …                        | Widgets that help                                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Know how you're doing this month     | `metric` with `where: Date in this month`, `progress` with a `goal`, a `chart` by month or category |
| Work through things in stages        | `board` with `group: Status` and `order:`, `filter` buttons, a `list` of what's overdue             |
| Find anything quickly                | `search` over several databases with `filter: on`                                                   |
| Plan steps that depend on each other | a relation to the same database, then `flow` (the order) and `graph` (the connections)              |
| See who is connected to whom         | `graph` over several databases, `via:` for a connections table, `start:` for one record             |
| Compare groups                       | a `list` with `group:` and `sort:` in steps, a `chart` with `group:`                                |
| Show only what matters to one person | `filter` buttons with `default:`, or a `segment` per person                                         |

Some everyday examples:

- **A club** — members, fees and events: a board of the fees by _Paid_, a graph of who comes to which event, a search for members.
- **A garden** — plants, beds and tasks: tasks grouped by month, a flow of what has to happen before planting out, a filter by bed.
- **A small shop** — products, orders and customers: numbers for this month, a board of the orders by stage, a graph of customers and products via the orders.
- **Studying** — topics that build on each other: a flow per subject, a list grouped by exam, a search through your notes.
- **Family and friends** — birthdays, gift ideas and who knows whom: a list of the next birthdays, a graph of the people.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md"><b>Widget reference</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/clickable-filters.md"><b>Clickable filters</b></a></td>
</tr></table>

<!-- /guide:footer -->
