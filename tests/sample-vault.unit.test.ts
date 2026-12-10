/**
 * The sample vault (test/vaults/sample/Mia's Kitchen — made-up data) is what
 * people see first and what the User Guide screenshots show. These tests make
 * sure detection reads it the way the guide describes and that the sample
 * dashboard's widgets compute.
 */

import { readFileSync } from "fs";
import { join } from "path";
import { Database } from "../src/data/database";
import { aggregate, filterRows, groupBy, topRecords } from "../src/dashboard/aggregate";
import { detectField } from "../src/schema/detect";
import { FieldSchema } from "../src/schema/types";
import { parseDashboard } from "../src/dashboard/parse";
import { toggleFilter } from "../src/dashboard/crossFilter";
import { filterChoices } from "../src/dashboard/filterWidget";
import { LinkedDatabase, narrowRows } from "../src/dashboard/linkedFilter";

const DIR = join(__dirname, "../test/vaults/sample/Mia's Kitchen");
const FILES = ["Brands.csv", "Packages.csv", "Collaborations.csv", "Messages.csv"];
const text = (f: string) => readFileSync(join(DIR, f), "utf8");

function load(name: string): Database {
  const siblings = FILES.filter((f) => f !== name).map((f) => ({
    file: f,
    ids: Database.parse(text(f), { currency: "EUR" }).column("id"),
  }));
  return Database.parse(text(name), { currency: "EUR", siblings });
}

const brands = load("Brands.csv");
const packages = load("Packages.csv");
const collabs = load("Collaborations.csv");
const messages = load("Messages.csv");
const ctx = { locale: "en-US", currency: "EUR", dateDisplay: "D MMM YYYY" } as never;
const today = { year: 2026, month: 12, day: 8, hour: 0, minute: 0, second: 0 };
const types = (db: Database) => Object.fromEntries(db.schema.fields.map((f) => [f.key, f.type]));

