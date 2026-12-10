<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · **[Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)**

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md) › **FAQ**

<!-- /guide:header -->

# FAQ

## Is CSV Dashboard free?

Yes. CSV Dashboard is free and open source. There is no account and no subscription.

## What can I use it for?

Anything you'd keep in a small spreadsheet and want to see more clearly: clients and bookings, offers and requests, a reading list, your collection. The [sample vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md) shows a one-person business — Mia's brands, packages, collaborations and messages — with a dashboard of her earnings.

## Where is my configuration stored?

In the CSV file itself, in one line at the top that starts with `#csv-dashboard:v1:`. It holds the field types, formats, rules, the form layout and the relations. CSV Dashboard hides it in every view. See [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md).

The plugin's own settings (default view, saving, formats) are in `.obsidian/plugins/csv-dashboard/data.json`, like for any plugin.

## Can I still open the CSV in Excel, Numbers or Google Sheets?

Yes. The file is a normal CSV. The configuration line shows up as one cell in the first row — leave it there and save as CSV, and CSV Dashboard keeps working. If you need the file without it, use **Export clean CSV**.

## What happens to my data if I uninstall CSV Dashboard?

Nothing. Your records stay in the CSV files, readable by any tool. Dashboards stay readable notes: the widgets become ordinary callouts and the database table an ordinary table.

## Does CSV Dashboard send my data anywhere?

No. Everything stays in your vault. CSV Dashboard makes no network requests of its own and has no account or tracking. The only things loaded from the internet are images, audio or video you link with a web address.

## Does it work on my phone?

Yes — on iPhone, iPad and Android, with every view, the field configurator and dashboards. See [On iPhone, iPad and Android](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/mobile.md).

## Does it work with Obsidian Sync, iCloud or Git?

Yes. A database is one CSV file with its configuration inside, so it syncs like any other file and looks the same on every device. As with any file, avoid editing the same CSV on two devices at the same time before they have synced.

## Can I link databases in different folders?

Yes. Automatic detection links databases in the same folder, so a project's databases are easiest kept together, like the _Mia's Kitchen_ folder. To link to a CSV in another folder, choose it as the **Linked database** of a relation in Configure fields — see [Databases in other folders](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#databases-in-other-folders). A dashboard, on the other hand, can show databases from anywhere in your vault — link them with their path, such as `[[Mia's Kitchen/Collaborations.csv]]`.

## Can one dashboard show several folders?

Yes. A dashboard is a note; its tiles and widgets can link any CSV in your vault. Put the path in the link when the database is in another folder.

## How many records can a database have?

There's no fixed limit. The table loads rows in chunks, so a few thousand records stay quick. Very large files (tens of megabytes) are better kept in a real database.

## Which CSV files work?

UTF-8 files with a header row and a comma, semicolon, tab or `|` as delimiter. Quoted values with commas and line breaks work. The delimiter, line endings and a byte order mark are kept when CSV Dashboard saves.

## Can I use Markdown notes as records?

Not in this version — CSV Dashboard works with CSV files only.

## Can a dashboard change my records?

No. A dashboard only reads. Click a tile, a widget or a list row to open the database, and edit there. The **+** on a tile opens a new, empty record in the form.

## Which languages are supported?

The interface is in English. Numbers, dates and currencies are shown in your language — Obsidian's, or the one you set under _Language for numbers and dates_. Detection understands common English and German column names and values (_Betrag_, _ja/nein_, _14.03.2024_).

## How can I support CSV Dashboard?

If CSV Dashboard makes your work easier, you can [buy the author a coffee](https://buymeacoffee.com/chrisurf). Ideas and bug reports are welcome as [GitHub issues](https://github.com/chrisurf/obsidian-csv-dashboard/issues).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/troubleshooting.md"><b>Troubleshooting</b></a></td>
<td></td>
</tr></table>

<!-- /guide:footer -->
