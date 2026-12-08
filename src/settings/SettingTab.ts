import { App, PluginSettingTab, Setting, setIcon } from "obsidian";
import type CsvDashboardPlugin from "../plugin";
import { DISPLAY_DATE_FORMATS, formatDate, today } from "../schema/dates";
import { ViewMode } from "../schema/types";

const CURRENCIES = [
  "EUR",
  "USD",
  "GBP",
  "CHF",
  "JPY",
  "CAD",
  "AUD",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
  "CZK",
  "INR",
  "CNY",
  "BRL",
];

export class CsvDashboardSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private plugin: CsvDashboardPlugin,
  ) {
    super(app, plugin);
  }

  display(): void {
    this.build();
  }

  private build(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("csvd-settings");
    const s = this.plugin.settings;
    const save = () => void this.plugin.saveSettings();

    new Setting(containerEl).setName("Views").setHeading();
    new Setting(containerEl)
      .setName("Open databases as")
      .setDesc(
        "The view a CSV file shows first. You can switch at any time at the top of the view.",
      )
      .addDropdown((d) =>
        d
          .addOptions({
            card: "Cards — read and browse",
            table: "Table — overview and quick edits",
            form: "Form — enter and edit",
          })
          .setValue(s.defaultView)
          .onChange((v) => {
            s.defaultView = v as ViewMode;
            save();
          }),
      );
    new Setting(containerEl)
      .setName("Open dashboards as dashboards")
      .setDesc(
        "Notes marked as a dashboard in their properties open as a dashboard. Off: they open as normal notes, and you switch from the tab's menu.",
      )
      .addToggle((t) =>
        t.setValue(s.openDashboards).onChange((v) => {
          s.openDashboards = v;
          save();
        }),
      );

    new Setting(containerEl).setName("Saving").setHeading();
    new Setting(containerEl)
      .setName("Save automatically")
      .setDesc(
        "Every valid change is written to the CSV right away. Off: the form shows save and discard buttons, and checks the whole record before saving.",
      )
      .addToggle((t) =>
        t.setValue(s.autoSave).onChange((v) => {
          s.autoSave = v;
          save();
        }),
      );
    new Setting(containerEl)
      .setName("Store the configuration in the CSV")
      .setDesc(
        "When a database is saved, its field types, layout and relations are written into one line at the top of the file, so they travel with it.",
      )
      .addToggle((t) =>
        t.setValue(s.storeSchemaOnSave).onChange((v) => {
          s.storeSchemaOnSave = v;
          save();
        }),
      );
    new Setting(containerEl)
      .setName("Configure all CSV files automatically")
      .setDesc(
        "On start, write the detected configuration into every CSV that has none yet. Leave this off if other tools read your CSV files.",
      )
      .addToggle((t) =>
        t.setValue(s.autoStoreSchemaInAllFiles).onChange((v) => {
          s.autoStoreSchemaInAllFiles = v;
          save();
          if (v) void this.plugin.storeSchemaInAllFiles(true).then(() => this.build());
        }),
      );

    new Setting(containerEl).setName("Formats").setHeading();
    new Setting(containerEl)
      .setName("Language for numbers and dates")
      .setDesc("A locale code for your language and region. Empty: Obsidian's language.")
      .addText((t) =>
        t
          .setPlaceholder("Obsidian's language")
          .setValue(s.locale)
          .onChange((v) => {
            s.locale = v.trim();
            save();
          }),
      );
    new Setting(containerEl)
      .setName("Currency")
      .setDesc("Used for currency fields that don't name their own.")
      .addDropdown((d) => {
        for (const c of CURRENCIES) d.addOption(c, c);
        if (!CURRENCIES.includes(s.currency)) d.addOption(s.currency, s.currency);
        d.setValue(s.currency).onChange((v) => {
          s.currency = v;
          save();
        });
      });
    const sample = today();
    new Setting(containerEl)
      .setName("Date display")
      .setDesc(
        "How dates are shown when a field has no format of its own. The file keeps its own format.",
      )
      .addDropdown((d) => {
        const locale = this.plugin.formatContext().locale;
        for (const f of DISPLAY_DATE_FORMATS) d.addOption(f, formatDate(sample, f, locale));
        if (!DISPLAY_DATE_FORMATS.includes(s.dateDisplay))
          d.addOption(s.dateDisplay, s.dateDisplay);
        d.setValue(s.dateDisplay).onChange((v) => {
          s.dateDisplay = v;
          save();
        });
      });

    this.renderDatabases(containerEl);
  }

  private renderDatabases(containerEl: HTMLElement): void {
    new Setting(containerEl)
      .setName("Databases")
      .setHeading()
      .setDesc("Every CSV file in your vault. Configure its fields or open it.");
    const files = this.plugin.store.allCsvFiles();
    if (files.length === 0) {
      containerEl.createDiv({
        cls: "setting-item-description",
        text: "No CSV files yet. Right-click a folder → New database.",
      });
      return;
    }
    const list = containerEl.createDiv({ cls: "csvd-settings-dbs" });
    for (const file of files) {
      const row = new Setting(list)
        .setName(file.basename)
        .setDesc(file.parent?.isRoot() ? "/" : (file.parent?.path ?? ""));
      const status = row.nameEl.createSpan({ cls: "csvd-settings-status" });
      void this.plugin.store.load(file).then((db) => {
        status.setText(db.schemaStored ? "Configured" : "Detected");
        status.toggleClass("is-stored", db.schemaStored);
        const icon = createSpan({ cls: "csvd-settings-db-icon" });
        setIcon(icon, db.schema.icon ?? "table-2");
        row.nameEl.prepend(icon);
        row.descEl.setText(
          `${row.descEl.getText()} · ${db.size} ${db.size === 1 ? "record" : "records"} · ${db.header.length} fields`,
        );
      });
      row.addExtraButton((b) =>
        b
          .setIcon("sliders-horizontal")
          .setTooltip("Configure fields")
          .onClick(() => void this.plugin.configureFields(file)),
      );
      row.addExtraButton((b) =>
        b
          .setIcon("external-link")
          .setTooltip("Open")
          .onClick(() => void this.plugin.openDatabase(file)),
      );
    }
  }
}
