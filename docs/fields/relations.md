<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Relations**

<!-- /guide:header -->

# Relations

Relations link records across databases. They answer the question every small business has: **who booked what?**

In Mia's Kitchen, a brand books a package, and that booking is a collaboration. So each collaboration links to one **brand** and one **package**. A message from a brand links to the **brand** and, when it's about a deal, to the **collaboration**. On a brand's card you then see every collaboration it booked and every message it sent — and you pick the brand from a list when you add a new deal.

## How it works

- Databases that link to each other usually live in the **same folder** — `Brands.csv`, `Packages.csv`, `Collaborations.csv` and `Messages.csv` in _Mia's Kitchen_. A relation can also link to a CSV in **another folder** of the vault; see [Databases in other folders](#databases-in-other-folders).
- Each database has an **ID field**: a unique key for every record. Brands are numbered `1`, `2`, `3` …, collaborations `101`, `102`, `103` ….
- A **Relation** field stores only the ID of the linked record. CSV Dashboard looks it up and shows its name.
- A relation can link **several records**. The IDs are stored in one cell, separated by a comma and a space: `3, 5`.

Here are three collaborations as they are written in `Collaborations.csv`:

```csv
id,Title,Brand,Package,Status,…
101,Oat latte pancakes,1,1,Posted,…
103,Iced oat matcha,1,2,Posted,…
104,One-pan summer pasta,3,3,Posted,…
```

The _Brand_ `1` is _Bloom Oat Drinks_ in `Brands.csv`, and the _Package_ `1` is _Recipe Reel_ in `Packages.csv`. So _Oat latte pancakes_ is a recipe reel booked by Bloom Oat Drinks, and _One-pan summer pasta_ is a TikTok cook-along booked by Nonna Rosa Pasta.

The file stays small and readable for any other tool. And when a brand changes its name, you change it once in `Brands.csv` — every collaboration and message shows the new name right away.

## Set up a relation

Often you don't have to: a column named after a CSV in the same folder — _Brand_, _brand_id_ or _Brand ID_ next to _Brands.csv_ — whose values are all IDs of that file is detected as a relation automatically. See [Automatic detection](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md#relations-to-sibling-files).

To set one up by hand, open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md), add a field or select an existing one, and choose the type **Relation**. Then pick:

