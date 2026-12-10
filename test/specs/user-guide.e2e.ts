/**
 * Takes every screenshot of the User Guide (docs/) in a sandboxed Obsidian
 * with the sample vault (test/vaults/sample — made-up data only). Run with
 * `npm run docs:screenshots`; images go straight into docs/images/, so a
 * `git diff` shows what changed. The vault is a temporary copy, so the edits
 * made here never touch the repository.
 */

import * as fs from "fs";
import * as path from "path";

declare const browser: any;
declare function describe(title: string, fn: () => void): void;
declare function it(title: string, fn: () => Promise<void>): void;
declare function before(fn: () => Promise<void>): void;

const OUT = path.resolve("docs/images");
const FOLDER = "Mia's Kitchen";
const ROOT = ".workspace-split.mod-root";
const DB = ".workspace-leaf.mod-active .csvd-view";
let mobile = false;

const pause = (ms: number) => browser.pause(ms);

function obsidian<T>(source: string, ...args: unknown[]): Promise<T> {
  return browser.executeObsidian(
    ({ app }: any, src: string, rest: unknown[]) =>
      // eslint-disable-next-line no-new-func
      new Function("app", "plugin", "args", `return (async () => { ${src} })()`)(
        app,
        app.plugins.plugins["csv-dashboard"],
        rest,
      ),
    source,
    args,
  );
}

/** Saves a screenshot of an element (default: the main editor area). */
async function shot(name: string, selector = ROOT, out = OUT): Promise<void> {
  fs.mkdirSync(out, { recursive: true });
  // Park the pointer in a corner so no tooltip or hover state shows up.
  await browser
    .action("pointer")
    .move({ x: 1, y: 1 })
    .perform()
    .catch(() => undefined);
  // Drop leftover notices (e.g. "Undone: …" from an earlier step). Plain DOM,
  // so it also works in the separate settings window.
  await browser.execute(() => document.querySelectorAll(".notice").forEach((n) => n.remove()));
  await pause(500);
  const file = path.join(out, `${mobile ? "mobile-" : ""}${name}.png`);
  if (mobile && selector === ROOT) await browser.saveScreenshot(file);
  else await browser.$(selector).saveScreenshot(file);
}

async function open(file: string, mode: string, record?: string, folder = FOLDER): Promise<void> {
  await closeModals();
  await obsidian(
    `const f = app.vault.getAbstractFileByPath(args[0]); await plugin.openDatabase(f, { mode: args[1], record: args[2] });`,
    `${folder}/${file}`,
    mode,
    record,
  );
  await browser.$(`${DB}[data-mode="${mode}"]`).waitForExist();
  await pause(700);
}

async function closeModals(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    if (!(await browser.$(".modal-container").isExisting())) return;
    await browser.keys("Escape");
    await pause(300);
  }
}

