# CSV Dashboard for Obsidian 🗂️

![CSV Dashboard — CSV files as small databases in Obsidian](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/assets/hero.png)

**Your records, right next to your notes.** CSV Dashboard turns the CSV files in your vault into small databases: browse them as cards, scan them in a table, enter them in a form that checks what you type, link them to each other and sum them up on a dashboard written in plain Markdown. Enough to run a simple CRM, a product catalog or a ticket list — without leaving Obsidian, and without your data ever leaving a CSV file.

**[📖 Read the User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md)** · **[⚡ Get started in 5 minutes](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/install.md)** · **[🆘 Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/troubleshooting.md)**

<p align="center">
  <a href="https://www.buymeacoffee.com/chrisurf" target="_blank">
    <img src="https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/assets/buymeacoffee.png" alt="Buy me a coffee" height="48">
  </a>
</p>

## What you can do with it

- 🤝 **Run a small CRM.** Customers, orders and support tickets in three linked files. Open a customer and see their orders and tickets on the same card.
- 📦 **Keep a product catalog or inventory.** Prices in your currency, stock levels, product photos and a unique SKU that can't be entered twice.
- 🎫 **Track support tickets or tasks.** Status and priority as colored chips, opened and closed dates, and a dashboard with what's still open.
- 📚 **Catalog your collections.** Books, records, plants or recipes, with covers, ratings and tags.
- 📇 **Carry your contacts.** Look up a phone number on your phone and call it with one tap, or add someone new while you're still talking.
- 📊 **See the big picture.** A dashboard note with record counts, revenue, charts and the latest entries, always up to date.

## How it works

1. **Open a CSV** — any CSV in your vault opens as a database. CSV Dashboard recognizes emails, dates, amounts, choices and links to other files on its own. Or start from a template. [Your first database →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md)
2. **Shape it** — give each field its type, format and rules, and arrange the form in sections.
3. **Use it** — read cards, edit in the table or the form, search everything, and build a dashboard.

![A customer as a card, with photo, formatted fields and status chip](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card.png)

## Highlights

**Three views of every record.** A calm, read-only **card** with pictures and media, a **table** to sort and edit in place, and a **form** for quick entry. [Views →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)

**22 field types.** Text, long text, numbers, currency, percent, dates and times, email, phone, URL, yes/no, choice with colors, tags, star ratings, images, audio, video, files, relations and IDs. [Field types →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md)

**Checked while you type.** Required, unique, minimum and maximum, patterns — with plain-language messages under the field. Invalid values never reach the file. [Validation and formats →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md)

**Linked databases.** A ticket stores its customer's ID; CSV Dashboard shows the name, lets you pick the customer from a searchable list, and lists the tickets on the customer's card. [Relations →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md)

**A form you arrange.** Drag fields into sections, set their width, hide what you don't need. The card follows the same layout, and on phones it becomes one tidy column. [Form layout →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md)

<p align="center">
  <img src="https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/mobile-card.png" alt="A customer card on an iPhone" width="280">
  &nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/mobile-form.png" alt="A customer form on an iPhone" width="280">
</p>

**Search everything.** Every field, accent-insensitive, with suggestions as you type and a match count. [Search and navigation →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/search-and-navigation.md)

**Desktop and mobile.** Windows, macOS, Linux, iPhone, iPad and Android, in light and dark themes. [On mobile →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/mobile.md)

**Private by design.** Everything stays in your vault. No account, no server, no tracking.

## Dashboards in plain Markdown

A note with `csv-dashboard: true` in its properties becomes a dashboard. A table of CSV files becomes tiles; callouts become numbers, charts, lists and progress bars:

```markdown
---
csv-dashboard: true
---

| Database  | File              | Open as | Icon  |
| --------- | ----------------- | ------- | ----- |
| Customers | [[Customers.csv]] | card    | users |

> [!metric] Open tickets
>
> - source: [[Support.csv]]
> - value: count
> - where: Status != Closed

> [!chart] Tickets by status
>
> - source: [[Support.csv]]
> - type: donut
> - group: Status
```

![The dashboard of the sample CRM](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard.png)

In Obsidian's normal view, the same note stays a readable note. Or let CSV Dashboard write a starter dashboard for a folder with one click. [Dashboards →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/overview.md)

## Your data stays a CSV

Every database is an ordinary CSV file that any spreadsheet or script can read. CSV Dashboard stores its configuration — field types, formats, rules, layout, relations — in **one line at the top of the same file**, starting with `#csv-dashboard:v1:`. That way the database travels with the file when you copy or sync it.

To be upfront about it: plain text can't truly hide anything. The line is encoded without commas or quotes, so spreadsheets show it as a single cell in the first row, and tools that skip `#` comment lines ignore it. CSV Dashboard hides it and keeps your delimiter, line endings and values exactly as they are. When you need the pure CSV, **Export clean CSV** writes a copy without the line. [Your data stays a CSV →](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md)

## Get started

1. In Obsidian, open **Settings → Community plugins → Browse**, search for **CSV Dashboard**, install and enable it.
2. Click a CSV file in the file explorer — or right-click a folder and select **New database**.
3. Switch between **Card**, **Table** and **Form** at the top, and add a record with **+**.

Want to look around first? The [sample CRM](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md) has made-up customers, products, orders, tickets and a dashboard, ready to click through. The [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) covers every feature with pictures.

## Help and feedback

- [Troubleshooting](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/troubleshooting.md) and [FAQ](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/faq.md)
- Found a bug or have an idea? [Open an issue](https://github.com/chrisurf/obsidian-csv-dashboard/issues).

## Support

CSV Dashboard is free and open source, built and maintained in my spare time. If it keeps your records in order, you can support its development with a coffee — it's genuinely appreciated. ☕

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-chrisurf-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/chrisurf)
