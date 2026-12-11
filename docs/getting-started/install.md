<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · **[Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md)** · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) › **Install CSV Dashboard**

<!-- /guide:header -->

# Install CSV Dashboard

CSV Dashboard runs on Windows, macOS, Linux, iPhone, iPad and Android. It needs Obsidian 1.8.7 or later. It works offline and needs no account.

## Install from Obsidian

1. Open **Settings → Community plugins**. If you haven't used community plugins yet, select **Turn on community plugins**.
2. Select **Browse**, search for **CSV Dashboard** and select **Install**.
3. Select **Enable**.

## Install by hand

If you want a version that isn't in the plugin list yet:

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/chrisurf/obsidian-csv-dashboard/releases).
2. Put them into the folder `.obsidian/plugins/csv-dashboard/` inside your vault (create the folder if it doesn't exist).
3. Restart Obsidian, then enable **CSV Dashboard** under **Settings → Community plugins**.

If you build the plugin from the source code, `make install VAULT=~/path/to/vault` copies the build into a vault of yours. Reload Obsidian afterwards.

## What you see after installing

![The file explorer with CSV files, the right-click menu of a CSV and three new ribbon icons](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/start-explorer.png)

1. **Your CSV files show up in the file explorer.** Obsidian normally hides them. Click one and it opens as a database.
2. **Right-click a CSV** (long-press on a phone) to open it as cards, table or form, to set up its fields, to create a dashboard or to export a clean copy. Right-click a folder for **New database**.
3. **Three new icons in the ribbon** open the overviews of all your [databases, dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/overviews.md) and [segments](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/segments.md).

A few more things:

- **Notes with `csv-dashboard: true`** in their properties open as [dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/overview.md). You can turn this off in [Settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md).
- **"What's new"** greets you after installing and after each update. Open it again with the command _Show what's new_.
- **All commands** start with _CSV Dashboard_ in the command palette. See [Commands and shortcuts](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/commands.md).

Installing changes nothing in your vault. CSV Dashboard only writes to a CSV file when you save a record or its settings (see [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md)).

Next: [open your first database](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md"><b>Getting started</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md"><b>Your first database</b></a></td>
</tr></table>

<!-- /guide:footer -->
