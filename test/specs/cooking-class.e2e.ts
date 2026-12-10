/**
 * End-to-end test of the Cooking Class sample (test/vaults/sample/Cooking
 * Class — made up): relations within one database, sorting by several
 * fields, the table as a board, and the dashboard's grouped list, board,
 * flow and search. Screenshots go to test/artifacts/ for a visual check.
 */

import * as fs from "fs";
import * as path from "path";

declare const browser: any;
declare const expect: any;
declare function describe(title: string, fn: () => void): void;
declare function it(title: string, fn: () => Promise<void>): void;
declare function before(fn: () => Promise<void>): void;

const OUT = path.resolve("test/artifacts");
const FOLDER = "Cooking Class";
const DB = ".workspace-leaf.mod-active .csvd-view";
const DASH = ".workspace-leaf.mod-active .csvd-dashboard";

async function shot(name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await browser.pause(400);
  await browser.saveScreenshot(path.join(OUT, `cooking-${name}.png`));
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

async function openDashboard(): Promise<void> {
  await obsidian(
    `const f = app.vault.getAbstractFileByPath(args[0]); await app.workspace.getLeaf(false).openFile(f); return true;`,
    `${FOLDER}/Dashboard.md`,
  );
  await browser.$(`${DASH} .csvd-widget-flow`).waitForExist({ timeout: 10000 });
  await browser.pause(600);
}

const texts = (selector: string): Promise<string[]> =>
  obsidian(
    `return [...document.querySelectorAll(args[0])].map((e) => e.textContent.trim());`,
    selector,
  );

describe("Cooking Class: features of 0.5", () => {
  before(async () => {
    await obsidian(`app.workspace.getLeaf(true); return true;`);
    await browser.reloadObsidian({ vault: "test/vaults/sample" });
    // What's new greets a new install; close it so it doesn't cover the views.
    await browser.$(".csvd-whats-new-modal").waitForExist({ timeout: 10000 });
    await browser.keys("Escape");
    await browser.$(".csvd-whats-new-modal").waitForExist({ reverse: true });
    await browser.pause(300);
  });

  it("links lessons within the same database, both ways", async () => {
    await open("Lessons.csv", "card", "6");
    await expect(browser.$(`${DB} .csvd-card-title`)).toHaveText("Fresh pasta");
    // The other direction has its own section, named in the field's settings.
    const heads = await texts(`${DB} .csvd-backlinks-head`);
    expect(heads.some((h) => h.startsWith("Needed for") && h.endsWith("2"))).toBe(true);
    const back = await texts(`${DB} .csvd-backlink-title`);
    expect(back).toEqual(["Lasagne", "Ravioli with sage butter"]);
    await shot("card-self-relation");

    // A chip of the field opens the lesson it requires.
    await browser.$(`${DB} .csvd-card-field .csvd-chip-link`).click();
    await browser.pause(500);
    await expect(browser.$(`${DB} .csvd-card-title`)).toHaveText("Bread dough");

    // The card's flow, around the lesson.
    await browser.$(`${DB} .csvd-card-flow .csvd-flow-node`).waitForExist();
    const boxes = await texts(`${DB} .csvd-card-flow .csvd-flow-label`);
    expect(boxes).toContain("Fresh pasta");
    expect(boxes).toContain("Seasoning to taste");
    await shot("card-flow");
  });

  it("never offers a lesson as its own requirement", async () => {
    await open("Lessons.csv", "form", "6");
    const add = browser.$(`${DB} .csvd-relation .csvd-relation-add`);
    await add.click();
    await browser.$(".csvd-record-picker, .prompt").waitForExist();
    await browser.pause(300);
    const offered = await texts(".prompt-results .suggestion-item");
    expect(offered.join(" | ")).not.toContain("Fresh pasta");
    expect(offered.join(" | ")).toContain("Knife skills");
    await browser.keys("Escape");
  });

  it("sorts the table by two fields and shows their rank", async () => {
    await open("Lessons.csv", "table");
    await obsidian(`
      const v = plugin.activeDatabaseView();
      v.selectView ? v.selectView("vcourse") : null;
      return true;
    `);
    await browser.pause(400);
    const marks = await texts(`${DB} .csvd-th.is-sorted .csvd-th-sort-rank`);
    expect(marks).toEqual(["1", "2"]);
    const lessons = await texts(`${DB} tbody tr td:nth-child(2)`);
    expect(lessons.slice(0, 5)).toEqual([
      "Knife skills",
      "Onions without tears",
      "Stocks and broths",
      "Seasoning to taste",
      "Bread dough",
    ]);
    await shot("table-two-levels");
  });

  it("shows the table as a board, saved with the segment", async () => {
    await obsidian(`plugin.activeDatabaseView().selectView("vboard"); return true;`);
    await browser.$(`${DB} .csvd-board-column`).waitForExist();
    const columns = await texts(`${DB} .csvd-board-title`);
    expect(columns).toEqual(["Done", "In progress", "Next", "Later"]);
    await shot("table-board");
  });

  it("groups a dashboard list, shows a board and a flow", async () => {
    await openDashboard();
    const groups = await texts(`${DASH} .csvd-widget-list .csvd-list-group-title`);
    expect(groups).toEqual(["Basics", "Doughs", "Sauces", "Dinner party"]);
    // order: Next, In progress, Done puts those first; Later follows.
    const board = await texts(`${DASH} .csvd-widget-board .csvd-board-title`);
    expect(board).toEqual(["Next", "In progress", "Done", "Later"]);
    const flows = await obsidian<number[]>(
      `return [...document.querySelectorAll(".workspace-leaf.mod-active .csvd-widget-flow")].map((w) => w.querySelectorAll(".csvd-flow-node").length);`,
    );
    expect(flows).toEqual([13, 7]);
    await shot("dashboard");
  });

  it("folds a group and keeps it folded after reopening", async () => {
    await browser.$(`${DASH} .csvd-widget-list .csvd-list-group-head`).click();
    await browser.pause(500);
    expect(await browser.$(`${DASH} .csvd-list-group.is-collapsed`).isExisting()).toBe(true);
    await openDashboard();
    expect(await browser.$(`${DASH} .csvd-list-group.is-collapsed`).isExisting()).toBe(true);
    await browser.$(`${DASH} .csvd-widget-list .csvd-list-group-head`).click();
    await browser.pause(500);
  });

  it("searches as you type and filters the whole dashboard", async () => {
    const input = browser.$(`${DASH} .csvd-search-input`);
    await input.click();
    await browser.keys("creme".split(""));
    await browser.pause(900);
    const hits = await texts(`${DASH} .csvd-search-hit .csvd-list-title`);
    expect(hits).toEqual(["Crème brûlée", "Pesto by hand"]);
    expect(await texts(`${DASH} .csvd-search-mark`)).toContain("Crème");
    const shown = await obsidian<number>(
      `return document.querySelector(".workspace-leaf.mod-active .csvd-search-hits").getBoundingClientRect().height;`,
    );
    expect(shown).toBeGreaterThan(40);
    // With filter: on the other widgets follow; the field keeps its focus.
    const isFocused = await obsidian<boolean>(
      `return document.activeElement?.classList.contains("csvd-search-input");`,
    );
    expect(isFocused).toBe(true);
    expect(await texts(`${DASH} .csvd-filter-chip-text`)).toEqual(["Search: “creme”"]);
    const board = await texts(`${DASH} .csvd-widget-board .csvd-board-card-title`);
    expect(board).toEqual(["Pesto by hand", "Crème brûlée"]);
    await shot("search");

    await browser.$(`${DASH} .csvd-filter-clear`).click();
    await browser.pause(600);
    expect(await browser.$(`${DASH} .csvd-search-input`).getValue()).toBe("");
    expect((await texts(`${DASH} .csvd-widget-board .csvd-board-card-title`)).length).toBe(13);
  });

  it("fits the flow into its widget and opens a lesson from a box", async () => {
    // The whole path fits: the drawing is zoomed out to the widget's width.
    const fit = await obsidian<{ scale: number; inside: boolean }>(`
      const w = document.querySelector(".workspace-leaf.mod-active .csvd-widget-flow");
      const vp = w.querySelector(".csvd-flow-viewport").getBoundingClientRect();
      const scale = Number(/scale\\(([\\d.]+)\\)/.exec(w.querySelector("svg > g").getAttribute("transform"))[1]);
      const inside = [...w.querySelectorAll(".csvd-flow-box")].every((b) => {
        const r = b.getBoundingClientRect();
        return r.left >= vp.left - 1 && r.right <= vp.right + 1;
      });
      return { scale, inside };
    `);
    expect(fit.scale).toBeLessThan(1);
    expect(fit.inside).toBe(true);
    await obsidian(`
      document.querySelector('.workspace-leaf.mod-active .csvd-widget-flow .csvd-flow-node[data-label="Lasagne"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      return true;
    `);
    await browser.$(`${DB}[data-mode="card"]`).waitForExist();
    await browser.pause(400);
    await expect(browser.$(`${DB} .csvd-card-title`)).toHaveText("Lasagne");
  });

  it("moves a card on the dashboard board", async () => {
    await openDashboard();
    const card = browser.$(
      `${DASH} .csvd-widget-board .csvd-board-card[aria-label="Open Fresh pasta"]`,
    );
    const target = browser.$(
      `${DASH} .csvd-widget-board .csvd-board-cards[data-group="In progress"]`,
    );
    await card.dragAndDrop(target, { duration: 400 });
    await browser.pause(1000);
    const status = await obsidian<string>(
      `
      const f = app.vault.getAbstractFileByPath(args[0]);
      const db = await plugin.store.load(f);
      return db.get(db.rowById("6"), "Status");
    `,
      `${FOLDER}/Lessons.csv`,
    );
    expect(status).toBe("In progress");
  });

  it("has no errors in the console", async () => {
    const logs: { level: string; message: string }[] = await browser.getLogs("browser");
    const errors = logs.filter((l) => l.level === "SEVERE" && !/favicon|net::/.test(l.message));
    if (errors.length) console.log(errors.map((e) => e.message).join("\n"));
    expect(errors.length).toBe(0);
  });
});
