<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · **[Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md)** · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) › **Install CSV Dashboard**

<!-- /guide:header -->

# Install CSV Dashboard

CSV Dashboard runs on Windows, macOS, Linux, iPhone, iPad and Android. It needs Obsidian 1.7.2 or later. It works offline and needs no account.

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

## What changes after installing

- **CSV files show up in the file explorer.** Obsidian normally hides them. Now every `.csv` file is listed like a note, and opens as a database.
- **CSV files get a menu.** Right-click one (long-press on a phone) for _Open as cards_, _Open as table_, _Open as form_, _Configure fields_, _Create dashboard_ and _Export clean CSV_.
- **Folders get a "New database" item** in their right-click menu. Folders that hold CSV files also get _Create dashboard_.
- **Notes with `csv-dashboard: true`** in their properties open as dashboards. You can turn this off in [Settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md).
- **Two icons in the ribbon** on the left open the overviews of all your [databases and dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/overviews.md).
- **A "What's new" note** greets you after installing and after each update, with the latest features and links into this guide. Open it again any time with the command _Show what's new_.
- **New commands** appear in the command palette, all starting with _CSV Dashboard_. See [Commands and shortcuts](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/commands.md).

Nothing in your vault is changed just by installing. CSV Dashboard only writes to a CSV file when you save a record or its configuration (see [Your data stays a CSV](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/csv-storage.md)).

Next: [open your first database](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md"><b>Getting started</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/first-database.md"><b>Your first database</b></a></td>
</tr></table>

<!-- /guide:footer -->
