<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · **[Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md)** · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) › **The sample vault: Mia's Kitchen**

<!-- /guide:header -->

# The sample vault: Mia's Kitchen

The fastest way to see what CSV Dashboard can do is a small, ready-made vault. Meet _Mia's Kitchen_: Mia is a food creator who cooks recipe reels for brands. She works alone, and keeps her whole business in four CSV files and one dashboard. Mia, the brands, the people, emails and phone numbers are all made up.

The vault has three folders, each showing a different way to use CSV Dashboard:

| Folder            | What it shows                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mia's Kitchen** | A small business: four linked lists and three dashboards. This page.                                                                                                                                    |
| **Home Library**  | An everyday list: books and their authors. Walked through step by step in [Example: a home library](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/home-library.md). |
| **Cooking Class** | One list that links to itself: lessons that need other lessons first. [See below](#cooking-class-one-list-that-links-to-itself).                                                                        |

## What's inside

The folder **Mia's Kitchen** holds four databases that are linked to each other, and a dashboard:

| File                 | What it holds                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Brands.csv`         | Who pays: ten brands, with logo, contact person, email, phone, category, status (_Lead_, _Active partner_, _Past partner_), partner since, rating, website and notes.          |
| `Packages.csv`       | What Mia sells: seven packages such as _Recipe Reel_, _Story Set_ or _Seasonal Bundle_, with cover image, format, platforms, price, delivery days, active and what's included. |
| `Collaborations.csv` | Who booked what: sixteen deals. Each links a brand to a package and has a status, shoot date, post date, fee, paid, views, likes, post link, preview and discount code.        |
| `Messages.csv`       | Everyday questions from brands: fourteen messages, each linked to a brand and often to a collaboration, with channel, status and the dates it was received and answered.       |
| `Dashboard.md`       | Earnings, open messages and the next posts at a glance.                                                                                                                        |
| `Deal pipeline.md`   | Every deal on a board from _Requested_ to _Posted_, with a search, filter buttons and the messages still to answer.                                                            |
| `Network.md`         | Brands, packages, deals and messages as a graph: who booked what, and everything around one brand.                                                                             |

![Mia's dashboard: a tile per database, earnings, payments, new messages and the goal for the year](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard.png)

A few of the messages: _Could you try our new oat drink?_, _When will the pasta reel go live?_, _Can we share your photos on our website?_, _Do you also do TikTok?_, _Our invoice address has changed_.

### How the databases link

- A **collaboration** points to one **brand** and one **package**: _One-pan summer pasta_ is Nonna Rosa Pasta booking a TikTok Cook-Along.
- A **message** points to a **brand** and, when it is about a deal, to a **collaboration**.

The links work both ways. Open a brand and its card lists all of its collaborations and messages underneath. Open a package and you see every collaboration that booked it. Open a collaboration and you see the messages about it. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

The sample CSV files don't contain any configuration yet. CSV Dashboard works out the field types and the links by itself when you open them; see [Automatic detection](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md).

All six dashboards of the vault are explained in [Example dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/examples.md).

### Cooking Class: one list that links to itself

Next to Mia's Kitchen, the folder **Cooking Class** holds a home cooking course: thirteen lessons in four chapters, in one file, `Lessons.csv`. Some lessons need others first — _Fresh pasta_ requires _Bread dough_, _Lasagne_ requires _Fresh pasta_, _Tomato sauce_ and _Béchamel_. That's a [relation within the same database](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#link-records-of-the-same-database).

- A lesson's card shows what it requires, what it is _Needed for_, and a small **Flow** of the lessons around it.
- The segment _Course order_ sorts the table by chapter, then by number; _Progress board_ shows the lessons as a [board](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md#show-the-table-as-a-board) by status.
- Its **Dashboard.md** has a [search field](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#search--find-records-on-the-dashboard), the course plan grouped by chapter, a progress board you can drag cards on, and the [learning path](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#flow--the-way-along-dependencies) as a flow.

## Get it

The vault is part of the repository, in [`test/vaults/sample`](https://github.com/chrisurf/obsidian-csv-dashboard/tree/main/test/vaults/sample).

### The quickest way: `make demo`

If you have Git, Node.js and `make` (macOS and Linux have it), run this in the repository folder:

```
make demo
```

It builds the plugin and opens a throw-away copy of the sample vault in a sandboxed Obsidian, with CSV Dashboard already installed. The first run downloads Obsidian into the folder `.obsidian-cache/`. The sandbox has its own settings: your own Obsidian, its list of vaults and your vaults are not touched, and your changes are thrown away when you close it.

Two more targets are handy:

- `make sandbox` opens a demo vault in the folder `.demo-vault/` that keeps your changes. `make reset-sandbox` starts it fresh.
- `make dev` is like `make demo`, but rebuilds and reloads the plugin whenever the code changes.

### Without the command line

1. Download the repository from GitHub (**Code → Download ZIP**) and unpack it.
2. Either open the folder `test/vaults/sample` as a vault in Obsidian (**Open folder as vault**) and install CSV Dashboard there, or copy the folder **Mia's Kitchen** into your own vault.

## Things to try

Start with **Welcome.md**, then open the **Mia's Kitchen** folder.

1. **Open the dashboard.** Open **Dashboard.md**. You see a tile for every database, what Mia earned in 2026 (€3,450.00), what is still waiting for payment (€1,900.00), the 4 new messages, her goal for the year (69 % of €5,000), a donut of the collaborations by status, a bar chart of earnings by brand and lists of the next posts and the latest messages. Click a tile, a row in a list, or the **+** on a tile.
2. **Open a brand as a card.** Open **Brands.csv** and look at _Bloom Oat Drinks_: logo, contact Hannah Brooks, the chips _Drinks_ and _Active partner_, five stars. Scroll down: its three collaborations and three messages are listed under the fields. Select one to open it.
3. **Add a linked record.** On the card of _Little Green Grocer_, select **+** next to _Messages_. A new message opens with the brand already filled in.
4. **See who booked what.** Open **Collaborations.csv** as a table. The _Brand_ and _Package_ columns show names as chips, not IDs. Click a chip to open that brand or package. Click the _Post date_ header to sort.
5. **Open a package.** Open **Packages.csv** and step to _Recipe Reel_: four collaborations booked it. _Live Cooking Class_ shows _Nothing linked yet_.
6. **Spot the special cases.** Brand 6, _Sunny Spice Market_, points to a logo file that doesn't exist, to show the [File not found](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md) placeholder. Brand 9, _Fresh Fold Wraps_, has no logo, so its card shows the initials _FW_.
7. **Make a mistake on purpose.** In the form of _Copper Pan Cookware_, type something invalid into _Email_ and leave the field: a message appears under it, and nothing is saved.
8. **Search.** In **Brands.csv**, press **Ctrl+F** (**Cmd+F** on a Mac) and type _green_.
9. **Look under the hood.** Select **Configure fields** in **Collaborations.csv** and see how _Fee_ (currency) or _Status_ (a choice with colors) are set up.
10. **Read the Markdown.** Open **Dashboard.md** as a note (the file icon at the top) to see the plain text behind the dashboard. Change a number, such as the goal, and switch back.

Everything you change in a `make demo` vault is thrown away. In your own copy, your changes are saved into the CSV files like any other edit.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md"><b>Your first database</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/home-library.md"><b>Example: a home library</b></a></td>
</tr></table>

<!-- /guide:footer -->
