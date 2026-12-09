/**
 * Dashboard widgets and tiles that open a saved table view: finding the view
 * by name or id, the values a new record of the view starts with, and the
 * "Saved view" column of a database table. Data modeled on the sample
 * vault's Mia's Kitchen (made up).
 */

import { parseDashboard } from "../src/dashboard/parse";
import { cleanViews, findViewByName, prefillFromView, renameInViews } from "../src/data/tableViews";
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

describe("Unit: values of a new record in a group (prefillFromView)", () => {
  const pre = (filter: RecordFilter | undefined, defaults?: Record<string, string>) =>
    prefillFromView(schema, { filter, defaults });
  const ids = (field: FieldSchema, value: string) =>
    field.key === "Brand"
      ? (({ "Nonna Rosa Pasta": "3", "3": "3" } as Record<string, string>)[value] ?? null)
      : null;

  test("= sets the value and locks the field", () => {
    expect(pre(and({ key: "Status", op: "=", value: "Confirmed" }))).toEqual({
      values: { Status: "Confirmed" },
      locked: ["Status"],
      skipped: [],
    });
  });

  test("any of and contains on a choice take the first value", () => {
    expect(
      pre(and({ key: "Status", op: "any of", values: ["", "Requested", "Confirmed"] })).values,
    ).toEqual({ Status: "Requested" });
    expect(pre(and({ key: "Status", op: "contains", value: "Confirmed" })).values).toEqual({
      Status: "Confirmed",
    });
  });

  test("a multiple choice collects its values", () => {
    expect(
      pre(
        and(
          { key: "Platforms", op: "contains", value: "Reel" },
          { key: "Platforms", op: "any of", values: ["Story", "Reel"] },
          { key: "Platforms", op: "=", value: "reel" },
        ),
      ).values,
    ).toEqual({ Platforms: "Reel, Story" });
  });

  test("a relation gets the linked record's ID, also when named by title", () => {
    expect(
      prefillFromView(
        schema,
        { filter: and({ key: "Brand", op: "=", value: "Nonna Rosa Pasta" }) },
        { relationId: ids },
      ).values,
    ).toEqual({ Brand: "3" });
  });

  test("or: the first alternative that fills in something", () => {
    const r = pre({
      join: "or",
      items: [
        { key: "Fee", op: ">", value: "100" },
        and(
          { key: "Status", op: "=", value: "Requested" },
          { key: "Post date", op: "in", value: "this month" },
        ),
        { key: "Status", op: "=", value: "Confirmed" },
      ],
    });
    expect(r.values).toEqual({ Status: "Requested" });
    expect(r.skipped.map((c) => c.key)).toEqual(["Post date"]);
  });

  test("an or group nothing can fill in is skipped as a whole", () => {
    const r = pre(
      and(
        { key: "Title", op: "=", value: "Summer pesto" },
        {
          join: "or",
          items: [
            { key: "Fee", op: ">", value: "100" },
            { key: "Fee", op: "empty" },
          ],
        },
      ),
    );
    expect(r.values).toEqual({ Title: "Summer pesto" });
    expect(r.skipped.map((c) => c.op)).toEqual([">", "empty"]);
  });

  test("comparisons, periods, empty checks, != and placeholders set nothing", () => {
    const r = pre(
      and(
        { key: "Fee", op: ">", value: "100" },
        { key: "Post date", op: "in", value: "this month" },
        { key: "Post date", op: "=", value: "{today}" },
        { key: "Title", op: "not empty" },
        { key: "Status", op: "!=", value: "Requested" },
      ),
    );
    expect(r.values).toEqual({});
    expect(r.locked).toEqual([]);
    expect(r.skipped).toHaveLength(5);
  });

  test("lookups, IDs, read-only and unknown fields are ignored", () => {
    const r = pre(
      and(
        { key: "Brand category", op: "=", value: "Drinks" },
        { key: "id", op: "=", value: "7" },
        { key: "Created", op: "=", value: "2026-12-01" },
        { key: "Gone", op: "=", value: "x" },
        { key: "Brand", op: "=", value: "3" },
      ),
    );
    expect(r.values).toEqual({ Brand: "3" });
    expect(r.skipped.map((c) => c.key)).toEqual(["Brand category", "id", "Created", "Gone"]);
  });

  test("the view's own defaults come first; only the filter's fields are locked", () => {
    const r = pre(and({ key: "Status", op: "=", value: "Requested" }), {
      Status: "Confirmed",
      Title: "New collaboration",
      "Brand category": "Drinks",
      id: "9",
      Fee: " ",
    });
    expect(r.values).toEqual({ Status: "Confirmed", Title: "New collaboration" });
    expect(r.locked).toEqual(["Status"]);
  });

  test("no view, no filter: nothing", () => {
    expect(prefillFromView(schema, null)).toEqual({ values: {}, locked: [], skipped: [] });
    expect(pre(undefined)).toEqual({ values: {}, locked: [], skipped: [] });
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

describe("Unit: defaults kept with a view", () => {
  test("follow renamed fields and drop fields that can't take a value", () => {
    const s2: DatabaseSchema = {
      ...schema,
      views: [
        {
          id: "v1",
          name: "New deals",
          columns: ["Title"],
          defaults: { Status: "Requested", "Brand category": "Drinks", Gone: "x" },
        },
      ],
    };
    renameInViews(s2, "Status", "Stage");
    expect(s2.views?.[0].defaults).toEqual({
      Stage: "Requested",
      "Brand category": "Drinks",
      Gone: "x",
    });
    s2.fields = s2.fields.map((f) => (f.key === "Status" ? { ...f, key: "Stage" } : f));
    expect(cleanViews(s2).views?.[0].defaults).toEqual({ Stage: "Requested" });
  });
});
