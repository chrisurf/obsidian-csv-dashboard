/**
 * @jest-environment jsdom
 */
// Clicks in a database view: relation chips open their record, internal links
// in rendered Markdown open like in a note (regression: 0.4.0 swallowed chip clicks).
import "./mocks/dom";
import { TFile } from "obsidian";
import { Database } from "../src/data/database";
import { DEFAULT_CONTEXT } from "../src/schema/format";
import { FieldSchema } from "../src/schema/types";
import { renderRelation } from "../src/ui/display";
import { ViewContext } from "../src/views/context";
import { linkHandlers } from "../src/views/links";

const authors = Database.parse("ID,Name\n1,Mara Wilde\n2,Jonas Berg\n");
const authorsFile = Object.assign(new TFile(), { path: "Library/Authors.csv" });
const field: FieldSchema = {
  type: "relation",
  relation: { target: "Authors.csv", multiple: true },
} as FieldSchema;

function setup() {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const openRecord = jest.fn();
  const ctx = {
    fmt: DEFAULT_CONTEXT,
    related: (t: string) => (t === "Authors.csv" ? { db: authors, file: authorsFile } : null),
    openRecord,
  } as unknown as ViewContext;
  const open = jest.fn();
  const hover = jest.fn();
  const links = linkHandlers(root, { open, hover });
  root.addEventListener("click", links.click, { capture: true });
  root.addEventListener("dblclick", links.dblclick, { capture: true });
  root.addEventListener("mouseover", links.mouseover);
  return { root, ctx, openRecord, open, hover };
}

const click = (el: Element, init: MouseEventInit = {}) =>
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));

describe("Unit: links in a database view", () => {
  test("a click on a relation chip opens the linked record", () => {
    const { root, ctx, openRecord, open } = setup();
    renderRelation(ctx, root, field, "2");
    click(root.querySelector(".csvd-chip-link span:last-child")!);
    expect(openRecord).toHaveBeenCalledWith(authorsFile, "2", "card");
    expect(open).not.toHaveBeenCalled();
  });

  test("every chip of a multiple relation opens its own record", () => {
    const { root, ctx, openRecord } = setup();
    renderRelation(ctx, root, field, "1, 2");
    const chips = root.querySelectorAll(".csvd-chip-link");
    expect(chips).toHaveLength(2);
    click(chips[0]);
    click(chips[1]);
    expect(openRecord.mock.calls).toEqual([
      [authorsFile, "1", "card"],
      [authorsFile, "2", "card"],
    ]);
  });

  test("a chip of a deleted record does nothing", () => {
    const { root, ctx, openRecord, open } = setup();
    renderRelation(ctx, root, field, "9");
    const chip = root.querySelector(".csvd-chip-link")!;
    expect(chip.classList.contains("is-unresolved")).toBe(true);
    click(chip);
    expect(openRecord).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  test("an internal link opens through openLinkText, Ctrl/Cmd in a new tab", () => {
    const { root, open } = setup();
    const a = root.createEl("a", { cls: "internal-link", attr: { "data-href": "Recipes/Soup" } });
    const outer = jest.fn();
    root.parentElement!.addEventListener("click", outer);
    const plain = new MouseEvent("click", { bubbles: true, cancelable: true });
    a.dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(true);
    expect(outer).not.toHaveBeenCalled();
    click(a, { metaKey: true });
    expect(open.mock.calls.map(([href, e]) => [href, (e as MouseEvent).metaKey])).toEqual([
      ["Recipes/Soup", false],
      ["Recipes/Soup", true],
    ]);
  });

  test("hovering an internal link shows the page preview, a chip does not", () => {
    const { root, ctx, hover } = setup();
    const a = root.createEl("a", { cls: "internal-link", href: "Recipes/Soup" });
    renderRelation(ctx, root, field, "1");
    a.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    root
      .querySelector(".csvd-chip-link")!
      .dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(hover).toHaveBeenCalledTimes(1);
    expect(hover.mock.calls[0][0]).toBe("Recipes/Soup");
  });

  test("a double click on a link or a chip never reaches the table cell", () => {
    const { root, ctx } = setup();
    const td = root.createEl("td");
    const startEdit = jest.fn();
    td.addEventListener("dblclick", startEdit);
    renderRelation(ctx, td, field, "1");
    const link = td.createEl("a", { cls: "internal-link", href: "Recipes/Soup" });
    for (const el of [td.querySelector(".csvd-chip-link")!, link])
      el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(startEdit).not.toHaveBeenCalled();
    td.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(startEdit).toHaveBeenCalledTimes(1);
  });
});