describe("Unit: sample vault", () => {
  it("detects title, subtitle and picture of every database", () => {
    const special = (db: Database) => [
      db.schema.titleField,
      db.schema.subtitleField,
      db.schema.imageField,
    ];
    expect(special(brands)).toEqual(["Brand", "Contact person", "Logo"]);
    expect(special(packages)).toEqual(["Package", "Format", "Cover image"]);
    expect(special(collabs)).toEqual(["Title", "Status", "Preview"]);
    expect(special(messages)).toEqual(["Subject", "Status", undefined]);
  });

  it("detects the field types the guide describes", () => {
    expect(types(brands)).toMatchObject({
      Email: "email",
      Phone: "phone",
      Category: "select",
      Status: "select",
      "Partner since": "date",
      Rating: "rating",
      Website: "url",
      Notes: "longtext",
    });
    expect(types(packages)).toMatchObject({
      Platforms: "multiselect",
      Price: "currency",
      "Delivery days": "number",
      Active: "boolean",
      "What's included": "longtext",
    });
    expect(types(collabs)).toMatchObject({
      Status: "select",
      "Post date": "date",
      Fee: "currency",
      Paid: "boolean",
      Views: "number",
      "Post link": "url",
      Preview: "image",
      // A code like "MIA10" is a choice, never a number.
      "Discount code": "select",
    });
    expect(types(messages)).toMatchObject({
      Channel: "select",
      Received: "date",
      Message: "longtext",
    });
  });

  it("links the databases to each other", () => {
    const rel = (db: Database, key: string) => db.field(key)?.relation?.target;
    expect(rel(collabs, "Brand")).toBe("Brands.csv");
    expect(rel(collabs, "Package")).toBe("Packages.csv");
    expect(rel(messages, "Brand")).toBe("Brands.csv");
    expect(rel(messages, "Collaboration")).toBe("Collaborations.csv");
  });

  it("computes every widget of the sample dashboard", () => {
    const blocks = parseDashboard(text("Dashboard.md"));
    const dbs: Record<string, Database> = {
      "[[Collaborations.csv]]": collabs,
      "[[Messages.csv]]": messages,
    };
    const all = blocks.flatMap((b) => (b.kind === "widget" ? [b] : []));
    expect(all.map((w) => w.type)).toEqual([
      "filter",
      "metric",
      "metric",
      "metric",
      "progress",
      "chart",
      "chart",
      "list",
      "list",
    ]);
    const widgets = all.slice(1);
    const db = (i: number) => dbs[widgets[i].props.source];
    const value = (i: number) =>
      aggregate(db(i), widgets[i].props.value, widgets[i].props.where, { today }).value;
    expect(value(0)).toBe(3450); // earned in 2026
    expect(value(1)).toBe(1900); // waiting for payment
    expect(value(2)).toBe(4); // new messages
    expect((value(3) ?? 0) / Number(widgets[3].props.goal)).toBeCloseTo(0.69);
    const status = groupBy(db(4), { group: "Status" }, ctx);
    expect(status.groups.map((g) => [g.label, g.value])).toEqual([
      ["Posted", 10],
      ["Requested", 3],
      ["Confirmed", 2],
      ["In production", 1],
    ]);
    const earnings = groupBy(
      db(5),
      { group: "Brand", value: "sum(Fee)", where: "Paid = yes" },
      ctx,
    );
    expect(earnings.total).toBe(3700);
    const next = topRecords(db(6), { where: "Post date >= today", sort: "Post date asc", today });
    expect(next.rows.map((r) => collabs.get(r, "Title"))).toEqual([
      "Cosy chai latte",
      "Overnight oats week",
      "Holiday cookie box",
      "New Year brunch",
      "Spice rack makeover",
    ]);
    expect(filterRows(messages, "Status = Waiting for reply").length).toBe(2);
  });

  it("filters the dashboard by brand category, through the Brand relations", () => {
    const filter = parseDashboard(text("Dashboard.md")).find(
      (b) => b.kind === "widget" && b.type === "filter",
    );
    expect(filter).toMatchObject({ props: { source: "[[Brands.csv]]", field: "Category" } });
    const category = brands.field("Category")!;
    // As the widget reference describes it.
    expect(filterChoices(brands, category).map((c) => [c.label, c.count])).toEqual([
      ["Bakery & pasta", 2],
      ["Coffee", 1],
      ["Drinks", 2],
      ["Grocery", 3],
      ["Kitchenware", 2],
    ]);
    const linked = (path: string, name: string, db: Database): LinkedDatabase => ({
      path: `Mia's Kitchen/${path}`,
      name,
      db,
      links: db.schema.fields.flatMap((f) =>
        f.relation
          ? [{ key: f.key, label: f.key, target: `Mia's Kitchen/${f.relation.target}` }]
          : [],
      ),
    });
    const all = [
      linked("Brands.csv", "Brands", brands),
      linked("Collaborations.csv", "Collaborations", collabs),
      linked("Messages.csv", "Messages", messages),
    ];
    const state = toggleFilter(
      [],
      { path: all[0].path, database: "Brands", key: "Category", field: "Category" },
      { value: "Drinks", label: "Drinks" },
      category,
    );
    const only = (i: number) =>
      narrowRows(state, all[i], (p) => all.find((d) => d.path === p)).only;
    const titles = [...(only(1) ?? [])].map((r) => collabs.get(r, "Title"));
    expect(titles).toEqual([
      "Oat latte pancakes",
      "Iced oat matcha",
      "Overnight oats week",
      "Cosy chai latte",
    ]);
    expect([...(only(2) ?? [])].every((r) => ["1", "10"].includes(messages.get(r, "Brand")))).toBe(
      true,
    );
  });

  it("finds and filters linked records by their name", () => {
    const names = (db: Database) =>
      new Map([...Array(db.size).keys()].map((r) => [db.idOf(r), db.title(r)]));
    const byTarget: Record<string, Map<string, string>> = {
      "Brands.csv": names(brands),
      "Packages.csv": names(packages),
    };
    const relationTitle = (f: FieldSchema, id: string) =>
      byTarget[f.relation?.target ?? ""]?.get(id.trim());
    const hits = collabs.search("bloom", { ...(ctx as object), relationTitle } as never);
    expect(hits.map((h) => collabs.get(h.row, "Title"))).toEqual([
      "Oat latte pancakes",
      "Iced oat matcha",
      "Overnight oats week",
    ]);
    expect(hits[0].snippet).toBe("Brand: Bloom Oat Drinks");
    // Without the names, the brand column holds only IDs.
    expect(collabs.search("bloom", ctx)).toEqual([]);

    const relationTitles = (f: FieldSchema) => byTarget[f.relation?.target ?? ""];
    const n = (where: string) => filterRows(collabs, where, { today, relationTitles }).length;
    expect(n("Brand = Nonna Rosa Pasta")).toBe(2);
    expect(n("Brand = 3")).toBe(2);
    expect(n("Brand contains bloom")).toBe(3);
    expect(n("Brand != Bloom Oat Drinks")).toBe(13);
    expect(n("Package = Recipe Reel and Paid = yes")).toBe(3);
  });

  it("keeps phone numbers and codes out of the number types", () => {
    expect(detectField("Contact", ["+1 555 0110", "+44 20 7946 0114", "+1 555 0117"]).type).toBe(
      "phone",
    );
    expect(detectField("Code", ["MIA10", "NONNA15", "GREEN10", "MIA10"]).type).not.toMatch(
      /number|decimal|currency/,
    );
    expect(detectField("Amount", ["1 250,50", "980,00", "12,5"]).type).toBe("currency");
  });

  it("computes the guide's or, period and anniversary filters", () => {
    const n = (db: Database, where: string) => filterRows(db, where, { today }).length;
    const loose = n(collabs, "Status = Posted or Status = In production and Paid = no");
    const strict = n(collabs, "(Status = Posted or Status = In production) and Paid = no");
    expect([loose, strict]).toEqual([11, 3]);
    expect(n(brands, "Partner since anniversary in next 30 days")).toBe(0);
    const next = filterRows(brands, "Partner since anniversary in next month", { today });
    expect(next.map((r) => brands.get(r, "Brand"))).toEqual(["Little Green Grocer"]);
    expect(n(messages, "Received in last 30 days")).toBe(7);
    expect(n(messages, "Status is any of New, Waiting for reply")).toBe(6);
  });

  it("reads the Home Library and computes its dashboard", () => {
    const lib = join(__dirname, "../test/vaults/sample/Home Library");
    const read = (f: string) => readFileSync(join(lib, f), "utf8");
    const authors = Database.parse(read("Authors.csv"), { currency: "EUR" });
    const books = Database.parse(read("Books.csv"), {
      currency: "EUR",
      siblings: [{ file: "Authors.csv", ids: authors.column("id") }],
    });
    expect([books.schema.titleField, books.schema.subtitleField, books.schema.imageField]).toEqual([
      "Title",
      "Author",
      "Cover",
    ]);
    expect(authors.schema.subtitleField).toBe("Country");
    expect(types(books)).toMatchObject({
      Author: "relation",
      Genre: "select",
      Format: "select",
      Status: "select",
      Rating: "rating",
      Pages: "number",
      Finished: "date",
      Tags: "multiselect",
      Notes: "longtext",
    });
    const widgets = parseDashboard(read("Dashboard.md")).flatMap((b) =>
      b.kind === "widget" ? [b] : [],
    );
    const v = (i: number) => aggregate(books, widgets[i].props.value, widgets[i].props.where).value;
    expect([v(0), v(1), v(2), v(3)]).toEqual([10, 2968, 2, 10]);
    const up = topRecords(books, { where: "Status = Want to read" });
    expect(up.matched).toBe(4);
    expect(filterRows(books, "Tags = favourite").length).toBe(3);
  });
});
