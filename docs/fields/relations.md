<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Relations**

<!-- /guide:header -->

# Relations

Relations link records across databases: the customer of an order, the product of an order, the customer of a support ticket. You see a customer's orders and tickets on their card, and pick the customer from a list when you enter a ticket.

## How it works

- Databases that link to each other live in the **same folder** — for example `Customers.csv`, `Orders.csv` and `Support.csv` in _Sample CRM_.
- Each database has an **ID field**: a unique key for every record, such as `1`, `2`, `3`.
- A **Relation** field stores the ID of the linked record. In `Support.csv`, the column _Customer_ holds `2` — CSV Dashboard shows _Jonas Weber_.
- A relation can link **several records**. The IDs are stored in one cell, separated by a comma and a space: `3, 5`.

The file stays simple and readable for any other tool, while CSV Dashboard shows names instead of numbers.

## Set up a relation

Often you don't have to: a column named after a CSV in the same folder — _Customer_ or _customer_id_ next to _Customers.csv_ — whose values are all IDs of that file is detected as a relation automatically.

To set one up by hand, open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md), add a field or select an existing one, and choose the type **Relation**. Then pick:

- **Linked database** — a CSV file in the same folder.
- **Shown field** — what the picker and the card show for a linked record. Empty: the linked database's title field.
- **Link to several records** — on for many (the products of a quote), off for one (the customer of a ticket).

If the linked database has no ID field yet, CSV Dashboard warns you and offers to add an `id` column to it.

## IDs

- The ID field is chosen in the **Database** entry of [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry). No ID column yet? Select **Add ID column**.
- New records get the next ID automatically: the next number for numeric IDs, the next number with the same prefix for IDs like `C-0042`, and a short unique key otherwise.
- IDs should never change once other records link to them. That's why CSV Dashboard fills them in for you, and a detected ID field is hidden from the form and the card.

## Link records in the form

A relation field shows the linked records as chips. Select **Link record** (or **Change**) to open a picker that searches the linked database by every field; select **×** on a chip to unlink.

![A support ticket linked to a customer, with the Change button](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-relation.png)

## Linked records in the table and on the card

In the table, relation columns show the linked records as chips. Click one to open that record.

![Support tickets with the linked customer as a chip](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/table-relations.png)

On the card, the other direction is shown too: under the fields, every database that links here gets a section with its records — the orders and tickets of this customer. Select a record to open it, or **+** to create a new one that is already linked to this record.

![The orders and tickets of a customer, listed on its card](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-related.png)

## Relations on dashboards

[Charts and lists](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md) on a dashboard show the linked record's name, not its ID — _Revenue by customer_ lists names.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md"><b>Images, audio and video</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md"><b>Dashboards</b></a></td>
</tr></table>

<!-- /guide:footer -->