describe("User Guide screenshots", () => {
  before(async () => {
    mobile = await browser.execute(() => document.body.classList.contains("is-mobile"));
    // "What's new" greets the fresh sandbox: take its picture, then close it.
    const whatsNew = browser.$(".csvd-whats-new-modal");
    await whatsNew.waitForExist({ timeout: 10000 }).catch(() => null);
    if (await whatsNew.isExisting()) {
      if (!mobile) await shot("whats-new", ".modal-container .modal");
      await obsidian(
        `document.querySelector(".csvd-whats-new-modal .modal-close-button")?.click(); return true;`,
      );
      await pause(300);
    }
    await obsidian(`
      app.workspace.leftSplit?.collapse?.();
      app.workspace.rightSplit?.collapse?.();
      return true;`);
    await pause(500);
  });

  it("card view", async () => {
    await open("Brands.csv", "card", "1");
    await shot("card");
    await open("Brands.csv", "card", "5");
    // The linked records, not the graph under them.
    await obsidian(
      `document.querySelector(".workspace-leaf.mod-active .csvd-backlinks")?.scrollIntoView({ block: "start" }); return true;`,
    );
    await shot("card-related");
    await open("Brands.csv", "card", "6");
    await shot("card-missing-image");
    await open("Brands.csv", "card", "9");
    await shot("card-default-image");
  });

  it("table view", async () => {
    await open("Brands.csv", "table");
    await shot("table");
    await open("Collaborations.csv", "table");
    await shot("table-relations");
  });

  it("form view and validation", async () => {
    await open("Brands.csv", "form", "4");
    await shot("form");
    const email = await browser.$(`${DB} .csvd-form-field[data-key="Email"] input`);
    await email.click();
    await browser.keys(["End"]);
    await browser.keys(" oops");
    await browser.keys("Tab");
    await pause(300);
    await shot("form-validation");
    await obsidian(
      `document.querySelector('.workspace-leaf.mod-active .csvd-form-field[data-key="Email"] input').value = "daniel@copperpan.example.com"; return true;`,
    );
    await open("Messages.csv", "form", "4");
    await shot("form-relation");
  });

  it("new record", async () => {
    await open("Messages.csv", "form", "1");
    await browser.$(`${DB} .csvd-action-primary`).click();
    await pause(500);
    await shot("form-new");
  });

  it("form layout editor", async () => {
    await open("Brands.csv", "form", "1");
    await browser.$(`${DB} .csvd-action[aria-label="Edit form layout"]`).click();
    await pause(500);
    await shot("layout-editor");
    await browser.$(`${DB} .csvd-action[aria-label="Done editing layout"]`).click();
  });

  it("search", async () => {
    await open("Brands.csv", "table");
    await browser.$(`${DB} .csvd-action[aria-label^="Search"]`).click();
    await browser.$(`${DB} .csvd-search-input`).setValue("green");
    await pause(400);
    await shot("search");
    await browser.keys("Escape");
    await browser.keys("Escape");
  });

  it("field configurator", async () => {
    await obsidian(
      `await plugin.configureFields(app.vault.getAbstractFileByPath(args[0])); return true;`,
      `${FOLDER}/Collaborations.csv`,
    );
    await pause(800);
    await shot("configure-database", ".modal");
    // On phones the details replace the list: go back to "All fields" first,
    // otherwise the second field is never found and both shots look the same.
    const selectField = (label: string) =>
      obsidian(
        `document.querySelector(".modal .csvd-se-back")?.click();
        await new Promise((r) => setTimeout(r, 300));
        const row = [...document.querySelectorAll(".modal .csvd-se-row[data-uid]")]
          .find((r) => r.querySelector(".csvd-se-row-label")?.textContent.trim() === args[0]);
        if (!row) throw new Error("Field not found: " + args[0]);
        row.click();
        return true;`,
        label,
      );
    await selectField("Fee");
    await pause(500);
    await shot("configure-field", ".modal");
    await selectField("Status");
    await pause(500);
    await shot("configure-choices", ".modal");
    await closeModals();
  });

  it("dashboard", async () => {
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
      `${FOLDER}/Dashboard.md`,
    );
    await browser.$(".csvd-dashboard").waitForExist();
    await pause(1000);
    await shot("dashboard");
    await obsidian(
      `document.querySelector(".csvd-dashboard-view").scrollTop = 10000; return true;`,
    );
    await shot("dashboard-widgets");
    await obsidian(
      `const l = app.workspace.getMostRecentLeaf(); await l.view.openAsNote(); return true;`,
    );
    await pause(800);
    await shot("dashboard-as-note");
  });

  it("dialogs and settings", async () => {
    if (mobile) return;
    await open("Brands.csv", "card", "1");
    await obsidian(
      `plugin.newDatabase(app.vault.getAbstractFileByPath(args[0])); return true;`,
      FOLDER,
    );
    await pause(500);
    await shot("new-database", ".modal");
    await closeModals();
    await obsidian(
      `app.commands.executeCommandById("csv-dashboard:create-dashboard"); return true;`,
    );
    await pause(700);
    await shot("create-dashboard", ".modal");
    await closeModals();
    await obsidian(
      `app.setting.open(); await new Promise((r) => setTimeout(r, 800)); app.setting.openTabById("csv-dashboard"); await new Promise((r) => setTimeout(r, 500)); return true;`,
    );
    const main = await browser.getWindowHandle();
    for (const h of await browser.getWindowHandles()) {
      await browser.switchToWindow(h);
      if (await browser.$(".mod-settings").isExisting()) break;
    }
    if (await browser.$(".mod-settings").isExisting()) {
      await pause(600);
      await shot("settings", ".mod-settings");
    } else console.log("Settings window not found; skipping that screenshot.");
    await browser.switchToWindow(main);
    await obsidian(`app.setting.close(); return true;`);
  });

  // The step-by-step guides: setting up a relation and a lookup, the record
  // picker, linking from the card, a fresh starter dashboard, the undo notice.
  it("step by step: link two databases", async () => {
    if (mobile) return;
    await obsidian(
      `await plugin.configureFields(app.vault.getAbstractFileByPath(args[0])); return true;`,
      `${FOLDER}/Collaborations.csv`,
    );
    await pause(800);
    await obsidian(`
      const row = [...document.querySelectorAll(".modal .csvd-se-row[data-uid]")]
        .find((r) => r.querySelector(".csvd-se-row-label")?.textContent.trim() === "Brand");
      row?.click();
      await new Promise((r) => setTimeout(r, 400));
      const heading = [...document.querySelectorAll(".modal .setting-item-heading")]
        .find((h) => h.textContent.trim() === "Relation");
      heading?.scrollIntoView({ block: "start" });
      document.activeElement?.blur();
      return true;`);
    await pause(500);
    await shot("relation-setup", ".modal");
    await obsidian(`
      const name = document.querySelector(".modal .csvd-se-add-name");
      name.value = "Brand email";
      name.dispatchEvent(new Event("input"));
      const type = document.querySelector(".modal .csvd-se-add-type");
      type.value = "lookup";
      type.dispatchEvent(new Event("change"));
      document.querySelector(".modal .csvd-se-add-button").click();
      await new Promise((r) => setTimeout(r, 500));
      const pick = async (label, value) => {
        const item = [...document.querySelectorAll(".modal .setting-item")]
          .find((s) => s.querySelector(".setting-item-name")?.textContent.trim() === label);
        const sel = item?.querySelector("select");
        if (!sel) return;
        sel.value = value;
        sel.dispatchEvent(new Event("change"));
        await new Promise((r) => setTimeout(r, 600));
      };
      await pick("Relation", "Brand");
      await pick("Field to show", "Email");
      const heading = [...document.querySelectorAll(".modal .setting-item-heading")]
        .find((h) => h.textContent.trim() === "Lookup");
      heading?.scrollIntoView({ block: "start" });
      return true;`);
    await pause(500);
    await shot("lookup-setup", ".modal");
    // Cancel asks "Discard changes?" — close without saving.
    await obsidian(`
      [...document.querySelectorAll(".modal button")].find((b) => b.textContent.trim() === "Cancel")?.click();
      await new Promise((r) => setTimeout(r, 400));
      document.querySelector(".modal button.mod-warning")?.click();
      await new Promise((r) => setTimeout(r, 400));
      return true;`);
    await closeModals();

    await open("Messages.csv", "form", "4");
    await browser
      .$(`${DB} .csvd-form-field[data-key="Brand"] .csvd-relation-add:not(.csvd-relation-new)`)
      .click();
    await browser.$(".prompt").waitForExist();
    await pause(500);
    await shot("record-picker", ".prompt");
    await closeModals();

    await open("Brands.csv", "card", "1");
    await obsidian(`
      const sec = [...document.querySelectorAll(".workspace-leaf.mod-active .csvd-backlinks")]
        .find((x) => x.querySelector(".csvd-backlinks-head")?.textContent.includes("Collaborations"));
      sec?.querySelector(".csvd-backlinks-link")?.click();
      return true;`);
    await browser.$(".prompt").waitForExist();
    await browser.keys("sun".split(""));
    await pause(500);
    await shot("link-existing", ".prompt");
    await closeModals();
  });

  it("step by step: a starter dashboard", async () => {
    if (mobile) return;
    await open("Brands.csv", "card", "1");
    await obsidian(
      `app.commands.executeCommandById("csv-dashboard:create-dashboard"); return true;`,
    );
    await browser.$(".modal button.mod-cta").waitForExist();
    await pause(500);
    await browser.$(".modal button.mod-cta").click();
    await browser.$(".csvd-dashboard").waitForExist();
    await pause(1200);
    await shot("starter-dashboard");
  });

  it("step by step: undo", async () => {
    await open("Brands.csv", "card", "7");
    await browser.$(`${DB} .csvd-card-delete`).click();
    await browser.$(".csvd-undo-notice-btn").waitForExist();
    await pause(300);
    const file = path.join(OUT, `${mobile ? "mobile-" : ""}undo-notice.png`);
    await browser.saveScreenshot(file);
    await browser.$(".csvd-undo-notice-btn").click();
    await pause(500);
  });

  // The Cooking Class (0.5): a relation within one database, the table as a
  // board, and the dashboard's grouped list, board, flow and search.
  it("cooking class", async () => {
    if (mobile) return;
    await open("Lessons.csv", "card", "5", "Cooking Class");
    await obsidian(
      `document.querySelector(".workspace-leaf.mod-active .csvd-card-flow")?.scrollIntoView({ block: "center" }); return true;`,
    );
    await pause(600);
    await shot("card-flow");
    await open("Lessons.csv", "table", undefined, "Cooking Class");
    await obsidian(`plugin.activeDatabaseView().selectView("vboard"); return true;`);
    await pause(700);
    await shot("table-board");
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
      "Cooking Class/Dashboard.md",
    );
    await browser.$(".csvd-dashboard .csvd-widget-flow").waitForExist();
    await pause(1000);
    await obsidian(
      `document.querySelector(".csvd-widget-list.csvd-widget")?.scrollIntoView({ block: "start" }); return true;`,
    );
    await pause(500);
    await shot("dashboard-groups-board");
    await obsidian(
      `document.querySelector(".csvd-widget-flow")?.scrollIntoView({ block: "start" }); return true;`,
    );
    await pause(500);
    await shot("dashboard-flow");
    await obsidian(`document.querySelector(".csvd-dashboard-view").scrollTop = 0; return true;`);
    const input = browser.$(".csvd-dashboard .csvd-search-input");
    await input.click();
    await browser.keys("creme".split(""));
    await pause(1200);
    await shot("dashboard-search");
    await browser.keys("Escape");
    await pause(500);
  });

  // The example dashboards and the graph (0.5).
  it("example dashboards and the graph", async () => {
    if (mobile) return;
    const note = async (p: string) => {
      await closeModals();
      await obsidian(
        `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
        p,
      );
      await browser.$(".csvd-dashboard").waitForExist();
      await pause(1500);
    };
    const scrollTo = async (selector: string) => {
      await obsidian(
        `document.querySelector(args[0])?.scrollIntoView({ block: "start" }); return true;`,
        selector,
      );
      await pause(600);
    };
    await note("Mia's Kitchen/Deal pipeline.md");
    await scrollTo(".csvd-dashboard .csvd-widget-filter");
    await shot("dashboard-pipeline");
    await note("Mia's Kitchen/Network.md");
    await scrollTo(".csvd-dashboard .csvd-widget-graph");
    await shot("dashboard-graph");
    await note("Home Library/Reading room.md");
    await shot("dashboard-reading-room");
    await open("Brands.csv", "card", "1");
    await obsidian(
      `document.querySelector(".workspace-leaf.mod-active .csvd-card-graph")?.scrollIntoView({ block: "center" }); return true;`,
    );
    await pause(800);
    await shot("card-graph");
  });

  // Sources of the README hero image (python3 scripts/hero.py): an everyday
  // list — the Home Library — rather than the business example.
  it("hero image sources", async () => {
    const out = path.resolve("assets/hero-src");
    if (mobile) {
      await open("Books.csv", "card", "1", "Home Library");
      await shot("card", ROOT, out);
      return;
    }
    await obsidian(
      `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
      "Home Library/Dashboard.md",
    );
    await browser.$(".csvd-dashboard").waitForExist();
    await pause(1000);
    await shot("dashboard", ROOT, out);
  });
});
