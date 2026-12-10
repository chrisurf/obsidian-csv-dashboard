/**
 * End-to-end smoke test in a sandboxed Obsidian with the sample CRM vault
 * (test/vaults/sample — all data made up). Opens every view, edits a record,
 * checks validation and the schema line, and saves screenshots to
 * test/artifacts/ for a visual check.
 */

import * as fs from "fs";
import * as path from "path";

declare const browser: any;
declare const expect: any;
declare function describe(title: string, fn: () => void): void;
declare function it(title: string, fn: () => Promise<void>): void;
declare function before(fn: () => Promise<void>): void;

const OUT = path.resolve("test/artifacts");
const FOLDER = "Mia's Kitchen";
const DB = ".workspace-leaf.mod-active .csvd-view";

async function shot(name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await browser.pause(400);
  await browser.saveScreenshot(path.join(OUT, `${name}.png`));
}

function obsidian<T>(fn: string, ...args: unknown[]): Promise<T> {
  return browser.executeObsidian(
    ({ app }: any, source: string, rest: unknown[]) =>
      // eslint-disable-next-line no-new-func
      new Function("app", "plugin", "args", `return (async () => { ${source} })()`)(
        app,
        app.plugins.plugins["csv-dashboard"],
        rest,
      ),
    fn,
    args,
  );
}

async function open(file: string, mode: string, record?: string): Promise<void> {
  await obsidian(
    `const f = app.vault.getAbstractFileByPath(args[0]); await plugin.openDatabase(f, { mode: args[1], record: args[2] });`,
    `${FOLDER}/${file}`,
    mode,
    record,
  );
  await browser.$(`${DB}[data-mode="${mode}"]`).waitForExist();
  await browser.pause(500);
}

