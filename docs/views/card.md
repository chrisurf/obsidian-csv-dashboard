<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Card view**

<!-- /guide:header -->

# Card view

The card view shows one record at a time as a clean, read-only profile — the easiest way to read a contact, a product or a ticket.

![A customer record in the card view](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card.png)

## The header

At the top of the card:

- **Image** — the picture of the record's image field, such as a photo or a product shot. A record without a picture gets its initials on a colored background.
- **Title** — for example the customer's name.
- **Subtitle** — for example the company.
- **Chips** — the values of choice fields, in their colors (here: _Customer_).

Which field is the title, the subtitle and the image is set in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry).

![A card without a photo shows the initials instead](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-default-image.png)

## The fields

Below the header, the fields are grouped in the same sections and order as the form — arrange the [form layout](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md) and the card follows. Every value is shown in its format:

- emails, phone numbers and URLs are links you can click,
- dates, amounts and percentages are formatted for your language,
- yes/no fields show ✓ _Yes_ or – _No_, ratings show stars,
- long text is rendered as Markdown,
- [images, audio and video](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md) are shown and play right on the card. A link that points nowhere shows a clear **File not found** placeholder with the path, so you can fix it.

![A broken photo link shows a File not found placeholder](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-missing-image.png)

## Records linking here

Under the fields, the card lists the records of other databases that link to this one — the orders and support tickets of a customer, for example. Each section shows how many there are; select a record to open it, or select **+** to create a new one that is already linked to this record. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

![The orders and support tickets of a customer, listed on its card](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-related.png)

## Move between records

- The navigator at the bottom steps through the records: first, previous, _3 of 10_, next, last. The bar under it shows where you are.
- The ← and → keys do the same.
- Search finds a record by any value. See [Search and navigation](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/search-and-navigation.md).

## Edit a record

The card can't be edited — that keeps it calm to read. Select **Edit** at the end of the card, or switch to **Form** at the top.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md"><b>Views</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md"><b>Table view</b></a></td>
</tr></table>

<!-- /guide:footer -->
