<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Card view**

<!-- /guide:header -->

# Card view

The card view shows one record at a time as a clean, read-only profile — the easiest way to read about a brand, a package or a message.

![The brand Bloom Oat Drinks as a card: logo, contact Hannah Brooks, the chips Drinks and Active partner, and its fields](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card.png)

## The header

At the top of the card:

- **Image** — the picture of the record's image field, such as a brand's logo or a package's cover image.
- **Title** — for example the brand's name, _Bloom Oat Drinks_.
- **Subtitle** — for example the contact person, _Hannah Brooks_.
- **Chips** — the values of the record's choice fields, in their colors (here: _Drinks_ and _Active partner_). Choice fields appear only here, not again among the fields.

Which field is the title, the subtitle and the image is set in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry). A record without a picture — or a database without an image field — gets its initials on a colored background instead.

![Fresh Fold Wraps has no logo, so its card shows the initials FW](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-default-image.png)

## The fields

Below the header, the fields are grouped in the same sections and order as the form — arrange the [form layout](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md) and the card follows. Every value is shown in its format:

- emails, phone numbers and URLs are links you can click: write an email, call, open the website,
- dates, amounts and percentages are formatted for your language, such as _12 Mar 2025_ or _€650.00_,
- yes/no fields show ✓ _Yes_ or – _No_, ratings show stars,
- multiple choices show one chip per value, such as _Instagram_ and _TikTok_,
- long text is rendered as Markdown, so line breaks, lists and links work — and so is Markdown in a short text, such as `[[Welcome]]`: links to notes open the note (Ctrl/Cmd: in a new tab, hover for a preview). See [Links and Markdown in text](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md#links-and-markdown-in-text),
- [relation](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md) fields show the linked record's name as a chip. Select it to open that record,
- [images, audio and video](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md) take the full width and play right on the card. A link that points nowhere shows a clear **File not found** placeholder with the path, so you can fix it.

Empty fields are left out, so a card only shows what you know. Yes/no fields are always shown. To hide a field from cards altogether, turn off **Show on the card** in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#visibility).

![Sunny Spice Market points to a logo that doesn't exist: the card shows File not found and the path](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-missing-image.png)

## Records linking here

Under the fields, the card lists the records of other databases that link to this one — and of its own database, when it [links to itself](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#link-records-of-the-same-database). A brand's card lists its collaborations and its messages; a package's card lists the collaborations that booked it; a collaboration's card lists the messages about it. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

- Each list has the linked database's icon, its name and how many records link here, such as _Collaborations 2_. A relation can name this direction itself: the lessons a lesson is needed for show under _Needed for_.
- Each record shows its title, a date, its subtitle and an amount when it has them, and its status as a colored chip — for a collaboration: _Farmers' market salad · 16 Aug 2026 · €650.00_ and _Posted_.
- Select a record to open it as a card.
- Select **+** to create a new record that is already linked to this one. On the card of _Little Green Grocer_, **+** next to _Messages_ opens a new message with _Little Green Grocer_ filled in as the brand.
- Select the **link** icon next to **+** to link a record that already exists. See [Link an existing record](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#link-an-existing-record-from-the-card).
- Point at a record and select its **×** to unlink it (on a phone the **×** is always there). The record stays; only its link to this card is removed.
- A list with nothing in it says _Nothing linked yet_, and its **link** and **+** are still there.

Up to 50 linked records are listed per database. This only works when the database has an ID field.

![The card of Little Green Grocer, scrolled down: two collaborations and two messages, each list with a + button](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-related.png)

## Flow

When a database [links to itself](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#link-records-of-the-same-database) — lessons that require other lessons — the card shows a **Flow** for that field: the record outlined in the middle, what it builds on to the left and what builds on it to the right, two steps each way.

- Each box shows the record's title and its first choice field, such as its chapter, in that choice's color.
- Click a box to open that record.
- Drag the flow to move it; zoom with the buttons in its corner, with **Ctrl/Cmd + wheel** or with two fingers.
- Click the heading to fold the flow. It stays folded for that database (on this device).
- Records that require each other are marked with ⟳ and a red outline.

![The card of Bread dough in the Cooking Class: its flow goes from Seasoning to taste to Bread dough, then to Fresh pasta and Pizza night, then to Lasagne and Ravioli with sage butter; under it, Needed for lists Fresh pasta and Pizza night](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-flow.png)

The whole way, with a start and a depth of your choice, is the [flow widget](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#flow--the-way-along-dependencies) on a dashboard.

## Graph

At the bottom, the card shows a **Graph** of everything linked to the record — and what is linked to those — across all the databases next to it. On the card of _Bloom Oat Drinks_: the brand in the middle, its three collaborations and three messages around it, and the packages the collaborations booked.

- Each database has its own color; the legend names them. Click a legend entry to hide or show that database.
- Point at a dot to see its neighbours; click it to open that record.
- Drag dots or the background, zoom with the buttons, **Ctrl/Cmd + wheel** or two fingers.
- The graph shows when there are at least two records around. Click its heading to fold it; it stays folded for that database (on this device).

![The card of Bloom Oat Drinks with its graph: the brand in the middle, collaborations, messages and packages around it in their colors](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-graph.png)

A [graph widget](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#graph--who-is-linked-to-whom) on a dashboard shows the same for whole databases.

## Move between records

- The navigator at the bottom steps through the records: first, previous, _3 of 10_, next, last. The bar under it shows where you are. Select the number to type the record you want.
- The **←** and **→** keys do the same.
- Search finds a record by any value. See [Search and navigation](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/search-and-navigation.md).

## Edit a record

The card can't be edited — that keeps it calm to read. Select **Edit** at the end of the card, or switch to **Form** at the top.

## Delete a record

Select **Delete** next to **Edit** at the end of the card. The record is removed from the CSV file and the card shows the next one. Changed your mind? Select **Undo** in the notice or in the toolbar, and the record is back at its place. See [Undo changes](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/undo.md).

## An empty database

A database without records shows _No records yet_ and a button to add the first one.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md"><b>Views</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md"><b>Table view</b></a></td>
</tr></table>

<!-- /guide:footer -->
