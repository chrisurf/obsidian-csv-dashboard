<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · **[Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md)** · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) › **The sample CRM**

<!-- /guide:header -->

# The sample CRM

The fastest way to see what CSV Dashboard can do is a small, ready-made CRM. All names, companies, emails and phone numbers in it are made up.

## What's inside

The folder **Sample CRM** holds four databases that are linked to each other, and a dashboard:

| File            | What it holds                                                          |
| --------------- | ---------------------------------------------------------------------- |
| `Customers.csv` | Ten people with company, email, phone, status, revenue, rating, photo. |
| `Products.csv`  | Six products with price and image.                                     |
| `Orders.csv`    | Twelve orders, each linked to a customer and a product.                |
| `Support.csv`   | Ten support tickets, each linked to a customer.                        |
| `Dashboard.md`  | A dashboard with tiles, numbers, charts and a list of latest orders.   |

## Get it

The vault is part of the repository, in [`test/vaults/crm`](https://github.com/chrisurf/obsidian-csv-dashboard/tree/main/test/vaults/crm).

1. Download the repository from GitHub (**Code → Download ZIP**) and unpack it.
2. Either open the folder `test/vaults/crm` as a vault in Obsidian (**Open folder as vault**) and install CSV Dashboard there, or copy the folder **Sample CRM** into your own vault.

## Things to try

- Open **Dashboard.md**. Click a database tile, a row in _Latest orders_ or the **+** on a tile.
- Open **Customers.csv** as a card and scroll down: the orders and tickets of that customer are listed under the fields. Customer 7 has a broken photo link on purpose, to show the [File not found](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md) placeholder.
- Open **Support.csv** as a table: the customer column shows linked names, not IDs.
- Type an invalid email into a customer's form and see the message under the field.
- Select **Configure fields** and look at how _Annual revenue_ or _Status_ are set up.
- Open **Dashboard.md** as a note (the file icon at the top) to see the Markdown behind the dashboard.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md"><b>Your first database</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md"><b>Views</b></a></td>
</tr></table>

<!-- /guide:footer -->
