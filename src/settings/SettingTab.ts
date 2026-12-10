import { App, PluginSettingTab, Setting, SettingDefinitionItem, setIcon } from "obsidian";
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

type ControlKey =
  | "defaultView"
  | "openDashboards"
  | "autoSave"
  | "saveOnLeave"
  | "storeSchemaOnSave"
  | "autoStoreSchemaInAllFiles"
  | "locale"
  | "currency"
  | "dateDisplay";

type Item = SettingDefinitionItem<ControlKey>;

export class CsvDashboardSettingTab extends PluginSettingTab {
  /** The list of databases, re-rendered after "Configure all CSV files". */
  private databasesEl: HTMLElement | null = null;

  constructor(
    app: App,
    private plugin: CsvDashboardPlugin,
  ) {
    super(app, plugin);
  }

  /**
   * Declarative settings (Obsidian 1.13+): the app renders the tab from these
   * definitions and lists them in the settings search; display() isn't called.
   */
  getSettingDefinitions(): Item[] {
    const s = this.plugin.settings;
    const sample = today();
    const locale = this.plugin.formatContext().locale;
    const currencies: Record<string, string> = {};
    for (const c of CURRENCIES) currencies[c] = c;
    if (!CURRENCIES.includes(s.currency)) currencies[s.currency] = s.currency;
    const dates: Record<string, string> = {};
    for (const f of DISPLAY_DATE_FORMATS) dates[f] = formatDate(sample, f, locale);
    if (!DISPLAY_DATE_FORMATS.includes(s.dateDisplay)) dates[s.dateDisplay] = s.dateDisplay;

    return [
      {
        type: "group",
        heading: "Views",
        items: [
          {
            name: "Open databases as",
            desc: "The view a CSV file shows first. You can switch at any time at the top of the view.",
            control: {
              type: "dropdown",
              key: "defaultView",
              options: {
                card: "Cards — read and browse",
                table: "Table — overview and quick edits",
                form: "Form — enter and edit",
              },
            },
          },
          {
            name: "Open dashboards as dashboards",
            desc: "Notes marked as a dashboard in their properties open as a dashboard. Off: they open as normal notes, and you switch from the tab's menu.",
            control: { type: "toggle", key: "openDashboards" },
          },
        ],
      },
      {
        type: "group",
        heading: "Saving",
        items: [
          {
            name: "Save automatically",
            desc: "Every valid change is written to the CSV right away. Off: the form shows save and discard buttons, and checks the whole record before saving.",
            control: { type: "toggle", key: "autoSave" },
          },
          {
            name: "Save when leaving a record",
            desc: "With saving automatically off: changes in the form are kept while you edit a record and saved when you go to another record or close it — valid changes only. Off: nothing is saved until you select Save.",
            control: { type: "toggle", key: "saveOnLeave" },
          },
          {
            name: "Store the configuration in the CSV",
            desc: "When a database is saved, its field types, layout and relations are written into one line at the top of the file, so they travel with it.",
            control: { type: "toggle", key: "storeSchemaOnSave" },
          },
          {
            name: "Configure all CSV files automatically",
            desc: "On start, write the detected configuration into every CSV that has none yet. Leave this off if other tools read your CSV files.",
            control: { type: "toggle", key: "autoStoreSchemaInAllFiles" },
          },
        ],
      },
      {
        type: "group",
        heading: "Formats",
        items: [
          {
            name: "Language for numbers and dates",
            desc: "A locale code for your language and region. Empty: Obsidian's language.",
            control: { type: "text", key: "locale", placeholder: "Obsidian's language" },
          },
          {
            name: "Currency",
            desc: "Used for currency fields that don't name their own.",
            control: { type: "dropdown", key: "currency", options: currencies },
          },
          {
            name: "Date display",
            desc: "How dates are shown when a field has no format of its own. The file keeps its own format.",
            control: { type: "dropdown", key: "dateDisplay", options: dates },
          },
        ],
      },
      {
        type: "group",
        heading: "Databases",
        items: [
          {
            name: "Databases",
            desc: "Every CSV file in your vault. Configure its fields or open it.",
            aliases: ["csv", "files"],
            render: (setting) => {
              const el = setting.settingEl;
              el.empty();
              el.removeClass("setting-item");
              this.renderDatabases(el);
            },
          },
        ],
      },
    ];
  }

  getControlValue(key: string): unknown {
    const s = this.plugin.settings;
    return key in s ? s[key as ControlKey] : undefined;
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    const s = this.plugin.settings;
    switch (key as ControlKey) {
      case "defaultView":
        s.defaultView = value as ViewMode;
        break;
      case "locale":
        s.locale = typeof value === "string" ? value.trim() : "";
        break;
      case "currency":
      case "dateDisplay":
        s[key as "currency" | "dateDisplay"] = String(value);
        break;
      case "openDashboards":
      case "autoSave":
      case "saveOnLeave":
      case "storeSchemaOnSave":
      case "autoStoreSchemaInAllFiles":
        s[key as "openDashboards"] = value === true;
        break;
      default:
        return;
    }
    await this.plugin.saveSettings();
    if (key === "autoStoreSchemaInAllFiles" && value === true) {
      await this.plugin.storeSchemaInAllFiles(true);
      if (this.databasesEl) this.renderDatabases(this.databasesEl);
    }
  }

  /** Obsidian before 1.13: render the same definitions imperatively. */
  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("csvd-settings");
    for (const item of this.getSettingDefinitions()) this.renderItem(containerEl, item);
  }

  private renderItem(el: HTMLElement, item: Item): void {
    if ("type" in item) {
      if (item.type === "page") return;
      if (item.heading) new Setting(el).setName(item.heading).setHeading();
      for (const child of item.items ?? []) this.renderItem(el, child);
      return;
    }
    if ("render" in item && item.render) {
      this.renderDatabases(el.createDiv());
      return;
    }
    if (!("control" in item) || !item.control) return;
    const setting = new Setting(el).setName(item.name);
    if (typeof item.desc === "string") setting.setDesc(item.desc);
    const c = item.control;
    const key = c.key;
    const current = this.getControlValue(key);
    const change = (v: unknown) => void this.setControlValue(key, v);
    if (c.type === "toggle") {
      setting.addToggle((t) => t.setValue(current === true).onChange(change));
    } else if (c.type === "dropdown") {
      setting.addDropdown((d) =>
        d
          .addOptions(c.options)
          .setValue(typeof current === "string" ? current : "")
          .onChange(change),
      );
    } else if (c.type === "text") {
      setting.addText((t) =>
        t
          .setPlaceholder(c.placeholder ?? "")
          .setValue(typeof current === "string" ? current : "")
          .onChange(change),
      );
    }
  }

  private renderDatabases(containerEl: HTMLElement): void {
    this.databasesEl = containerEl;
    containerEl.empty();
    new Setting(containerEl).setDesc(
      "Every CSV file in your vault. Configure its fields or open it.",
    );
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
