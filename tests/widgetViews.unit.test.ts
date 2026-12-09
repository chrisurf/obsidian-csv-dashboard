/**
 * Dashboard widgets and tiles that open a saved table view: finding the view
 * by name or id, the values a new record of the view starts with, and the
 * "Saved view" column of a database table. Data modeled on the sample
 * vault's Mia's Kitchen (made up).
 */

import { parseDashboard } from "../src/dashboard/parse";
import { findViewByName, prefillFromFilter } from "../src/data/tableViews";
import { DatabaseSchema, FieldSchema, RecordFilter } from "../src/schema/types";

const VIS = { table: true, form: true, card: true };
const field = (key: string, type: FieldSchema["type"], extra: Partial<FieldSchema> = {}) =>
  ({ key, type, visible: VIS, ...extra }) as FieldSchema;

const schema: DatabaseSchema = {
  version: 1,
  idField: "id",
  fields: [
    field("id", "id", { readonly: true }),
    field("Title", "text"),
    field("Status", "select", { options: [{ value: "Requested" }, { value: "Confirmed" }] }),
    field("Platforms", "multiselect", { options: [{ value: "Reel" }, { value: "Story" }] }),
    field("Fee", "currency"),
    field("Post date", "date"),
    field("Brand", "relation", { relation: { target: "Brands.csv" } }),
    field("Brand category", "lookup", { lookup: { relation: "Brand", field: "Category" } }),
    field("Created", "text", { readonly: true }),
  ],
  layout: { sections: [] },
  views: [
    { id: "vopen", name: "Open deals", columns: ["Title", "Status"] },
    { id: "vpay", name: "Payments", columns: ["Title", "Fee"] },
  ],
};

const and = (...items: RecordFilter["items"]): RecordFilter => ({ join: "and", items });

describe("Unit: saved views named by dashboard widgets", () => {
  test("finds a view by name, ignoring case and accents", () => {
    expect(findViewByName(schema, "Open deals")?.id).toBe("vopen");
    expect(findViewByName(schema, "  open DEALS ")?.id).toBe("vopen");
    expect(findViewByName(schema, "Paymënts")?.id).toBe("vpay");
  });

  test("finds a view by its id", () => {
    expect(findViewByName(schema, "vpay")?.name).toBe("Payments");
  });

  test("unknown or empty names give no view", () => {
    expect(findViewByName(schema, "Drafts")).toBeNull();
    expect(findViewByName(schema, "")).toBeNull();
    expect(findViewByName(schema, undefined)).toBeNull();
    expect(findViewByName({ ...schema, views: undefined }, "Open deals")).toBeNull();
  });
});

describe("Unit: a new record that fits a view", () => {
  test("= and any of fill in the value (any of: the first one)", () => {
    expect(
      prefillFromFilter(
        schema,
        and(
          { key: "Status", op: "=", value: "Confirmed" },
          { key: "Title", op: "any of", values: ["", "Summer pesto", "Sunday sourdough"] },
        ),
      ),
    ).toEqual({ Status: "Confirmed", Title: "Summer pesto" });
  });

  test("a multiple choice gets the value", () => {
    expect(
      prefillFromFilter(schema, and({ key: "Platforms", op: "any of", values: ["Reel", "Story"] })),
    ).toEqual({ Platforms: "Reel" });
    expect(prefillFromFilter(schema, and({ key: "Platforms", op: "=", value: "Story" }))).toEqual({
      Platforms: "Story",
    });
  });

  test("a single condition counts even under or", () => {
    expect(
      prefillFromFilter(schema, {
        join: "or",
        items: [{ key: "Status", op: "=", value: "Requested" }],
      }),
    ).toEqual({ Status: "Requested" });
  });

  test("or groups are not filled in", () => {
    expect(
      prefillFromFilter(schema, {
        join: "or",
        items: [
          { key: "Status", op: "=", value: "Requested" },
          { key: "Status", op: "=", value: "Confirmed" },
        ],
      }),
    ).toEqual({});
    expect(
      prefillFromFilter(
        schema,
        and(
          { key: "Title", op: "=", value: "Summer pesto" },
          {
            join: "or",
            items: [
              { key: "Status", op: "=", value: "Requested" },
              { key: "Fee", op: ">", value: "100" },
            ],
          },
        ),
      ),
    ).toEqual({ Title: "Summer pesto" });
  });

  test("comparisons, periods, placeholders and empty values are left out", () => {
    expect(
      prefillFromFilter(
        schema,
        and(
          { key: "Fee", op: ">", value: "100" },
          { key: "Post date", op: "in", value: "this month" },
          { key: "Post date", op: "=", value: "{today}" },
          { key: "Title", op: "=", value: "  " },
          { key: "Status", op: "!=", value: "Requested" },
        ),
      ),
    ).toEqual({});
  });

  test("lookups, IDs, read-only and unknown fields are ignored", () => {
    expect(
      prefillFromFilter(
        schema,
        and(
          { key: "Brand category", op: "=", value: "Drinks" },
          { key: "id", op: "=", value: "7" },
          { key: "Created", op: "=", value: "2026-12-01" },
          { key: "Gone", op: "=", value: "x" },
          { key: "Brand", op: "=", value: "3" },
        ),
      ),
    ).toEqual({ Brand: "3" });
  });

  test("no filter, no values", () => {
    expect(prefillFromFilter(schema, null)).toEqual({});
    expect(prefillFromFilter(schema, undefined)).toEqual({});
  });
});

describe("Unit: the Saved view column of a database table", () => {
  const tiles = (md: string) => {
    const block = parseDashboard(md)[0];
    if (block?.kind !== "databases") throw new Error("no database table");
    return block.rows;
  };

  test("is read as the tile's view, not as Open as", () => {
    const rows = tiles(
      [
        "| Database | File | Open as | Saved view |",
        "| --- | --- | --- | --- |",
        "| Open deals | [[Collaborations.csv]] | table | Open deals |",
        "| Payments | [[Collaborations.csv]] | card | **Payments** |",
        "| Brands | [[Brands.csv]] | card | |",
      ].join("\n"),
    );
    expect(rows).toEqual([
      { name: "Open deals", target: "Collaborations.csv", openAs: "table", view: "Open deals" },
      { name: "Payments", target: "Collaborations.csv", openAs: "card", view: "Payments" },
      { name: "Brands", target: "Brands.csv", openAs: "card" },
    ]);
  });

  test("in German too, next to Ansicht (open as)", () => {
    const rows = tiles(
      [
        "| Datenbank | Datei | Ansicht | Gespeicherte Ansicht |",
        "| --- | --- | --- | --- |",
        "| Offen | [[Collaborations.csv]] | Karten | Open deals |",
      ].join("\n"),
    );
    expect(rows[0]).toMatchObject({ openAs: "card", view: "Open deals" });
  });

  test("a plain View column still means Open as", () => {
    const rows = tiles(
      ["| Database | File | View |", "| --- | --- | --- |", "| B | [[Brands.csv]] | table |"].join(
        "\n",
      ),
    );
    expect(rows[0]).toEqual({ name: "B", target: "Brands.csv", openAs: "table" });
  });
});
