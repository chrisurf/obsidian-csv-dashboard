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
import { parseDashboard } from "../src/dashboard/parse";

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
    const widgets = blocks.flatMap((b) => (b.kind === "widget" ? [b] : []));
    expect(widgets.map((w) => w.type)).toEqual([
      "metric",
      "metric",
      "metric",
      "progress",
      "chart",
      "chart",
      "list",
      "list",
    ]);
    const db = (i: number) => dbs[widgets[i].props.source];
    const value = (i: number) =>
      aggregate(db(i), widgets[i].props.value, widgets[i].props.where, { today }).value;
    expect(value(0)).toBe(3450); // earned in 2026
    expect(value(1)).toBe(1900); // waiting for payment
    expect(value(2)).toBe(4); // new messages
    expect(value(3) / Number(widgets[3].props.goal)).toBeCloseTo(0.69);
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
});