describe("CSV Dashboard smoke test", () => {
  before(async () => {
    await obsidian(`app.workspace.getLeaf(true); return true;`);
    // Fresh copy of the customers each run (the test edits it).
    await browser.reloadObsidian({ vault: "test/vaults/sample" });
  });

  it("greets a new install with what's new", async () => {
    const modal = browser.$(".csvd-whats-new-modal");
    await modal.waitForExist({ timeout: 10000 });
    const info: { title: string; version: string; seen: string; links: number } = await obsidian(`
      const m = document.querySelector(".csvd-whats-new-modal");
      return {
        title: m.querySelector(".modal-title").textContent,
        version: plugin.manifest.version,
        seen: plugin.settings.lastWhatsNewVersion,
        links: m.querySelectorAll(".csvd-whats-new-body a").length,
      };
    `);
    expect(info.title).toBe(`What's new in CSV Dashboard ${info.version}`);
    expect(info.seen).toBe(info.version);
    expect(info.links).toBeGreaterThan(3);
    await shot("whats-new");
    // "Open databases" opens the overview and closes the note.
    await obsidian(`
      [...document.querySelectorAll(".csvd-whats-new-modal button")]
        .find((b) => b.textContent === "Open databases").click();
      return true;
    `);
    await browser.$(".csvd-catalog-view").waitForExist();
    expect(await modal.isExisting()).toBe(false);
  });

  it("shows CSV files in the explorer", async () => {
    const files: string[] = await obsidian(
      `return app.vault.getFiles().filter(f => f.extension === "csv").map(f => f.name).sort();`,
    );
    expect(files).toEqual([
      "Authors.csv",
      "Books.csv",
      "Brands.csv",
      "Collaborations.csv",
      "Lessons.csv",
      "Messages.csv",
      "Packages.csv",
    ]);
  });

  it("renders the card view with logo, chips and linked records", async () => {
    await open("Brands.csv", "card", "1");
    await expect(browser.$(`${DB} .csvd-card-title`)).toHaveText("Bloom Oat Drinks");
    await expect(browser.$(`${DB} .csvd-backlinks`)).toExist();
    await shot("card");
    await open("Brands.csv", "card", "6");
    await expect(browser.$(`${DB} .csvd-media-missing`)).toExist();
    await shot("card-missing-image");
  });

  it("renders the table and sorts it", async () => {
    await open("Brands.csv", "table");
    const rows = await browser.$$(`${DB} tr.csvd-tr`);
    expect(rows.length).toBe(10);
    await shot("table");
    await browser.$(`${DB} th.csvd-th`).click();
    await shot("table-sorted");
  });

  it("renders the form and refuses an invalid email", async () => {
    await open("Brands.csv", "form", "2");
    await shot("form");
    const email = await browser.$(`${DB} .csvd-form-field[data-key="Email"] input`);
    await email.setValue("not-an-email");
    await browser.keys("Tab");
    await expect(browser.$(`${DB} .csvd-form-field[data-key="Email"].has-error`)).toExist();
    await shot("form-error");
    const stored: string = await obsidian(
      `const f = app.vault.getAbstractFileByPath(args[0]); const db = await plugin.store.load(f); return db.get(1, "Email");`,
      `${FOLDER}/Brands.csv`,
    );
    expect(stored).not.toBe("not-an-email");
  });

  it("saves a valid change with the schema line on top", async () => {
    const email = await browser.$(`${DB} .csvd-form-field[data-key="Email"] input`);
    await email.setValue("tom@goldencrumb.example.org");
    await browser.keys("Tab");
    await browser.pause(2600);
    const text: string = await obsidian(
      `return app.vault.read(app.vault.getAbstractFileByPath(args[0]));`,
      `${FOLDER}/Brands.csv`,
    );
    expect(text.split("\n")[0]).toMatch(/^#csv-dashboard:v1:/);
    expect(text).toContain("tom@goldencrumb.example.org");
  });

  it("searches and jumps to a record", async () => {
    await open("Brands.csv", "card", "1");
    await browser.$(`${DB} .csvd-action[aria-label^="Search"]`).click();
    await browser.$(`${DB} .csvd-search-input`).setValue("maple");
    await browser.pause(300);
    await shot("search");
    await browser.keys("Enter");
    await expect(browser.$(`${DB} .csvd-card-title`)).toHaveText("Maple & Oak Kitchen");
  });

  it("edits the form layout", async () => {
    await open("Brands.csv", "form", "1");
    await browser.$(`${DB} .csvd-action[aria-label="Edit form layout"]`).click();
    await shot("layout");
  });

  it("opens the field configurator", async () => {
    await obsidian(
      `await plugin.configureFields(app.vault.getAbstractFileByPath(args[0]));`,
      `${FOLDER}/Brands.csv`,
    );
    await browser.pause(600);
    await shot("configure");
    await browser.keys("Escape");
    await browser.pause(300);
  });

  it("renders the dashboard", async () => {
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0]));`,
      `${FOLDER}/Dashboard.md`,
    );
    await browser.$(".csvd-dashboard").waitForExist();
    await browser.pause(800);
    await shot("dashboard");
  });

  it("edits a table cell in place", async () => {
    await open("Packages.csv", "table");
    const cell = await browser.$(`${DB} tr[data-row="0"] td[data-key="Price"]`);
    await cell.doubleClick();
    await browser.$(`${DB} td.is-editing input`).waitForExist();
    // Type like a person: select the value and overwrite it.
    await browser.keys([process.platform === "darwin" ? "Meta" : "Control", "a"]);
    await browser.keys("675.00");
    await browser.keys("Enter");
    await browser.pause(300);
    const price: string = await obsidian(`return plugin.activeDatabaseView().db.get(0, "Price");`);
    expect(price).toBe("675.00");
  });

  it("adds a new record once a value is entered", async () => {
    await open("Packages.csv", "form", "1");
    const before: number = await obsidian(`return plugin.activeDatabaseView().db.size;`);
    await browser.$(`${DB} .csvd-action-primary`).click();
    await browser.$(`${DB} .csvd-banner`).waitForExist();
    const name = await browser.$(`${DB} .csvd-form-field[data-key="Package"] input`);
    await name.setValue("Holiday special");
    await browser.keys("Tab");
    await browser.pause(300);
    const after: number = await obsidian(`return plugin.activeDatabaseView().db.size;`);
    expect(after).toBe(before + 1);
    await expect(browser.$(`${DB} .csvd-banner`)).not.toExist();
  });

  it("creates a linked record from a card", async () => {
    await open("Brands.csv", "card", "2");
    for (const s of await browser.$$(`${DB} .csvd-backlinks`)) {
      if (/messages/i.test(await s.$(".csvd-backlinks-head").getText())) {
        await s.$(".csvd-backlinks-add").click();
        break;
      }
    }
    await browser.$(`${DB}[data-mode="form"] .csvd-banner`).waitForExist();
    const chip = await browser.$(`${DB} .csvd-form-field[data-key="Brand"] .csvd-chip`);
    await expect(chip).toHaveText(expect.stringContaining("Golden Crumb Bakery"));
    await shot("linked-new-record");
  });

  it("asks before saving when auto-save is off", async () => {
    await obsidian(`plugin.settings.autoSave = false; await plugin.saveSettings(); return true;`);
    await open("Brands.csv", "form", "3");
    const contact = await browser.$(`${DB} .csvd-form-field[data-key="Contact person"] input`);
    await contact.setValue("Giulia Conti-Rossi");
    await browser.keys("Tab");
    await browser.$(`${DB} .csvd-savebar`).waitForExist();
    const unsaved: string = await obsidian(
      `return plugin.activeDatabaseView().db.get(2, "Contact person");`,
    );
    expect(unsaved).toBe("Giulia Conti");
    await shot("form-manual-save");
    await browser.$(`${DB} .csvd-savebar button.mod-cta`).click();
    await browser.pause(300);
    const saved: string = await obsidian(
      `return plugin.activeDatabaseView().db.get(2, "Contact person");`,
    );
    expect(saved).toBe("Giulia Conti-Rossi");
    await obsidian(`plugin.settings.autoSave = true; await plugin.saveSettings(); return true;`);
  });

  it("saves when leaving the record, when that's the setting", async () => {
    await obsidian(
      `plugin.settings.autoSave = false; plugin.settings.saveOnLeave = true; await plugin.saveSettings(); return true;`,
    );
    await open("Brands.csv", "form", "4");
    const contact = await browser.$(`${DB} .csvd-form-field[data-key="Contact person"] input`);
    await contact.setValue("Someone at the market");
    await browser.keys("Tab");
    await expect(browser.$(`${DB} .csvd-savebar-text`)).toHaveText(
      "Unsaved changes — saved when you leave this record",
    );
    expect(
      await obsidian(`return plugin.activeDatabaseView().db.get(3, "Contact person");`),
    ).not.toBe("Someone at the market");
    // The next record: saved without a question.
    await browser.$(`${DB} [aria-label="Next record"]`).click();
    await browser.pause(400);
    expect(await browser.$(".csvd-confirm").isExisting()).toBe(false);
    expect(await obsidian(`return plugin.activeDatabaseView().db.get(3, "Contact person");`)).toBe(
      "Someone at the market",
    );
    await obsidian(
      `plugin.settings.autoSave = true; plugin.settings.saveOnLeave = false; await plugin.saveSettings(); return true;`,
    );
  });

  it("filters by a column, in every mode, and pins the filter", async () => {
    await open("Messages.csv", "table");
    await browser.execute((sel: string) => {
      const th = [...document.querySelectorAll<HTMLElement>(`${sel} th.csvd-th`)].find((el) =>
        el.textContent?.includes("Status"),
      );
      th?.querySelector<HTMLElement>(".csvd-th-filter")?.click();
    }, DB);
    await browser.$(`${DB} .csvd-filter-pop`).waitForExist();
    await browser.execute((sel: string) => {
      const option = [...document.querySelectorAll<HTMLElement>(`${sel} .csvd-filter-option`)].find(
        (el) => el.textContent?.includes("Waiting for reply"),
      );
      option?.querySelector("input")?.click();
    }, DB);
    await browser.pause(300);
    await expect(browser.$(`${DB} .csvd-filterbar-count`)).toHaveText("2 of 14 records");
    expect(await browser.$$(`${DB} tr.csvd-tr`).length).toBe(2);
    await shot("table-filter");
    await browser.$(`${DB} .csvd-filter-pop .mod-cta`).click();
    await browser.$(`${DB} .csvd-switch-btn[aria-label="Card view"]`).click();
    await browser.pause(300);
    await expect(browser.$(`${DB} .csvd-nav-of`)).toHaveText("of 2");
    await expect(browser.$(`${DB} .csvd-filterbar`)).toExist();

    await browser.$(`${DB} .csvd-filterbar-btn`).click();
    // Save now instead of waiting for Obsidian's delayed save.
    await obsidian(`await app.workspace.activeLeaf.view.save(); return true;`);
    await browser.pause(300);
    const line: string = await obsidian(
      `const f = app.vault.getAbstractFileByPath(args[0]); return (await app.vault.read(f)).split("\\n")[0];`,
      `${FOLDER}/Messages.csv`,
    );
    const schema = JSON.parse(
      Buffer.from(line.replace(/^#csv-dashboard:v1:/, ""), "base64url").toString("utf8"),
    );
    expect(schema.filter.items[0]).toMatchObject({ op: "any of", values: ["Waiting for reply"] });

    // Opened again, the pinned filter applies at once.
    await obsidian(`app.workspace.getLeaf(false).detach(); return true;`);
    await open("Messages.csv", "table");
    await expect(browser.$(`${DB} .csvd-filterbar-pinned`)).toExist();
    await expect(browser.$(`${DB} .csvd-filterbar-count`)).toHaveText("2 of 14 records");

    // Folded to one line: count and number of conditions, no chips; the
    // choice stays for the next database opened.
    await browser.$(`${DB} .csvd-filterbar-toggle`).click();
    await browser.pause(200);
    await expect(browser.$(`${DB} .csvd-filterbar.is-collapsed`)).toExist();
    await expect(browser.$(`${DB} .csvd-filterbar-summary`)).toHaveText("1 condition");
    expect(await browser.$(`${DB} .csvd-fbar-chip`).isExisting()).toBe(false);
    await shot("table-filter-folded");
    await obsidian(`app.workspace.getLeaf(false).detach(); return true;`);
    await open("Messages.csv", "table");
    await expect(browser.$(`${DB} .csvd-filterbar.is-collapsed`)).toExist();
    // A tap on the line unfolds it again.
    await browser.$(`${DB} .csvd-filterbar-count`).click();
    await browser.pause(200);
    await expect(browser.$(`${DB} .csvd-fbar-chip`)).toExist();
    await browser.$(`${DB} .csvd-filterbar-btn`).click();
    await browser.$(`${DB} .csvd-filterbar-clear`).click();
    await browser.pause(300);
    await expect(browser.$(`${DB} .csvd-filterbar`)).not.toExist();
    expect(await browser.$$(`${DB} tr.csvd-tr`).length).toBe(14);
  });

  it("saves a table view and switches between views", async () => {
    // Menus as part of the page (not the system's native menus), to click them.
    await obsidian(`app.vault.setConfig("nativeMenus", false); return true;`);
    const menuItem = async (title: string) => {
      await browser.$(`${DB} .csvd-viewbar-picker`).click();
      await browser.$(".menu").waitForExist();
      await browser.execute((t: string) => {
        // The default view is marked “(default)”.
        const item = [...document.querySelectorAll<HTMLElement>(".menu .menu-item")].find(
          (el) => el.textContent?.trim().replace(/ \(default\)$/, "") === t,
        );
        item?.click();
      }, title);
      await browser.pause(300);
    };
    const columns = async () =>
      browser.execute(
        (sel: string) =>
          [...document.querySelectorAll<HTMLElement>(`${sel} th.csvd-th .csvd-th-label`)].map(
            (el) => el.textContent,
          ),
        DB,
      );

    await open("Collaborations.csv", "table");
    await expect(browser.$(`${DB} .csvd-viewbar-name`)).toHaveText("All records");
    const all = (await columns()).length;
    expect(all).toBeGreaterThan(5);

    // Columns: only Title, Status and Fee.
    await browser.$(`${DB} .csvd-viewbar-columns`).click();
    await browser.$(".csvd-colpick-modal").waitForExist();
    await browser.execute(() => {
      const modal = document.querySelector<HTMLElement>(".csvd-colpick-modal");
      const buttons = [...(modal?.querySelectorAll<HTMLElement>("button") ?? [])];
      buttons.find((b) => b.textContent === "Hide all")?.click();
      for (const name of ["Title", "Status", "Fee"]) {
        const row = [...(modal?.querySelectorAll<HTMLElement>(".csvd-colpick-row") ?? [])].find(
          (r) => r.querySelector(".csvd-colpick-name")?.textContent === name,
        );
        row?.querySelector<HTMLInputElement>("input")?.click();
      }
    });
    await browser.$(".csvd-colpick-modal .mod-cta").click();
    await browser.pause(300);
    expect(await columns()).toEqual(["Title", "Status", "Fee"]);
    await expect(browser.$(`${DB} .csvd-viewbar-dot`)).toExist();

    // Filter: Status is Confirmed.
    await browser.execute((sel: string) => {
      const th = [...document.querySelectorAll<HTMLElement>(`${sel} th.csvd-th`)].find((el) =>
        el.textContent?.includes("Status"),
      );
      th?.querySelector<HTMLElement>(".csvd-th-filter")?.click();
    }, DB);
    await browser.$(`${DB} .csvd-filter-pop`).waitForExist();
    await browser.execute((sel: string) => {
      const option = [...document.querySelectorAll<HTMLElement>(`${sel} .csvd-filter-option`)].find(
        (el) => el.textContent?.includes("Confirmed"),
      );
      option?.querySelector("input")?.click();
    }, DB);
    await browser.$(`${DB} .csvd-filter-pop .mod-cta`).click();
    await browser.pause(300);
    expect(await browser.$$(`${DB} tr.csvd-tr`).length).toBe(2);

    // Save as “Open deals”.
    await menuItem("Save as new segment…");
    await browser.$(".csvd-name-modal input").waitForExist();
    await browser.$(".csvd-name-modal input").setValue("Open deals");
    await browser.$(".csvd-name-modal .mod-cta").click();
    await browser.pause(300);
    await expect(browser.$(`${DB} .csvd-viewbar-name`)).toHaveText("Open deals");
    await expect(browser.$(`${DB} .csvd-viewbar-dot`)).not.toExist();
    await expect(browser.$(`${DB} .csvd-filterbar-view`)).toHaveText("Open deals");
    await shot("table-views");

    // All fields: every column, no filter.
    await menuItem("All records");
    expect((await columns()).length).toBe(all);
    await expect(browser.$(`${DB} .csvd-filterbar`)).not.toExist();

    // Back to the view: its columns and its filter.
    await menuItem("Open deals");
    expect(await columns()).toEqual(["Title", "Status", "Fee"]);
    expect(await browser.$$(`${DB} tr.csvd-tr`).length).toBe(2);

    // The default view applies when the database opens again, and is in the file.
    await menuItem("Open with this segment");
    await obsidian(`await app.workspace.activeLeaf.view.save(); return true;`);
    await browser.pause(300);
    const line: string = await obsidian(
      `const f = app.vault.getAbstractFileByPath(args[0]); return (await app.vault.read(f)).split("\\n")[0];`,
      `${FOLDER}/Collaborations.csv`,
    );
    const schema = JSON.parse(
      Buffer.from(line.replace(/^#csv-dashboard:v1:/, ""), "base64url").toString("utf8"),
    );
    expect(schema.views[0]).toMatchObject({
      name: "Open deals",
      columns: ["Title", "Status", "Fee"],
    });
    expect(schema.defaultView).toBe(schema.views[0].id);
    await obsidian(`app.workspace.getLeaf(false).detach(); return true;`);
    await open("Collaborations.csv", "table");
    await expect(browser.$(`${DB} .csvd-viewbar-name`)).toHaveText("Open deals");
    expect(await browser.$$(`${DB} tr.csvd-tr`).length).toBe(2);

    // Card follows the view's filter.
    await browser.$(`${DB} .csvd-switch-btn[aria-label="Card view"]`).click();
    await browser.pause(300);
    await expect(browser.$(`${DB} .csvd-nav-of`)).toHaveText("of 2");
  });

  it("reloads when the file changes outside", async () => {
    await open("Packages.csv", "card", "2");
    await obsidian(
      `const f = app.vault.getAbstractFileByPath(args[0]); await app.vault.process(f, (t) => t.replace("Story Set,", "Story Set Plus,")); return true;`,
      `${FOLDER}/Packages.csv`,
    );
    await browser.pause(1500);
    await expect(browser.$(`${DB} .csvd-card-title`)).toHaveText("Story Set Plus");
  });

  it("looks right in the light theme", async () => {
    await obsidian(`app.changeTheme("moonstone"); return true;`);
    await open("Brands.csv", "card", "1");
    await shot("light-card");
    await open("Messages.csv", "form", "3");
    await shot("light-form");
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
      `${FOLDER}/Dashboard.md`,
    );
    await browser.$(".csvd-dashboard").waitForExist();
    await obsidian(`document.querySelector(".csvd-dashboard-view").scrollTop = 700; return true;`);
    await shot("light-dashboard");
    await obsidian(`app.changeTheme("obsidian"); return true;`);
  });

  it("shows its settings and saves a change", async () => {
    // Obsidian 1.13+ renders the declarative definitions (searchable);
    // older versions call display(), which renders the same definitions.
    const info: { declarative: boolean | null; text: string } = await obsidian(`
      app.setting.open();
      app.setting.openTabById("csv-dashboard");
      await new Promise((r) => setTimeout(r, 1000));
      const tab = app.setting.pluginTabs.find((t) => t.id === "csv-dashboard");
      const declarative = "settingItems" in tab ? tab.getSettingDefinitions().length > 0 : null;
      return { declarative, text: app.setting.activeTab?.containerEl?.textContent ?? "" };
    `);
    for (const name of ["Open databases as", "Save automatically", "Currency", "Brands", "Books"]) {
      expect(info.text).toContain(name);
    }
    expect(info.declarative).not.toBe(false);
    await shot("settings");
    const saved: boolean = await obsidian(`
      const tab = app.setting.pluginTabs.find((t) => t.id === "csv-dashboard");
      await tab.setControlValue("currency", "USD");
      const ok = plugin.settings.currency === "USD" && tab.getControlValue("currency") === "USD";
      await tab.setControlValue("currency", "EUR");
      app.setting.close();
      return ok;
    `);
    expect(saved).toBe(true);
  });

  it("lists every database in the databases overview", async () => {
    await obsidian(`app.commands.executeCommandById("csv-dashboard:open-databases"); return true;`);
    await browser.$(".csvd-catalog-card").waitForExist({ timeout: 10000 });
    await browser.pause(500);
    const info: { cards: number; csv: number; names: string[] } = await obsidian(`
      const cards = [...document.querySelectorAll(".csvd-catalog-view .csvd-catalog-card-name")];
      return {
        cards: cards.length,
        csv: app.vault.getFiles().filter((f) => f.extension === "csv").length,
        names: cards.map((c) => c.textContent),
      };
    `);
    expect(info.cards).toBe(info.csv);
    expect(info.names).toContain("Brands");
    await shot("overview-databases");

    // Star "Brands": it moves into the favorites group on top.
    await obsidian(`
      const card = [...document.querySelectorAll(".csvd-catalog-card")]
        .find((c) => c.querySelector(".csvd-catalog-card-name").textContent === "Brands");
      card.querySelector(".csvd-catalog-star").click();
      return true;
    `);
    await browser.pause(800);
    const fav: { first: string; saved: string[] } = await obsidian(`
      const group = document.querySelector(".csvd-catalog-group-favorites");
      return {
        first: group ? group.parentElement.querySelector(".csvd-catalog-card-name").textContent : "",
        saved: plugin.settings.favoriteDatabases,
      };
    `);
    expect(fav.first).toBe("Brands");
    expect(fav.saved).toContain(`${FOLDER}/Brands.csv`);

    // Table layout and search.
    await obsidian(
      `document.querySelector('.csvd-catalog-layout [aria-label="Show as table"]').click(); return true;`,
    );
    await browser.$(".csvd-catalog-table").waitForExist();
    const input = await browser.$(".csvd-catalog-search input");
    await input.setValue("packag");
    await browser.pause(400);
    const rows: number = await obsidian(
      `return document.querySelectorAll(".csvd-catalog-view .csvd-catalog-row").length;`,
    );
    expect(rows).toBe(1);
    await shot("overview-databases-table");
    await obsidian(
      `
      document.querySelector('.csvd-catalog-layout [aria-label="Show as tiles"]').click();
      await plugin.setFavorite("database", args[0], false);
      return true;
    `,
      `${FOLDER}/Brands.csv`,
    );
    await input.setValue("");
    await browser.keys("Escape");
  });

  it("opens a database from the overview", async () => {
    await obsidian(`
      const card = [...document.querySelectorAll(".csvd-catalog-card")]
        .find((c) => c.querySelector(".csvd-catalog-card-name").textContent === "Packages");
      [...card.querySelectorAll(".csvd-catalog-action")]
        .find((b) => b.getAttribute("aria-label") === "Table").click();
      return true;
    `);
    await browser.$(`${DB}[data-mode="table"]`).waitForExist();
    const file: string = await obsidian(`return app.workspace.getActiveFile()?.path ?? "";`);
    expect(file).toBe(`${FOLDER}/Packages.csv`);
  });

  it("lists dashboards and edits one as a note", async () => {
    await obsidian(
      `app.commands.executeCommandById("csv-dashboard:open-dashboards"); return true;`,
    );
    await browser.$(".csvd-catalog-view .csvd-catalog-card").waitForExist({ timeout: 10000 });
    await browser.pause(500);
    const names: string[] = await obsidian(`
      return [...document.querySelectorAll(".csvd-catalog-view:not(.csvd-hidden) .csvd-catalog-card-name")]
        .filter((n) => n.offsetParent).map((n) => n.textContent);
    `);
    expect(names).toContain("Dashboard");
    // Dashboards sit side by side; the toggle groups them by folder.
    const heads = () =>
      obsidian<number>(
        `return [...document.querySelectorAll(".csvd-catalog-group-head")].filter((h) => h.offsetParent).length;`,
      );
    expect(await heads()).toBe(0);
    await obsidian(`
      [...document.querySelectorAll('[aria-label="Group by folder"]')].find((b) => b.offsetParent).click();
      return true;
    `);
    await browser.pause(300);
    // Cooking Class, Home Library and Mia's Kitchen.
    expect(await heads()).toBe(3);
    await obsidian(`
      [...document.querySelectorAll('[aria-label="Group by folder"]')].find((b) => b.offsetParent).click();
      return true;
    `);
    await shot("overview-dashboards");
    await obsidian(
      `
      const card = [...document.querySelectorAll(".csvd-catalog-card")]
        .filter((c) => c.offsetParent)
        .find((c) => c.querySelector(".csvd-catalog-card-path").textContent === args[0]);
      [...card.querySelectorAll(".csvd-catalog-action")]
        .find((b) => b.getAttribute("aria-label") === "Edit").click();
      return true;
    `,
      FOLDER,
    );
    await browser.pause(800);
    const state: { type: string; mode: string } = await obsidian(`
      const v = app.workspace.getMostRecentLeaf().view;
      return { type: v.getViewType(), mode: v.getMode ? v.getMode() : "" };
    `);
    expect(state.type).toBe("markdown");
    expect(state.mode).toBe("source");
  });

  it("opens a saved view from a dashboard widget", async () => {
    // A saved view on the collaborations, and a dashboard whose widget names it.
    const total: { confirmed: number; all: number } = await obsidian(
      `
      const f = app.vault.getAbstractFileByPath(args[0]);
      const db = await plugin.store.load(f);
      db.schema.views = [{
        id: "vconfirmed",
        name: "Confirmed deals",
        columns: db.schema.fields.filter((x) => x.visible.table).map((x) => x.key),
        filter: { join: "and", items: [{ key: "Status", op: "=", value: "Confirmed" }] },
      }];
      db.schemaStored = true;
      await plugin.store.save(f, db);
      await app.vault.create(args[1], [
        "---", "csv-dashboard: true", "---",
        "> [!metric] Confirmed",
        "> - source: [[Collaborations.csv]]",
        "> - value: count",
        "> - where: Status = Confirmed",
        "> - view: confirmed DEALS",
        "",
        "> [!metric] Lost view",
        "> - source: [[Collaborations.csv]]",
        "> - value: count",
        "> - view: Nothing like this",
        "",
      ].join("\\n"));
      const rows = db.column("Status");
      return { confirmed: rows.filter((s) => s === "Confirmed").length, all: rows.length };
    `,
      `${FOLDER}/Collaborations.csv`,
      `${FOLDER}/View dashboard.md`,
    );
    expect(total.confirmed).toBeGreaterThan(1);
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
      `${FOLDER}/View dashboard.md`,
    );
    await browser.$(".csvd-dashboard .csvd-widget-head-actions").waitForExist({ timeout: 10000 });
    await expect(browser.$(".csvd-dashboard .csvd-view-missing")).toHaveText(
      "Unknown segment “Nothing like this”",
    );
    const labels: string[] = await obsidian(
      `return [...document.querySelectorAll(".csvd-dashboard .csvd-widget-head-actions button")].map((b) => b.getAttribute("aria-label"));`,
    );
    expect(labels).toEqual([
      "Open “Confirmed deals” as cards",
      "Open “Confirmed deals” as table",
      "Open “Confirmed deals” in the group form",
      "New record in “Confirmed deals”",
    ]);
    await shot("dashboard-widget-view");

    // Cards: the navigator steps through the view's records only.
    await obsidian(
      `document.querySelector('.csvd-dashboard [aria-label="Open “Confirmed deals” as cards"]').click(); return true;`,
    );
    await browser.$(`${DB}[data-mode="card"]`).waitForExist();
    await browser.pause(500);
    await expect(browser.$(`${DB} .csvd-nav-of`)).toHaveText(`of ${total.confirmed}`);
    expect(await browser.$(`${DB} .csvd-nav-filtered`).isExisting()).toBe(true);
    await expect(browser.$(`${DB} .csvd-nav-current`)).toHaveText("1");

    // "+": a draft in the form, prefilled from the view's filter.
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
      `${FOLDER}/View dashboard.md`,
    );
    await browser.$(".csvd-dashboard .csvd-widget-head-actions").waitForExist({ timeout: 10000 });
    await obsidian(
      `document.querySelector('.csvd-dashboard [aria-label="New record in “Confirmed deals”"]').click(); return true;`,
    );
    await browser.$(`${DB}[data-mode="form"]`).waitForExist();
    await browser.pause(500);
    const draft: { isNew: boolean; status: string; label: string } = await obsidian(`
      const v = plugin.activeDatabaseView();
      const i = v.db.header.indexOf("Status");
      return {
        isNew: v.draftIsNew,
        status: v.draft ? v.draft[i] : "",
        label: document.querySelector(".workspace-leaf.mod-active .csvd-nav-label")?.textContent ?? "",
      };
    `);
    expect(draft.isNew).toBe(true);
    expect(draft.status).toBe("Confirmed");
    expect(draft.label).toContain("New");
    await shot("form-new-from-view");
  });

  it("adds records in a group form", async () => {
    const G = ".workspace-leaf.mod-active .csvd-groupbar";
    const count = async () => {
      await obsidian(
        `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
        `${FOLDER}/View dashboard.md`,
      );
      await browser.$(".csvd-dashboard .csvd-widget-head-actions").waitForExist({ timeout: 10000 });
      await browser.pause(400);
      return Number(await browser.$(".csvd-dashboard .csvd-metric-value").getText());
    };
    const before = await count();

    // "+" in the widget: the group form with a prefilled draft and a locked status.
    await obsidian(
      `document.querySelector('.csvd-dashboard [aria-label="New record in “Confirmed deals”"]').click(); return true;`,
    );
    await browser.$(G).waitForExist();
    await expect(browser.$(`${G} .csvd-groupbar-name`)).toHaveText("Confirmed deals");
    await expect(browser.$(`${G} .csvd-groupbar-chip`)).toHaveText("Status: Confirmed");
    expect(
      await browser.$(`${DB} .csvd-form-field.is-group-locked[data-key="Status"]`).isExisting(),
    ).toBe(true);
    await shot("form-group");

    // Fill in a title and save: the widget counts one more.
    const save = async (title: string) => {
      const input = browser.$(`${DB} .csvd-form-field[data-key="Title"] input`);
      await input.setValue(title);
      await browser.keys("Tab");
      await browser.pause(300);
      const button = browser.$(`${DB} .csvd-savebar button.mod-cta`);
      if (await button.isExisting()) await button.click();
      await browser.pause(600);
    };
    await save("Winter soup series");

    // "+" in the group form: another prefilled record of the group.
    await obsidian(`plugin.activeDatabaseView().newRecord(); return true;`);
    await browser.pause(500);
    const again: { isNew: boolean; status: string; group: boolean } = await obsidian(`
      const v = plugin.activeDatabaseView();
      return {
        isNew: v.draftIsNew,
        status: v.draft ? v.draft[v.db.header.indexOf("Status")] : "",
        group: !!document.querySelector(${JSON.stringify(G)}),
      };
    `);
    expect(again).toEqual({ isNew: true, status: "Confirmed", group: true });
    await save("Spring salad week");

    // The lock opens on request.
    await obsidian(`plugin.activeDatabaseView().newRecord(); return true;`);
    await browser.pause(400);
    await browser.$(`${DB} .csvd-form-field[data-key="Status"] .csvd-group-lock`).click();
    await browser.pause(300);
    expect(
      await browser.$(`${DB} .csvd-form-field.is-group-locked[data-key="Status"]`).isExisting(),
    ).toBe(false);

    // ✕ leaves the group: the normal form over all records.
    await obsidian(`plugin.activeDatabaseView().discardDraft?.(); return true;`);
    await browser.$(`${G} .csvd-groupbar-leave`).click();
    await browser.pause(400);
    expect(await browser.$(G).isExisting()).toBe(false);
    expect(await browser.$(`${DB} .csvd-nav-filtered`).isExisting()).toBe(false);

    expect(await count()).toBe(before + 2);
  });

  it("shows segments as dashboard tiles", async () => {
    const NOTE = `${FOLDER}/Segment dashboard.md`;
    const CSV = `${FOLDER}/Collaborations.csv`;
    const statusCount = (status: string) =>
      obsidian<number>(
        `const db = await plugin.store.load(app.vault.getAbstractFileByPath(args[0]));
         return db.column("Status").filter((s) => s === args[1]).length;`,
        CSV,
        status,
      );
    // Not in the main leaf, so the dashboard keeps its tab while the database opens.
    await obsidian(`app.workspace.getLeaf("tab"); return true;`);
    await obsidian(
      `await app.vault.create(args[0], [
        "---", "csv-dashboard: true", "---",
        "> [!segment] Confirmed",
        "> - source: [[Collaborations.csv]]",
        "> - segment: Confirmed deals",
        "> - color: green",
        "",
        "> [!segments] Deals",
        "> - source: [[Collaborations.csv]]",
        "",
        "> [!segment] Lost",
        "> - source: [[Collaborations.csv]]",
        "> - view: Nothing like this",
        "",
      ].join("\\n"));
      return true;`,
      NOTE,
    );
    // Opens as a dashboard once Obsidian has read the frontmatter.
    await browser.waitUntil(
      () =>
        obsidian<boolean>(
          `return !!app.metadataCache.getFileCache(app.vault.getAbstractFileByPath(args[0]))?.frontmatter;`,
          NOTE,
        ),
      { timeout: 10000 },
    );
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
      NOTE,
    );
    await browser.$(".csvd-dashboard .csvd-segment-tile").waitForExist({ timeout: 10000 });
    const confirmed = await statusCount("Confirmed");
    await expect(browser.$(".csvd-dashboard .csvd-segment-count")).toHaveText(String(confirmed));
    await expect(browser.$(".csvd-dashboard .csvd-segment-tile")).toHaveElementClass(
      "csvd-color-green",
    );
    await expect(browser.$(".csvd-dashboard .csvd-widget-error-text")).toHaveText(
      "Unknown segment “Nothing like this” in Collaborations",
    );
    const names = () =>
      browser.execute(() =>
        [...document.querySelectorAll(".csvd-dashboard .csvd-segment-mini-name")].map(
          (el) => el.textContent,
        ),
      );
    expect(await names()).toEqual(["Confirmed deals"]);

    // A new, pinned segment shows up without touching the dashboard.
    await obsidian(
      `const f = app.vault.getAbstractFileByPath(args[0]);
       const db = await plugin.store.load(f);
       db.schema.views = [...db.schema.views, {
         id: "vrequested",
         name: "Requested deals",
         columns: ["Title", "Status"],
         filter: { join: "and", items: [{ key: "Status", op: "=", value: "Requested" }] },
         icon: "inbox",
         color: "orange",
         pinned: true,
       }];
       db.schemaStored = true;
       await plugin.store.save(f, db);
       return true;`,
      CSV,
    );
    await browser.waitUntil(async () => (await names()).length === 2, { timeout: 10000 });
    expect(await names()).toEqual(["Requested deals", "Confirmed deals"]);
    const requested = await statusCount("Requested");
    await expect(browser.$(".csvd-dashboard .csvd-segment-mini-count")).toHaveText(
      `${requested} of ${await obsidian<number>(
        `return (await plugin.store.load(app.vault.getAbstractFileByPath(args[0]))).size;`,
        CSV,
      )} records`,
    );
    await shot("dashboard-segments");

    // The cards icon: the segment's records only.
    await obsidian(
      `document.querySelector('.csvd-segment-mini [aria-label="Open “Requested deals” as cards"]').click(); return true;`,
    );
    await browser.$(`${DB}[data-mode="card"]`).waitForExist();
    await browser.pause(500);
    await expect(browser.$(`${DB} .csvd-nav-of`)).toHaveText(`of ${requested}`);
    expect(await browser.$(`${DB} .csvd-nav-filtered`).isExisting()).toBe(true);

    // "+": the group form with a prefilled draft.
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
      NOTE,
    );
    await browser.$(".csvd-dashboard .csvd-segment-mini").waitForExist({ timeout: 10000 });
    await obsidian(
      `document.querySelector('.csvd-segment-mini [aria-label="New record in “Requested deals”"]').click(); return true;`,
    );
    await browser.$(".workspace-leaf.mod-active .csvd-groupbar").waitForExist();
    await expect(browser.$(".workspace-leaf.mod-active .csvd-groupbar-name")).toHaveText(
      "Requested deals",
    );
    const draft: { isNew: boolean; status: string } = await obsidian(`
      const v = plugin.activeDatabaseView();
      return { isNew: v.draftIsNew, status: v.draft ? v.draft[v.db.header.indexOf("Status")] : "" };
    `);
    expect(draft).toEqual({ isNew: true, status: "Requested" });
    await obsidian(`plugin.activeDatabaseView().discardDraft?.(); return true;`);
  });

  it("lists segments in the segments overview and opens them", async () => {
    // A segment of its own: open requests, pinned, with an icon and a color.
    const total: { requested: number; all: number } = await obsidian(
      `
      const f = app.vault.getAbstractFileByPath(args[0]);
      const db = await plugin.store.load(f);
      db.schema.views = (db.schema.views ?? []).filter((v) => v.id !== "vrequests");
      db.schema.views.push({
        id: "vrequests",
        name: "Open requests",
        columns: db.schema.fields.filter((x) => x.visible.table).map((x) => x.key),
        filter: { join: "and", items: [{ key: "Status", op: "=", value: "Requested" }] },
        icon: "hourglass",
        color: "orange",
        description: "Brands waiting for an answer.",
        pinned: true,
      });
      db.schemaStored = true;
      await plugin.store.save(f, db);
      const rows = db.column("Status");
      return { requested: rows.filter((s) => s === "Requested").length, all: rows.length };
    `,
      `${FOLDER}/Collaborations.csv`,
    );
    expect(total.requested).toBeGreaterThan(0);

    const card = `[...document.querySelectorAll(".csvd-segment-card")].filter((c) => c.offsetParent)
        .find((c) => c.querySelector(".csvd-catalog-card-name").textContent === "Open requests")`;
    const openOverview = async () => {
      await obsidian(
        `app.commands.executeCommandById("csv-dashboard:open-segments"); return true;`,
      );
      await browser.waitUntil(() => obsidian<boolean>(`return !!(${card});`), { timeout: 10000 });
      await browser.pause(300);
    };
    await openOverview();
    const tile: { count: string; filter: string; color: string | null; pinned: boolean } =
      await obsidian(`
      const c = ${card};
      return {
        count: c.querySelector(".csvd-segment-count").textContent,
        filter: c.querySelector(".csvd-segment-filter").textContent,
        color: c.getAttribute("data-color"),
        pinned: !!c.querySelector(".csvd-segment-pin"),
      };
    `);
    expect(tile.count).toBe(`${total.requested} of ${total.all} records`);
    expect(tile.filter).toContain("Requested");
    expect(tile.color).toBe("orange");
    expect(tile.pinned).toBe(true);
    await shot("overview-segments");

    // ⋯ → Icon and color…: the modal shows the segment's looks.
    await obsidian(`${card}.querySelector('[aria-label="More options"]').click(); return true;`);
    await browser.pause(300);
    await obsidian(`
      [...document.querySelectorAll(".menu .menu-item")]
        .find((i) => i.textContent.includes("Icon and color")).click();
      return true;
    `);
    await browser.$(".csvd-segment-looks").waitForExist();
    const looks: { icon: string; active: string | null } = await obsidian(`
      const m = document.querySelector(".csvd-segment-looks");
      return {
        icon: m.querySelector('input[aria-label="Icon name"]').value,
        active: m.querySelector(".csvd-segment-swatch.is-active")?.getAttribute("data-color") ?? null,
      };
    `);
    expect(looks).toEqual({ icon: "hourglass", active: "orange" });
    await shot("segment-looks");
    await browser.keys("Escape");
    await browser.pause(300);

    // Cards: the navigator steps through the segment only.
    await obsidian(
      `${card}.querySelector('[aria-label="Open “Open requests” as cards"]').click(); return true;`,
    );
    await browser.$(`${DB}[data-mode="card"]`).waitForExist();
    await browser.pause(500);
    await expect(browser.$(`${DB} .csvd-nav-of`)).toHaveText(`of ${total.requested}`);
    expect(await browser.$(`${DB} .csvd-nav-filtered`).isExisting()).toBe(true);

    // "+": a new record in the segment's group form, prefilled.
    await openOverview();
    await obsidian(
      `${card}.querySelector('[aria-label$="in “Open requests”"]').click(); return true;`,
    );
    const G = ".workspace-leaf.mod-active .csvd-groupbar";
    await browser.$(G).waitForExist();
    await expect(browser.$(`${G} .csvd-groupbar-name`)).toHaveText("Open requests");
    const draft: { isNew: boolean; status: string } = await obsidian(`
      const v = plugin.activeDatabaseView();
      return { isNew: v.draftIsNew, status: v.draft ? v.draft[v.db.header.indexOf("Status")] : "" };
    `);
    expect(draft).toEqual({ isNew: true, status: "Requested" });
    await obsidian(`plugin.activeDatabaseView().discardDraft?.(); return true;`);

    // The databases overview counts the segments; the link narrows the segments overview.
    await obsidian(`app.commands.executeCommandById("csv-dashboard:open-databases"); return true;`);
    await browser.pause(800);
    const link: string = await obsidian(`
      const search = [...document.querySelectorAll(".csvd-catalog-search input")].find((x) => x.offsetParent);
      search.value = "";
      search.dispatchEvent(new Event("input"));
      const c = [...document.querySelectorAll(".csvd-catalog-card")].filter((x) => x.offsetParent)
        .find((x) => x.querySelector(".csvd-catalog-card-name").textContent === "Collaborations");
      const l = c.querySelector(".csvd-catalog-segments-link");
      const text = l.textContent;
      l.click();
      return text;
    `);
    expect(link).toMatch(/^\d+ segments?$/);
    await browser.pause(800);
    const scoped: { chip: string; databases: string[] } = await obsidian(`
      const chip = [...document.querySelectorAll(".csvd-catalog-scope-chip")].find((x) => x.offsetParent);
      const names = [...document.querySelectorAll(".csvd-segment-card .csvd-catalog-card-context")]
        .filter((x) => x.offsetParent).map((x) => x.textContent);
      return { chip: chip ? chip.textContent : "", databases: [...new Set(names)] };
    `);
    expect(scoped.chip).toBe("Collaborations");
    expect(scoped.databases).toEqual(["Collaborations"]);
    const button = (label: string) =>
      `[...document.querySelectorAll('.csvd-catalog-layout [aria-label="${label}"]')].find((b) => b.offsetParent).click();`;
    await obsidian(`${button("Show as table")} return true;`);
    await browser.pause(300);
    await shot("overview-segments-table");
    await obsidian(`
      ${button("Show as tiles")}
      [...document.querySelectorAll(".csvd-catalog-scope-chip")].find((x) => x.offsetParent).click();
      return true;
    `);

    // "Open segment…": the quick switcher opens the segment as a table.
    await obsidian(`app.commands.executeCommandById("csv-dashboard:open-segment"); return true;`);
    await browser.$(".prompt-input").waitForExist({ timeout: 10000 });
    await browser.$(".prompt-input").setValue("open requests");
    await browser.pause(300);
    await browser.keys("Enter");
    await browser.$(`${DB}[data-mode="table"]`).waitForExist();
    await browser.pause(500);
    await expect(browser.$(`${DB} .csvd-viewbar-name`)).toHaveText("Open requests");
  });

  it("renders links in text fields and opens them", async () => {
    // The notes of a brand get Markdown: a wikilink and a web link.
    const key: string = await obsidian(
      `
      const f = app.vault.getAbstractFileByPath(args[0]);
      const db = await plugin.store.load(f);
      const field = db.field("Notes");
      db.set(0, field.key, "See [[Welcome]] and [the site](https://example.com)");
      await plugin.store.save(f, db);
      return field.key;
    `,
      `${FOLDER}/Brands.csv`,
    );
    await open("Brands.csv", "card", "1");
    const link = browser.$(`${DB} .csvd-markdown a.internal-link`);
    await link.waitForExist({ timeout: 5000 });
    await expect(link).toHaveText("Welcome");
    expect(await browser.$(`${DB} .csvd-markdown a.external-link`).isExisting()).toBe(true);
    await shot("card-text-links");

    // The table shows the link on one line, and a click opens the note.
    await open("Brands.csv", "table");
    const cellLink = browser.$(`${DB} .csvd-inline-md a.internal-link`);
    await cellLink.waitForExist({ timeout: 5000 });
    await cellLink.click();
    await browser.pause(600);
    const opened: string = await obsidian(`return app.workspace.getActiveFile()?.path ?? "";`);
    expect(opened).toBe("Welcome.md");
    expect(key).not.toBe("");

    // A one-line text field renders its link too.
    await obsidian(
      `
      const f = app.vault.getAbstractFileByPath(args[0]);
      const db = await plugin.store.load(f);
      db.field("Notes").type = "text";
      db.set(0, "Notes", "[[Welcome]]");
      db.schemaStored = true;
      await plugin.store.save(f, db);
      return true;
    `,
      `${FOLDER}/Brands.csv`,
    );
    await open("Brands.csv", "card", "1");
    const textLink = browser.$(`${DB} .csvd-inline-md a.internal-link`);
    await textLink.waitForExist({ timeout: 5000 });
    await textLink.click();
    await browser.pause(600);
    expect(await obsidian(`return app.workspace.getActiveFile()?.path ?? "";`)).toBe("Welcome.md");
  });

  it("opens the linked record from a relation chip", async () => {
    // The brand chip of a collaboration opens the brand as a card — in the
    // card and in the table (regression: 0.4.0's link handler swallowed it).
    for (const mode of ["card", "table"]) {
      await open("Collaborations.csv", mode, "101");
      const chip = browser.$(`${DB} .csvd-chip-link:not(.is-unresolved)`);
      await chip.waitForExist({ timeout: 5000 });
      await expect(chip).toHaveText("Bloom Oat Drinks");
      await chip.click();
      await browser.pause(600);
      expect(await obsidian(`return app.workspace.getActiveFile()?.path ?? "";`)).toBe(
        `${FOLDER}/Brands.csv`,
      );
      await expect(browser.$(`${DB}[data-mode="card"] .csvd-card-title`)).toHaveText(
        "Bloom Oat Drinks",
      );
    }
  });

  it("deletes a record from the card and undoes it", async () => {
    // The file as saved: save the open view first, then read the CSV.
    const text = (): Promise<string> =>
      obsidian(
        `
        const v = plugin.activeDatabaseView();
        if (v) await v.save();
        return await app.vault.read(app.vault.getAbstractFileByPath(args[0]));
      `,
        `${FOLDER}/Messages.csv`,
      );
    const ids = (): Promise<string[]> =>
      obsidian(`
        const db = plugin.activeDatabaseView().db;
        const out = [];
        for (let r = 0; r < db.size; r++) out.push(db.get(r, "id"));
        return out;
      `);
    await open("Messages.csv", "card", "1");
    const original = await text();
    const before = await ids();
    const last = before[before.length - 1];
    await open("Messages.csv", "card", last);
    const del = browser.$(`${DB} .csvd-card-delete`);
    await del.waitForExist({ timeout: 5000 });
    await expect(del).toHaveText("Delete");

    // Deleting asks nothing; the notice offers Undo.
    await del.click();
    await browser.pause(300);
    expect(await ids()).toEqual(before.slice(0, -1));
    const undo = browser.$(".csvd-undo-notice-btn");
    await undo.waitForExist({ timeout: 3000 });
    await shot("card-delete-undo");
    await undo.click();
    await browser.pause(300);
    expect(await ids()).toEqual(before);
    expect(await text()).toBe(original);

    // Again, with the toolbar: undo, redo, undo.
    await browser.$(`${DB} .csvd-card-delete`).click();
    await browser.pause(300);
    await browser.$(`${DB} .csvd-action-undo`).click();
    await browser.pause(300);
    expect(await ids()).toEqual(before);
    await browser.$(`${DB} .csvd-action-redo`).click();
    await browser.pause(300);
    expect(await ids()).toEqual(before.slice(0, -1));
    await browser.$(`${DB} .csvd-action-undo`).click();
    await browser.pause(300);
    expect(await text()).toBe(original);
  });

  it("undoes a saved change in the form and resets a field with Escape", async () => {
    const file = `${FOLDER}/Brands.csv`;
    const text = (): Promise<string> =>
      obsidian(
        `
        const v = plugin.activeDatabaseView();
        if (v) await v.save();
        return await app.vault.read(app.vault.getAbstractFileByPath(args[0]));
      `,
        file,
      );
    const value = (): Promise<string> =>
      obsidian(`return plugin.activeDatabaseView().db.get(1, "Contact person");`);
    await open("Brands.csv", "form", "2");
    const original = await text();
    const was = await value();
    const input = browser.$(`${DB} .csvd-form-field[data-key="Contact person"] input`);
    const MOD = process.platform === "darwin" ? "Meta" : "Control";
    // Type like a person: select all, then type over it (setValue clears with
    // a change event of its own, which no person triggers).
    const typeOver = async (text: string) => {
      await input.click();
      await browser.keys([MOD, "a"]);
      await browser.keys(text.split(""));
    };

    // Typing, then Escape: the value before comes back and nothing is saved.
    await typeOver("Someone else");
    await expect(browser.$(`${DB} .csvd-action-undo.is-reset`)).toExist();
    await browser.keys("Escape");
    await browser.pause(300);
    await expect(input).toHaveValue(was);
    expect(await value()).toBe(was);
    expect(await text()).toBe(original);

    // Leaving the field saves; Undo in the toolbar turns exactly that back.
    await typeOver("Tom Ellery-Brown");
    await browser.keys("Tab");
    await browser.pause(300);
    expect(await value()).toBe("Tom Ellery-Brown");
    // The notice sits at the top right for a while; use its Undo.
    await browser.$(".csvd-undo-notice-btn").click();
    await browser.pause(400);
    expect(await value()).toBe(was);
    expect(await text()).toBe(original);

    // Mod+Shift+Z / Mod+Z outside a text field. Sent as key events: the
    // sandbox's keyboard layout turns WebDriver's "z" into another letter.
    const press = (key: string, shift: boolean) =>
      obsidian(
        `const mac = document.body.hasClass("mod-macos"); document.body.dispatchEvent(new KeyboardEvent("keydown", { key: args[0], code: "KeyZ", metaKey: mac, ctrlKey: !mac, shiftKey: args[1], bubbles: true, cancelable: true })); return true;`,
        key,
        shift,
      );
    await browser.$(`${DB} .csvd-toolbar-name`).click();
    await press("Z", true);
    await browser.pause(400);
    expect(await value()).toBe("Tom Ellery-Brown");
    await press("z", false);
    await browser.pause(400);
    expect(await value()).toBe(was);
    expect(await text()).toBe(original);
  });

  it("links an existing record from the card and unlinks it", async () => {
    const brandOf = (id: string): Promise<string> =>
      obsidian(
        `
        const f = app.vault.getAbstractFileByPath(args[0]);
        const db = await plugin.store.load(f);
        return db.get(db.rowById(args[1]), "Brand");
      `,
        `${FOLDER}/Collaborations.csv`,
        id,
      );
    const brandsText = (): Promise<string> =>
      obsidian(
        `return await app.vault.read(app.vault.getAbstractFileByPath(args[0]));`,
        `${FOLDER}/Brands.csv`,
      );
    expect(await brandOf("102")).toBe("2");
    const brandsBefore = await brandsText();

    // Bloom Oat Drinks: link "Sunday sourdough", which belongs to another brand.
    await open("Brands.csv", "card", "1");
    const section = async () => {
      const all = await browser.$$(`${DB} .csvd-backlinks`);
      for (const s of all)
        if (/collaborations/i.test(await s.$(".csvd-backlinks-head").getText())) return s;
      throw new Error("no Collaborations section");
    };
    await (await section()).$(".csvd-backlinks-link").click();
    const input = browser.$(".csvd-record-picker input");
    await input.waitForExist({ timeout: 5000 });
    await input.setValue("sunday sour");
    await browser.pause(300);
    const texts: string[] = await browser.execute(() =>
      [...document.querySelectorAll(".csvd-record-picker .suggestion-item")].map(
        (el) => el.textContent ?? "",
      ),
    );
    const hit = texts.findIndex((t) => t.includes("Sunday sourdough"));
    expect(hit).toBeGreaterThan(-1);
    expect(texts[hit]).toContain("Linked to Golden Crumb Bakery");
    await shot("card-link-existing");
    await browser.$$(".csvd-record-picker .suggestion-item")[hit].click();

    // A single link is never replaced without asking.
    const move = browser.$(".csvd-confirm button.mod-cta");
    await move.waitForExist({ timeout: 5000 });
    await move.click();
    await browser.pause(800);
    expect(await brandOf("102")).toBe("1");
    expect(await brandsText()).toBe(brandsBefore);
    // Unlink keeps the collaboration, only its Brand is emptied.
    const marked: boolean = await browser.execute((sel: string) => {
      const row = [...document.querySelectorAll(`${sel} .csvd-backlink`)].find(
        (el) => el.querySelector(".csvd-backlink-title")?.textContent === "Sunday sourdough",
      );
      row?.setAttribute("data-test", "linked");
      return !!row;
    }, DB);
    expect(marked).toBe(true);
    const linked = browser.$(`${DB} .csvd-backlink[data-test="linked"]`);
    await linked.moveTo();
    await linked.$(".csvd-backlink-unlink").click();
    await browser.pause(800);
    expect(await brandOf("102")).toBe("");
    expect(await brandsText()).toBe(brandsBefore);

    // The table's relation cell opens the same search.
    await open("Collaborations.csv", "table");
    await browser.execute((sel: string) => {
      const tr = [...document.querySelectorAll(`${sel} tr.csvd-tr`)].find((el) =>
        el.textContent?.includes("Sunday sourdough"),
      );
      tr?.querySelector('td[data-key="Brand"]')?.setAttribute("data-test", "brand");
    }, DB);
    await browser.$(`${DB} td[data-test="brand"]`).doubleClick();
    const tableInput = browser.$(".csvd-record-picker input");
    await tableInput.waitForExist({ timeout: 5000 });
    await tableInput.setValue("golden crumb");
    await browser.pause(300);
    await browser.keys("Enter");
    await browser.pause(300);
    await expect(browser.$(`${DB} td[data-test="brand"]`)).toHaveText(
      expect.stringContaining("Golden Crumb Bakery"),
    );
    // Save now instead of waiting for Obsidian's delayed save.
    await obsidian(`await app.workspace.activeLeaf.view.save(); return true;`);
    await browser.pause(300);
    expect(await brandOf("102")).toBe("2");
  });

  it("has no errors in the console", async () => {
    const logs: any[] = await browser.getLogs("browser").catch(() => []);
    const errors = logs.filter((l) => l.level === "SEVERE" && !/favicon|net::/.test(l.message));
    if (errors.length) console.log(errors.map((e) => e.message).join("\n"));
    expect(errors.length).toBe(0);
  });
});