- **Linked database** — any CSV file of the vault, such as _Brands_, or **This database** to link records of the same list (see [below](#link-records-of-the-same-database)). Files in the same folder come first; files in other folders show their folder, such as _Authors — People_.
- **Link to several records** — off for one (the brand of a collaboration), on for many (say, all brands that share a joint campaign).
- **Shown field** — what the picker, the chips and the card show for a linked record. Leave it on **Title field** to show the brand's name, or pick another field, such as the _Contact person_.
- **Name of the other direction** — optional: the heading of this relation on the linked record's card, such as _Needed for_ for a field _Requires_. Empty, the card names the linking database.

If the linked database has no ID field yet, CSV Dashboard warns you and offers **Add ID column to …**, which adds an `id` column and numbers the records.

## Link records of the same database

Records often point to other records of the same list: a lesson requires another lesson, a task waits for another task, a person knows another person. You don't need a second table for that. Choose **This database** as the linked database.

In the sample vault's _Cooking Class_, the lessons have a relation _Requires_ to _Lessons_ itself, with several links: _Fresh pasta_ requires _Bread dough_, and _Lasagne_ requires _Fresh pasta_, _Tomato sauce_ and _Béchamel_.

- **The picker never offers the record itself.** A lesson can't require itself.
- **The other direction has its own section on the card.** _Fresh pasta_ shows its own field _Requires: Bread dough_, and further down a section _Needed for (2)_ with _Lasagne_ and _Ravioli with sage butter_ — named in **Name of the other direction**. Without a name, the section is called _Linked here as Requires_.
- **+ and the link icon** in that section work as with two databases: **+** starts a new lesson that requires this one, the link icon picks an existing one.
- **The card shows a [flow](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/card.md#flow)**: the lessons this one builds on and the ones that build on it, two steps each way. A [flow widget](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#flow--the-way-along-dependencies) shows the whole way on a dashboard.
- **Lookups, filters and dashboards** work as with any relation: a lookup _Requires chapter_ shows the chapter of the required lessons, `where: Requires = Knife skills` finds the lessons that need knife skills.
- **Circles are fine.** Two lessons that require each other don't make anything loop; the flow marks them.

## Databases in other folders

One table per kind of thing works best when every table can be reached from everywhere. Say your _Authors.csv_ lives in a folder _People_ and is also used by other notes, while _Books.csv_ is in _Home Library_. Give _Books_ a relation _Author_ and pick **Authors — People** as the linked database.

- The relation remembers the file by its place in the vault, `People/Authors.csv`. A database in the same folder is remembered by its file name only, `Authors.csv`, as before.
- Everything works the same as within a folder: the picker, the chips, the names on [dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md), and the card of an author lists the books that link to it.
- **Renaming or moving** a linked CSV in Obsidian keeps the relation working: CSV Dashboard updates the relation in every database that points to it, and in the moved database itself. Only the configuration line at the top of those files changes — never a record.
- **Set it up once by hand.** [Automatic detection](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md#databases-in-other-folders-are-not-detected) only looks in the same folder, so a column that points to another folder is not turned into a relation by itself. Change its type to **Relation** in **Configure fields** and choose the file — that's all, and it keeps working afterwards.

## IDs

- The ID field is chosen in the **Database** entry of [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry). No ID column yet? Select **Add ID column**.
- New records get the next ID automatically: the next number for numeric IDs (`117` after `116`), the next number with the same prefix for IDs like `C-0042`, and a short unique key otherwise.
- IDs should never change once other records link to them. That's why CSV Dashboard fills them in for you, keeps them read-only, and hides a detected ID field from the form and the card.
- If a cell holds an ID that doesn't exist in the linked database, the chip says so: _12 (not found)_.

## Link records in the form

A relation field shows the linked records as chips. Here a message is linked to the brand _Nonna Rosa Pasta_ and the collaboration _One-pan summer pasta_:

![The message "When will the pasta reel go live?" in the form, with Nonna Rosa Pasta and One-pan summer pasta as chips and a Change button](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-relation.png)

- Select **Link brand** (the button uses the record name of the linked database) to pick a record. Once a record is linked, the button says **Change**.
- For a relation with several records, the button stays **Link …** and adds one more each time.
- Select **×** on a chip to unlink, or select the chip's name to open that record.
- Select **New brand** to create a brand that doesn't exist yet. See [Create a linked record from the form](#create-a-linked-record-from-the-form).

### The picker

The picker lists the records of the linked database, for example _Search Collaborations…_. Every record shows its name — the relation's **Shown field**, or else the title — and its subtitle under it: _One-pan summer pasta_, _Posted_. The ID appears only when two records share a name and have no subtitle to tell them apart. Type to search: every field counts, accents don't matter and every word must match, so _pasta posted_ finds it. Records already linked to a multiple relation aren't offered again. When no record has exactly the name you typed, the last entry offers to create it: _Create “Golden Crumb Bakery”_.

The same picker opens from a relation cell in the [table](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md#edit-a-cell) and from the **link** icon on a card, so it works the same everywhere. For a relation with several records, **Shift-click** or **Shift+Enter** links a record and keeps the picker open for the next one; on a phone, turn on **Link several** at the bottom.

## Create a linked record from the form

You're entering a new collaboration and the brand isn't in _Brands_ yet. You don't have to leave the form:

1. Select **New brand** under the _Brand_ field — or type the name in the picker and select _Create “…”_.
2. A small form for a new brand opens, with the name you typed already filled in. Fill in what you know. Required fields and the rules of each field are checked as usual.
3. Select **Create brand**. The brand is saved in `Brands.csv` with the next ID and linked to the collaboration right away.

Your collaboration stays where it was, with everything you typed — saved or not. **Cancel** closes the small form without creating anything. The small form works the same on a phone.

The button is only there when the linked database has an ID field, because the link stores the new record's ID.

## Linked records in the table

In the table, relation columns show the linked records as chips with the icon of their database. Click one to open that record as a card.

![The Collaborations table with Brand and Package as linked chips, the status and the dates](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/table-relations.png)

## Linked records on the card — the other direction

A collaboration stores its brand. But the brand's card shows its collaborations too: under the fields, every database that links here gets a section with its records. That's where you see **who booked what**.

![The card of Little Green Grocer with Collaborations (2) — Farmers' market salad and Autumn grocery haul — and Messages (2)](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-related.png)

- Each section has the name and icon of the other database, with the number of linked records in a small badge — _Collaborations_ and _Messages_, two each. A relation with a **Name of the other direction** uses that name instead; a database that links here through two fields shows each with its field, such as _Books · Editor_.
- Each record shows its title, a date, its subtitle and an amount when it has them, and its status as a colored chip.
- Select a record to open it.
- _Nothing linked yet._ means no record links here so far.

The same works everywhere: a package's card lists the collaborations that booked it — _Recipe Reel_ shows _Oat latte pancakes_, _Farmers' market salad_, _Pumpkin gnocchi_ and _New Year brunch_. A collaboration's card lists the messages about it.

## Create a linked record with +

Each section on the card has a **+**. Select it to create a new record that is already linked to this one. On the card of _Little Green Grocer_, **+** next to _Collaborations_ opens a new collaboration with _Brand_ set to _Little Green Grocer_ — you only fill in the rest. **+** next to _Messages_ does the same for a new message.

The new record opens in the form as a draft: it's saved when it's valid, or when you select **Save**. See [The form](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md).

## Link an existing record from the card

Often you think from the brand's side: _which collaborations belong here?_ You don't have to open each collaboration to set its brand. Next to **+**, each section on the card has a **link** icon:

1. On the card of _Bloom Oat Drinks_, select the **link** icon next to _Collaborations_.
2. Type a few letters, such as _sunday_, and select _Sunday sourdough_.

That's it: _Sunday sourdough_ now lists _Bloom Oat Drinks_ as its brand.

- **The change is saved in the other database.** The relation field belongs to _Collaborations_, so the brand's ID is written into the _Brand_ of _Sunday sourdough_. _Brands.csv_ doesn't change.
- **Records already linked here aren't offered.** A record that is linked somewhere else says so: _Posted · Linked to Golden Crumb Bakery_.
- **A single link is never replaced silently.** _Brand_ holds one brand, so linking _Sunday sourdough_ asks first: _Link “Sunday sourdough” here instead?_ A relation with several links just gets one more.
- **Several in a row:** **Shift-click** or **Shift+Enter**, or **Link several** on a phone, keeps the search open.
- **Not there yet?** With nothing typed, the first entry is _New collaboration_; with a name typed and no exact match, the last one is _Create “…”_. Both open a small form with the name and the link filled in.

To unlink, point at a record in the section and select its **×**. Only the link is removed — the collaboration itself stays.

## Show values of the linked record

A **Lookup** field shows a value of the linked record next to your own fields: the country of a book's author, or the email address of the brand a collaboration belongs to. The value stays in one place — in _Authors_ or _Brands_ — and every lookup shows the current value. See [Lookup](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md#lookup).

Lookups work everywhere values are used: you can [filter the table](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md#lookup-columns) by _Author country_ with the funnel in its header, sort by it, and on a dashboard group a chart by it or write `where: Author country = Italy`. A lookup compares like the field it shows — a number as a number, a date as a date, a choice by its choices. Through a relation with several links it has several values and behaves like a multiple choice.

## Relations on dashboards

A [graph](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#graph--who-is-linked-to-whom) draws records and their links as dots and lines — many-to-many too, with a connections table such as _Collaborations_ shown as lines between brands and packages. Every card shows a [graph](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/card.md#graph) of what is linked around it.

[Charts and lists](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md) on a dashboard show the linked record's name, not its ID. The chart _Earnings by brand_ groups the collaborations by _Brand_ and lists _Nonna Rosa Pasta_, _Bloom Oat Drinks_ …, and the list _Next posts_ shows the brand and the package of each upcoming post. A relation that links several records counts once for each of them. [Lookups](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#lookups) let a widget group or filter by a value of the linked record, such as the author's country.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md"><b>Images, audio and video</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md"><b>Dashboards</b></a></td>
</tr></table>

<!-- /guide:footer -->
