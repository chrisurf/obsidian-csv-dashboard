import { readFileSync } from "fs";
import { join } from "path";
import { Database } from "../src/data/database";
import { CrossFilter, FilterTarget } from "../src/dashboard/crossFilter";
import {
  allowsMultiple,
  choiceLimit,
  chooseValue,
  clearField,
  defaultValues,
  filterChoices,
  parseDefaults,
  visibleChoices,
  withDefaults,
} from "../src/dashboard/filterWidget";
import { parseDashboard } from "../src/dashboard/parse";
import { FieldSchema } from "../src/schema/types";

const DIR = join(__dirname, "../test/vaults/sample/Mia's Kitchen");
const read = (f: string) => readFileSync(join(DIR, f), "utf8");
const brands = Database.parse(read("Brands.csv"), { currency: "EUR" });
const collabs = Database.parse(read("Collaborations.csv"), {
  currency: "EUR",
  siblings: [{ file: "Brands.csv", ids: brands.column("id") }],
});
const ctx = { locale: "en-US", currency: "EUR", dateDisplay: "YYYY-MM-DD" } as never;
const field = (db: Database, key: string): FieldSchema => db.field(key)!;
const target = (key: string): FilterTarget => ({
  path: "Mia's Kitchen/Collaborations.csv",
  database: "Collaborations",
  key,
  field: key,
});
const brandTitles = new Map(
  [...Array(brands.size).keys()].map((r) => [brands.idOf(r), brands.title(r)]),
);

