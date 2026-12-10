/**
 * End-to-end test of the example dashboards and the graph (made-up data in
 * test/vaults/sample): every dashboard renders without a widget error, the
 * graph highlights neighbours, hides a database from its legend and opens a
 * record, and a card shows the graph around its record. Screenshots go to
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
const DASH = ".workspace-leaf.mod-active .csvd-dashboard";

async function shot(name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await browser.pause(400);
  await browser.saveScreenshot(path.join(OUT, `examples-${name}.png`));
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

async function openNote(path: string): Promise<void> {
  await obsidian(
    `await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(args[0])); return true;`,
    path,
  );
  await browser.$(`${DASH}`).waitForExist({ timeout: 10000 });
  await browser.pause(1200);
}

describe("Example dashboards and the graph", () => {
  before(async () => {
    await obsidian(`app.workspace.getLeaf(true); return true;`);
    await browser.reloadObsidian({ vault: "test/vaults/sample" });
    await browser.$(".csvd-whats-new-modal").waitForExist({ timeout: 10000 });
    await browser.keys("Escape");
    await browser.$(".csvd-whats-new-modal").waitForExist({ reverse: true });
  });

  it("renders every example dashboard without a widget error", async () => {
    for (const path of [
      "Mia's Kitchen/Dashboard.md",
      "Mia's Kitchen/Deal pipeline.md",
      "Mia's Kitchen/Network.md",
      "Home Library/Dashboard.md",
      "Home Library/Reading room.md",
      "Cooking Class/Dashboard.md",
    ]) {
      await openNote(path);
      const errors = await texts(`${DASH} .csvd-widget-error`);
      expect({ path, errors }).toEqual({ path, errors: [] });
    }
  });

  it("orders the pipeline board as written in order:", async () => {
    await openNote("Mia's Kitchen/Deal pipeline.md");
    expect(await texts(`${DASH} .csvd-widget-board .csvd-board-title`)).toEqual([
      "Requested",
      "Confirmed",
      "In production",
      "Posted",
    ]);
    await shot("pipeline");
  });

  it("draws brands and packages many-to-many through the collaborations", async () => {
    await openNote("Mia's Kitchen/Network.md");
    const graphs = await obsidian<{ nodes: number; edges: number; legend: string[] }[]>(`
      return [...document.querySelectorAll(".workspace-leaf.mod-active .csvd-widget-graph")].map((w) => ({
        nodes: w.querySelectorAll(".csvd-graph-node").length,
        edges: w.querySelectorAll(".csvd-graph-edge").length,
        legend: [...w.querySelectorAll(".csvd-graph-legend-item")].map((l) => l.firstElementChild.nextElementSibling.textContent),
      }));
    `);
    // No collaboration dots in the first graph: they became lines.
    expect(graphs[0].legend).toEqual(["Brands", "Packages"]);
    expect(graphs[0].nodes).toBeGreaterThan(10);
    // Around Bloom Oat Drinks: the brand, its deals, their packages, its messages.
    expect(graphs[1].legend).toEqual(["Brands", "Collaborations", "Packages", "Messages"]);
    expect(graphs[1].nodes).toBe(10);
    await shot("network");
  });

  it("highlights the neighbours of a dot and hides a database from the legend", async () => {
    const result = await obsidian<{ near: number; hidden: number }>(`
      const w = document.querySelectorAll(".workspace-leaf.mod-active .csvd-widget-graph")[1];
      const start = w.querySelector(".csvd-graph-node.is-start");
      start.dispatchEvent(new PointerEvent("pointerenter"));
      const near = w.querySelectorAll(".csvd-graph-node.is-near").length;
      start.dispatchEvent(new PointerEvent("pointerleave"));
      [...w.querySelectorAll(".csvd-graph-legend-item")].find((b) => b.textContent.startsWith("Messages")).click();
      const hidden = w.querySelectorAll(".csvd-graph-node.is-hidden").length;
      return { near, hidden };
    `);
    // Bloom Oat Drinks and its three deals and three messages.
    expect(result.near).toBe(7);
    expect(result.hidden).toBe(3);
  });

  it("dims what a clickable filter leaves out", async () => {
    await obsidian(`
      [...document.querySelectorAll(".workspace-leaf.mod-active .csvd-widget-filter button")]
        .find((b) => b.textContent.startsWith("Drinks")).click();
      return true;
    `);
    await browser.pause(800);
    const dimmed = await obsidian<number>(
      `return document.querySelectorAll(".workspace-leaf.mod-active .csvd-widget-graph")[0].querySelectorAll(".csvd-graph-node.is-dimmed").length;`,
    );
    // Seven of the nine linked brands aren't drinks.
    expect(dimmed).toBe(7);
    await obsidian(
      `document.querySelector(".workspace-leaf.mod-active .csvd-filter-clear").click(); return true;`,
    );
    await browser.pause(600);
  });

  it("opens a record from a dot", async () => {
    await obsidian(`
      const w = document.querySelectorAll(".workspace-leaf.mod-active .csvd-widget-graph")[1];
      [...w.querySelectorAll(".csvd-graph-node")].find((n) => n.dataset.label === "Story Set")
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      return true;
    `);
    await browser.$(`${DB}[data-mode="card"]`).waitForExist();
    await browser.pause(400);
    await expect(browser.$(`${DB} .csvd-card-title`)).toHaveText("Story Set");
  });

  it("shows the graph around a record on its card", async () => {
    await open("Brands.csv", "card", "1");
    const graph = browser.$(`${DB} .csvd-card-graph`);
    await graph.waitForExist();
    const info = await obsidian<{ nodes: number; start: string }>(`
      const g = document.querySelector(".workspace-leaf.mod-active .csvd-card-graph");
      return {
        nodes: g.querySelectorAll(".csvd-graph-node").length,
        start: g.querySelector(".csvd-graph-node.is-start").dataset.label,
      };
    `);
    expect(info.start).toBe("Bloom Oat Drinks");
    expect(info.nodes).toBe(10);
    await obsidian(
      `document.querySelector(".workspace-leaf.mod-active .csvd-card-graph").scrollIntoView({ block: "center" }); return true;`,
    );
    await shot("card-graph");
  });

  it("has no errors in the console", async () => {
    const logs: { level: string; message: string }[] = await browser.getLogs("browser");
    const errors = logs.filter((l) => l.level === "SEVERE" && !/favicon|net::/.test(l.message));
    if (errors.length) console.log(errors.map((e) => e.message).join("\n"));
    expect(errors.length).toBe(0);
  });
});
