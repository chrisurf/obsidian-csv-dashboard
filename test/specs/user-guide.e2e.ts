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

/**
 * A mark on a guide picture: a frame around an element and a numbered badge,
 * optionally with a short label. The guide's text explains the numbers.
 */
interface Mark {
  /** CSS selector of the element to frame. */
  at: string;
  /** Only the first match whose text contains this. */
  has?: string;
  /** Frame every match together (e.g. a row of ribbon icons). */
  all?: boolean;
  /** Short label next to the number. */
  label?: string;
  /** Where the badge sits: on the frame's corner, or above / below / left / right of it. */
  pos?: "corner" | "above" | "below" | "left" | "right";
  /** The number shown; 0 for none (default: the mark's place in the list). */
  n?: number;
}

/** Draws marks over the window; they stay until `unmark()` or the next `mark()`. */
async function mark(marks: Mark[]): Promise<void> {
  const missing: string[] = await browser.execute((list: Mark[]) => {
    const COLOR = "#ff6a1a";
    document.querySelector(".guide-marks")?.remove();
    const layer = document.createElement("div");
    layer.className = "guide-marks";
    Object.assign(layer.style, {
      position: "fixed",
      inset: "0",
      zIndex: "99999",
      pointerEvents: "none",
    });
    document.body.appendChild(layer);
    const lost: string[] = [];
    const W = window.innerWidth;
    const H = window.innerHeight;
    list.forEach((m, i) => {
      let els = [...document.querySelectorAll<HTMLElement>(m.at)].filter(
        (e) => e.offsetParent || e.getClientRects().length,
      );
      if (m.has) els = els.filter((e) => e.textContent?.includes(m.has!));
      if (!m.all) els = els.slice(0, 1);
      if (!els.length) {
        lost.push(m.at + (m.has ? ` (${m.has})` : ""));
        return;
      }
      const rects = els.map((e) => e.getBoundingClientRect());
      const pad = 4;
      const r = {
        left: Math.max(2, Math.min(...rects.map((x) => x.left)) - pad),
        top: Math.max(2, Math.min(...rects.map((x) => x.top)) - pad),
        right: Math.min(W - 2, Math.max(...rects.map((x) => x.right)) + pad),
        bottom: Math.min(H - 2, Math.max(...rects.map((x) => x.bottom)) + pad),
      };
      const frame = document.createElement("div");
      Object.assign(frame.style, {
        position: "fixed",
        left: `${r.left}px`,
        top: `${r.top}px`,
        width: `${r.right - r.left}px`,
        height: `${r.bottom - r.top}px`,
        border: `3px solid ${COLOR}`,
        borderRadius: "10px",
        boxShadow: "0 0 0 3px rgba(255, 106, 26, 0.25)",
        boxSizing: "border-box",
      });
      layer.appendChild(frame);
      const n = m.n ?? i + 1;
      if (!n && !m.label) return;
      const tag = document.createElement("div");
      Object.assign(tag.style, {
        position: "fixed",
        display: "flex",
        alignItems: "center",
        gap: "6px",
        padding: m.label ? "3px 10px 3px 3px" : "0",
        borderRadius: "999px",
        background: COLOR,
        color: "#fff",
        font: "600 14px/1.2 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        whiteSpace: "nowrap",
        boxShadow: "0 2px 6px rgba(0, 0, 0, 0.35)",
      });
      if (n) {
        const num = document.createElement("span");
        num.textContent = String(n);
        Object.assign(num.style, {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "24px",
          height: "24px",
          borderRadius: "50%",
          background: m.label ? "rgba(0, 0, 0, 0.18)" : COLOR,
          font: "700 14px/1 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        });
        tag.appendChild(num);
      }
      if (m.label) tag.appendChild(document.createTextNode(m.label));
      layer.appendChild(tag);
      const t = tag.getBoundingClientRect();
      const gap = 6;
      const cx = (r.left + r.right) / 2 - t.width / 2;
      const cy = (r.top + r.bottom) / 2 - t.height / 2;
      const at = {
        corner: [r.left - t.height / 2, r.top - t.height / 2],
        above: [cx, r.top - t.height - gap],
        below: [cx, r.bottom + gap],
        left: [r.left - t.width - gap, cy],
        right: [r.right + gap, cy],
      }[m.pos ?? "corner"];
      tag.style.left = `${Math.max(4, Math.min(W - t.width - 4, at[0]))}px`;
      tag.style.top = `${Math.max(4, Math.min(H - t.height - 4, at[1]))}px`;
    });
    return lost;
  }, marks);
  if (missing.length) throw new Error(`Nothing to mark: ${missing.join(", ")}`);
}

async function unmark(): Promise<void> {
  await browser.execute(() => document.querySelector(".guide-marks")?.remove());
}

/** Opens a note (a dashboard) in the active tab. */
async function note(file: string): Promise<void> {
  await closeModals();
  await obsidian(
    `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
    file,
  );
  await pause(1200);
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

  // Marked pictures for the getting-started pages: numbered frames show where
  // to click; the page's text explains each number. Desktop only.
  it("marked: after installing", async () => {
    if (mobile) return;
    await note(`${FOLDER}/Dashboard.md`);
    await obsidian(
      `app.vault.setConfig("nativeMenus", false);
      app.workspace.leftSplit.expand();
      const leaf = app.workspace.getLeavesOfType("file-explorer")[0];
      if (leaf) {
        app.workspace.revealLeaf(leaf);
        leaf.view.revealInFolder(app.vault.getAbstractFileByPath(args[0]));
      }
      return true;`,
      `${FOLDER}/Brands.csv`,
    );
    // The sandbox vault's random name says nothing; hide it.
    await browser.execute(() => {
      const style = document.createElement("style");
      style.className = "guide-hide";
      style.textContent =
        ".workspace-drawer-vault-switcher, .workspace-sidedock-vault-profile { visibility: hidden; }";
      document.head.appendChild(style);
    });
    await pause(800);
    await browser
      .$(`.nav-file-title[data-path="${FOLDER}/Brands.csv"]`)
      .click({ button: "right", x: 110 });
    await browser.$(".menu").waitForExist();
    await pause(400);
    await mark([
      {
        at: `.nav-file-title[data-path^="${FOLDER}/"][data-path$=".csv"] .nav-file-title-content`,
        all: true,
        pos: "left",
      },
      { at: ".menu", pos: "corner" },
      {
        at: '.side-dock-ribbon-action[aria-label="Open databases"], .side-dock-ribbon-action[aria-label="Open dashboards"], .side-dock-ribbon-action[aria-label="Open segments"]',
        all: true,
        pos: "below",
      },
    ]);
    await shot("start-explorer", "body");
    await unmark();
    await browser.execute(() => document.querySelector(".guide-hide")?.remove());
    await browser.keys("Escape");
    await obsidian(`app.workspace.leftSplit.collapse(); return true;`);
    await pause(400);
  });

  it("marked: a database's toolbar", async () => {
    if (mobile) return;
    await open("Brands.csv", "table");
    await mark([
      { at: `${DB} .csvd-switch`, pos: "below" },
      { at: `${DB} .csvd-action-undo, ${DB} .csvd-action-redo`, all: true, pos: "below" },
      { at: `${DB} .csvd-action[aria-label^="Search"]`, pos: "below" },
      { at: `${DB} .csvd-action-filter`, pos: "below" },
      { at: `${DB} .csvd-action[aria-label="Configure fields"]`, pos: "below" },
      { at: `${DB} .csvd-action-primary`, pos: "below" },
      { at: `${DB} .csvd-viewbar-picker`, pos: "right" },
    ]);
    await shot("tour-toolbar");
    await unmark();
  });

  it("marked: the Home Library", async () => {
    if (mobile) return;
    const LIB = "Home Library";
    await note(`${LIB}/Dashboard.md`);
    await browser.$(".csvd-dashboard").waitForExist();
    await pause(800);
    await shot("library-dashboard");

    await open("Books.csv", "table", undefined, LIB);
    await shot("library-books");

    // A new book: the empty form (typing would save it and change the counts).
    await open("Books.csv", "form", "13", LIB);
    await browser.$(`${DB} .csvd-action-primary`).click();
    await pause(600);
    await mark([
      { at: `${DB} .csvd-form-field[data-key="Title"]`, pos: "corner" },
      { at: `${DB} .csvd-form-field[data-key="Author"]`, pos: "corner" },
      { at: `${DB} .csvd-form-field[data-key="Status"]`, pos: "corner" },
      { at: `${DB} .csvd-savebar button`, has: "Save", pos: "above" },
    ]);
    await shot("library-new-book");
    await unmark();
    await obsidian(`
      [...document.querySelectorAll(".workspace-leaf.mod-active .csvd-savebar button")]
        .find((b) => b.textContent.trim() === "Discard")?.click();
      return true;`);
    await closeModals();

    // Finishing a book: status, end date, stars.
    await open("Books.csv", "form", "11", LIB);
    await mark([
      { at: `${DB} .csvd-form-field[data-key="Status"]`, pos: "corner" },
      { at: `${DB} .csvd-form-field[data-key="Finished"]`, pos: "corner" },
      { at: `${DB} .csvd-form-field[data-key="Rating"]`, pos: "corner" },
    ]);
    await shot("library-finish-book");
    await unmark();

    // An author's card lists the books that link to it.
    await open("Authors.csv", "card", "2", LIB);
    await obsidian(
      `document.querySelector(".workspace-leaf.mod-active .csvd-backlinks")?.scrollIntoView({ block: "start" }); return true;`,
    );
    await pause(500);
    await mark([
      { at: `${DB} .csvd-backlinks`, pos: "corner" },
      { at: `${DB} .csvd-backlinks-tools`, pos: "left" },
    ]);
    await shot("library-author-card");
    await unmark();
  });

  it("marked: overviews and segments", async () => {
    if (mobile) return;
    await closeModals();
    await obsidian(`app.commands.executeCommandById("csv-dashboard:open-databases"); return true;`);
    await browser.$(".csvd-catalog-card").waitForExist({ timeout: 10000 });
    await pause(800);
    await mark([
      { at: ".csvd-catalog-view .csvd-catalog-search", pos: "below" },
      { at: ".csvd-catalog-view .csvd-catalog-layout", pos: "below" },
      { at: ".csvd-catalog-view .csvd-catalog-star", pos: "corner" },
      { at: ".csvd-catalog-view .csvd-catalog-segments-link", pos: "right" },
    ]);
    await shot("overview-databases");
    await unmark();
    await obsidian(
      `app.commands.executeCommandById("csv-dashboard:open-dashboards"); return true;`,
    );
    await pause(1200);
    await shot("overview-dashboards");

    // A segment of Mia's own: the open requests.
    await obsidian(
      `const f = app.vault.getAbstractFileByPath(args[0]);
      const db = await plugin.store.load(f);
      db.schema.views = (db.schema.views ?? []).filter((v) => v.id !== "vrequests");
      db.schema.views.push({
        id: "vrequests",
        name: "Open requests",
        columns: ["Title", "Brand", "Package", "Status", "Fee"],
        filter: { join: "and", items: [{ key: "Status", op: "=", value: "Requested" }] },
        icon: "hourglass",
        color: "orange",
        description: "Deals waiting for an answer.",
        pinned: true,
      });
      db.schemaStored = true;
      await plugin.store.save(f, db);
      return true;`,
      `${FOLDER}/Collaborations.csv`,
    );
    await pause(500);
    await obsidian(`app.commands.executeCommandById("csv-dashboard:open-segments"); return true;`);
    await pause(1500);
    await shot("overview-segments");

    await open("Collaborations.csv", "table");
    await browser.$(`${DB} .csvd-viewbar-picker`).click();
    await browser.$(".menu").waitForExist();
    await pause(400);
    await mark([
      { at: `${DB} .csvd-viewbar-picker`, pos: "right" },
      { at: ".menu", pos: "right" },
    ]);
    await shot("segment-picker");
    await unmark();
    await browser.keys("Escape");
    await pause(300);
  });

  it("marked: filters", async () => {
    if (mobile) return;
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
    await pause(400);
    await mark([
      { at: `${DB} .csvd-filter-option`, has: "Waiting for reply", pos: "left" },
      { at: `${DB} .csvd-filter-pop .mod-cta`, pos: "below" },
    ]);
    await shot("filter-popover");
    await unmark();
    await browser.$(`${DB} .csvd-filter-pop .mod-cta`).click();
    await pause(500);
    await mark([
      { at: `${DB} th.csvd-th`, has: "Status", pos: "left" },
      { at: `${DB} .csvd-fbar-chip`, pos: "right" },
      { at: `${DB} .csvd-filterbar-btn`, pos: "left" },
    ]);
    await shot("filter-bar");
    await unmark();
    await browser.$(`${DB} .csvd-filterbar-clear`).click();
    await pause(300);

    // Clickable filters on a dashboard.
    await note(`${FOLDER}/Deal pipeline.md`);
    await browser.$(".csvd-dashboard .csvd-filter-button").waitForExist();
    await obsidian(`
      [...document.querySelectorAll(".csvd-dashboard .csvd-filter-button")]
        .find((b) => b.textContent.includes("Posted"))?.click();
      return true;`);
    await pause(1000);
    await obsidian(`document.querySelector(".csvd-dashboard-view").scrollTop = 0; return true;`);
    await pause(300);
    await mark([
      { at: ".csvd-dashboard .csvd-filter-button", has: "Posted", pos: "below" },
      { at: ".csvd-dashboard .csvd-filter-bar", pos: "below" },
      { at: ".csvd-dashboard .csvd-widget-filtered", pos: "left" },
    ]);
    await shot("dashboard-clicked-filter");
    await unmark();
    await obsidian(
      `document.querySelector(".csvd-dashboard .csvd-filter-bar .csvd-filter-chip")?.click(); return true;`,
    );
    await pause(300);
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