describe("Unit: filter widget — parsing", () => {
  it("reads a [!filter] callout as a widget", () => {
    const blocks = parseDashboard(
      [
        "> [!filter] Status",
        "> - source: [[Collaborations.csv]]",
        "> - field: Status",
        "> - default: Confirmed, In production",
        "> - multiple: no",
      ].join("\n"),
    );
    expect(blocks).toEqual([
      {
        kind: "widget",
        type: "filter",
        title: "Status",
        props: {
          source: "[[Collaborations.csv]]",
          field: "Status",
          default: "Confirmed, In production",
          multiple: "no",
        },
      },
    ]);
  });

  it("reads defaults, single choice and the limit", () => {
    expect(parseDefaults("Confirmed, 'In production' ,")).toEqual(["Confirmed", "In production"]);
    expect(parseDefaults(undefined)).toEqual([]);
    expect(allowsMultiple(undefined)).toBe(true);
    expect(allowsMultiple("yes")).toBe(true);
    expect(["no", "off", "Single", "false"].map(allowsMultiple)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect([choiceLimit(undefined), choiceLimit("5"), choiceLimit("zero")]).toEqual([12, 5, 12]);
  });
});

describe("Unit: filter widget — values", () => {
  it("lists choice options in their order, with colors and counts", () => {
    const status = field(collabs, "Status");
    const choices = filterChoices(collabs, status, { ctx });
    expect(choices.map((c) => c.value)).toEqual((status.options ?? []).map((o) => o.value));
    expect(choices.map((c) => [c.label, c.count])).toEqual(
      expect.arrayContaining([
        ["Posted", 10],
        ["Requested", 3],
        ["Confirmed", 2],
        ["In production", 1],
      ]),
    );
    expect(
      choices.every((c) => c.color === status.options?.find((o) => o.value === c.value)?.color),
    ).toBe(true);
  });

  it("counts only the rows given", () => {
    const status = field(collabs, "Status");
    const paid = new Set(
      [...Array(collabs.size).keys()].filter((r) => collabs.get(r, "Paid") === "yes"),
    );
    const counts = filterChoices(collabs, status, { rows: paid });
    expect(counts.find((c) => c.value === "Requested")?.count).toBe(0);
    expect(counts.reduce((s, c) => s + c.count, 0)).toBe(paid.size);
  });

  it("offers Yes and No for yes/no fields", () => {
    const choices = filterChoices(collabs, field(collabs, "Paid"));
    expect(choices.map((c) => c.label)).toEqual(["Yes", "No"]);
    expect(choices[0].count + choices[1].count).toBe(collabs.size);
  });

  it("names linked records by their title, sorted", () => {
    const brand = field(collabs, "Brand");
    expect(brand.type).toBe("relation");
    const choices = filterChoices(collabs, brand, { titles: brandTitles });
    const labels = choices.map((c) => c.label);
    expect(labels).toContain("Bloom Oat Drinks");
    expect([...labels].sort((a, b) => a.localeCompare(b))).toEqual(labels);
    expect(choices.find((c) => c.label === "Bloom Oat Drinks")?.count).toBe(3);
  });

  it("sorts other values and leaves out empty ones", () => {
    const db = Database.parse("id,Name,City\n1,Ada,Oslo\n2,Ben,\n3,Cleo,Lisbon\n4,Dan,oslo\n");
    const choices = filterChoices(db, { ...field(db, "City"), type: "text" });
    expect(choices.map((c) => [c.label, c.count])).toEqual([
      ["Lisbon", 1],
      ["Oslo", 2],
    ]);
  });

  it("keeps chosen values visible beyond the limit", () => {
    const choices = "abcdefgh".split("").map((v) => ({ value: v, label: v, count: 1 }));
    const r = visibleChoices(choices, 3, (c) => c.value === "g");
    expect(r.shown.map((c) => c.value)).toEqual(["a", "b", "c", "g"]);
    expect(r.hidden).toBe(4);
  });
});

describe("Unit: filter widget — defaults and clicks", () => {
  const status = field(collabs, "Status");
  const brand = field(collabs, "Brand");

  it("matches defaults to the choices by value or title", () => {
    const choices = filterChoices(collabs, status);
    expect(defaultValues(["confirmed", "Nope"], choices, status)).toEqual([
      { value: "Confirmed", label: "Confirmed" },
      { value: "Nope", label: "Nope" },
    ]);
    const brands = filterChoices(collabs, brand, { titles: brandTitles });
    const bloom = defaultValues(["Bloom Oat Drinks"], brands, brand);
    expect(bloom).toEqual([{ value: "1", label: "Bloom Oat Drinks" }]);
  });

  it("sets defaults unless the field is filtered already", () => {
    const values = [
      { value: "Confirmed", label: "Confirmed" },
      { value: "Posted", label: "Posted" },
    ];
    const s = withDefaults([], target("Status"), values, true);
    expect(s).toEqual([{ ...target("Status"), values }]);
    expect(withDefaults([], target("Status"), values, false)[0].values).toEqual([values[0]]);
    const chosen: CrossFilter = [{ ...target("Status"), values: [values[1]] }];
    expect(withDefaults(chosen, target("Status"), values, true)).toBe(chosen);
    expect(withDefaults([], target("Status"), [], true)).toEqual([]);
  });

  it("toggles values, or replaces them with multiple: no", () => {
    const confirmed = { value: "Confirmed", label: "Confirmed" };
    const posted = { value: "Posted", label: "Posted" };
    let s: CrossFilter = chooseValue([], target("Status"), confirmed, status, true);
    s = chooseValue(s, target("Status"), posted, status, true);
    expect(s[0].values).toEqual([confirmed, posted]);

    let one: CrossFilter = chooseValue([], target("Status"), confirmed, status, false);
    one = chooseValue(one, target("Status"), posted, status, false);
    expect(one[0].values).toEqual([posted]);
    expect(chooseValue(one, target("Status"), posted, status, false)).toEqual([]);
    // From several values, a single-choice click keeps only the one clicked.
    expect(chooseValue(s, target("Status"), posted, status, false)[0].values).toEqual([posted]);
  });

  it("clears one field with All", () => {
    const s: CrossFilter = [
      { ...target("Status"), values: [{ value: "Posted", label: "Posted" }] },
      { ...target("Paid"), values: [{ value: "yes", label: "Yes" }] },
    ];
    expect(clearField(s, target("Status"))).toEqual([s[1]]);
  });
});
