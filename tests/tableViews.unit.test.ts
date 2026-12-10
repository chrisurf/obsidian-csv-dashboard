/**
 * Saved table views: columns, filter and sort per view, kept in the schema
 * line, following renames and removals. Data modeled on the sample vault's
 * Mia's Kitchen collaborations (made up).
 */

import { Database } from "../src/data/database";
import {
  ALL_FIELDS,
  captureView,
  cleanViews,
  columnFields,
  defaultColumns,
  deleteView,
  findView,
  isModified,
  newViewId,
  renameInViews,
  saveView,
  viewNameProblem,
  viewState,
} from "../src/data/tableViews";
import { applyDraft } from "../src/schemaEditor/apply";
import { createDraft, removeField } from "../src/schemaEditor/draft";
import { reconcileSchema } from "../src/schema/detect";
import { DatabaseSchema, TableView } from "../src/schema/types";

const CSV = [
  "id,Title,Status,Post date,Fee,Paid,Notes",
  "101,Oat latte pancakes,Posted,2026-03-06,650.00,yes,Most saved reel",
  "102,Sunday sourdough,Posted,2026-04-19,400.00,no,",
  "103,Summer pesto,Booked,2026-07-02,550.00,no,Shoot in the garden",
  "",
].join("\n");

const load = () => Database.parse(CSV);

const openDeals: TableView = {
  id: "vopen",
  name: "Open deals",
  columns: ["Title", "Status", "Fee"],
  filter: { join: "and", items: [{ key: "Status", op: "any of", values: ["Booked"] }] },
  sort: { key: "Fee", dir: "desc" },
};

const withViews = (): Database => {
  const db = load();
  db.schema.views = [
    JSON.parse(JSON.stringify(openDeals)) as TableView,
    { id: "vpay", name: "Payments", columns: ["Title", "Fee", "Paid"] },
  ];
  db.schema.defaultView = "vopen";
  return db;
};

describe("Unit: table views — state", () => {
  it("All fields shows the table fields with the pinned filter and no sort", () => {
    const db = load();
    db.field("Notes")!.visible.table = false;
    db.schema.filter = { join: "and", items: [{ key: "Paid", op: "=", value: "no" }] };
    const st = viewState(db.schema, null);
    expect(st.columns).toEqual(["id", "Title", "Status", "Post date", "Fee", "Paid"]);
    expect(st.filter).toEqual(db.schema.filter);
    expect(st.filter).not.toBe(db.schema.filter);
    expect(st.sort).toEqual([]);
    expect(defaultColumns(db.schema)).toEqual(st.columns);
  });

  it("a saved view brings its columns, filter and sort", () => {
    const db = withViews();
    const st = viewState(db.schema, findView(db.schema, "vopen"));
    expect(st.columns).toEqual(["Title", "Status", "Fee"]);
    expect(st.filter).toEqual(openDeals.filter);
    expect(st.sort).toEqual([{ key: "Fee", dir: "desc" }]);
    expect(columnFields(db.schema, st.columns).map((f) => f.key)).toEqual(st.columns);
  });

  it("finds views by id; unknown ids and null mean All fields", () => {
    const db = withViews();
    expect(findView(db.schema, "vpay")?.name).toBe("Payments");
    expect(findView(db.schema, "nope")).toBeNull();
    expect(findView(db.schema, null)).toBeNull();
    expect(findView(db.schema, "")).toBeNull();
  });

  it("falls back to the default columns when a view has none left", () => {
    const db = load();
    const st = viewState(db.schema, { id: "x", name: "Empty", columns: ["Gone"] });
    expect(st.columns).toEqual(defaultColumns(db.schema));
  });

  it("columnFields skips unknown and repeated keys and keeps the order", () => {
    const db = load();
    expect(columnFields(db.schema, ["Fee", "Gone", "Title", "Fee"]).map((f) => f.key)).toEqual([
      "Fee",
      "Title",
    ]);
  });
});

describe("Unit: table views — modified", () => {
  it("a saved view is modified by columns, filter or sort", () => {
    const db = withViews();
    const view = findView(db.schema, "vopen");
    const st = viewState(db.schema, view);
    expect(isModified(db.schema, view, st)).toBe(false);
    expect(isModified(db.schema, view, { ...st, columns: ["Status", "Title", "Fee"] })).toBe(true);
    expect(isModified(db.schema, view, { ...st, filter: null })).toBe(true);
    expect(isModified(db.schema, view, { ...st, sort: [{ key: "Fee", dir: "asc" }] })).toBe(true);
    expect(isModified(db.schema, view, { ...st, sort: [] })).toBe(true);
    const twoLevels = { ...st, sort: [...st.sort, { key: "Title", dir: "asc" as const }] };
    expect(isModified(db.schema, view, twoLevels)).toBe(true);
  });

  it("All fields counts only the columns", () => {
    const db = load();
    const st = viewState(db.schema, null);
    const other = {
      ...st,
      filter: { join: "and" as const, items: [{ key: "Paid", op: "=" as const, value: "no" }] },
      sort: [{ key: "Fee", dir: "asc" as const }],
    };
    expect(isModified(db.schema, null, other)).toBe(false);
    expect(isModified(db.schema, null, { ...st, columns: ["Title"] })).toBe(true);
  });

  it("ignores incomplete filter conditions", () => {
    const db = withViews();
    const view = findView(db.schema, "vpay");
    const st = viewState(db.schema, view);
    const loose = { join: "and" as const, items: [{ key: "Fee", op: ">" as const, value: "" }] };
    expect(isModified(db.schema, view, { ...st, filter: loose })).toBe(false);
  });
});

describe("Unit: table views — save, rename, delete", () => {
  it("captures the current state as a view", () => {
    const db = load();
    const view = captureView(db.schema, "v1", "  Payments ", {
      columns: ["Title", "Gone", "Fee", "Paid"],
      filter: { join: "and", items: [{ key: "Paid", op: "=", value: "no" }] },
      sort: [{ key: "Fee", dir: "desc" }],
      board: null,
    });
    expect(view).toEqual({
      id: "v1",
      name: "Payments",
      columns: ["Title", "Fee", "Paid"],
      filter: { join: "and", items: [{ key: "Paid", op: "=", value: "no" }] },
      sort: { key: "Fee", dir: "desc" },
    });
    const bare = captureView(db.schema, "v2", "Plain", {
      columns: ["Title"],
      filter: null,
      sort: [],
      board: null,
    });
    expect(bare).toEqual({ id: "v2", name: "Plain", columns: ["Title"] });
    // Further levels go to `thenBy`; the first stays `sort` for older versions.
    const levels = captureView(db.schema, "v3", "Levels", {
      columns: ["Title"],
      filter: null,
      sort: [
        { key: "Paid", dir: "asc" },
        { key: "Fee", dir: "desc" },
        { key: "Gone", dir: "asc" },
      ],
      board: null,
    });
    expect(levels.sort).toEqual({ key: "Paid", dir: "asc" });
    expect(levels.thenBy).toEqual([{ key: "Fee", dir: "desc" }]);
    expect(viewState(db.schema, levels).sort).toEqual([
      { key: "Paid", dir: "asc" },
      { key: "Fee", dir: "desc" },
    ]);
  });

  it("adds, replaces and deletes views; the default falls back", () => {
    const db = withViews();
    saveView(db.schema, { id: "vpay", name: "Payments", columns: ["Fee"] });
    expect(findView(db.schema, "vpay")?.columns).toEqual(["Fee"]);
    saveView(db.schema, { id: "vnew", name: "Reading", columns: ["Title"] });
    expect(db.schema.views?.map((v) => v.id)).toEqual(["vopen", "vpay", "vnew"]);
    deleteView(db.schema, "vopen");
    expect(db.schema.defaultView).toBeUndefined();
    deleteView(db.schema, "vpay");
    deleteView(db.schema, "vnew");
    expect(db.schema.views).toBeUndefined();
  });

  it("checks names", () => {
    const db = withViews();
    expect(viewNameProblem(db.schema, "  ")).toBe("Enter a name.");
    expect(viewNameProblem(db.schema, "open DEALS")).toMatch(/exists/);
    expect(viewNameProblem(db.schema, "Open deals", "vopen")).toBeNull();
    expect(viewNameProblem(db.schema, ALL_FIELDS.toLowerCase())).toMatch(/built-in/);
    expect(viewNameProblem(db.schema, "Unpaid")).toBeNull();
  });

  it("makes new ids that are not taken", () => {
    const db = withViews();
    const first = newViewId(db.schema, () => 0.5);
    saveView(db.schema, { id: first, name: "One", columns: ["Title"] });
    const seq = [0.5, 0.25];
    const second = newViewId(db.schema, () => seq.shift() ?? 0.75);
    expect(second).not.toBe(first);
    expect(second).toMatch(/^v[0-9a-z]+$/);
  });
});

describe("Unit: table views — renames and removals", () => {
  it("renameInViews follows a field in columns, filter and sort", () => {
    const db = withViews();
    renameInViews(db.schema, "Fee", "Amount");
    const view = findView(db.schema, "vopen")!;
    expect(view.columns).toEqual(["Title", "Status", "Amount"]);
    expect(view.sort).toEqual({ key: "Amount", dir: "desc" });
    renameInViews(db.schema, "Status", "Stage");
    expect(view.filter).toEqual({
      join: "and",
      items: [{ key: "Stage", op: "any of", values: ["Booked"] }],
    });
  });

  it("renaming a column updates the views", () => {
    const db = withViews();
    db.renameColumn("Fee", "Amount");
    expect(findView(db.schema, "vpay")?.columns).toEqual(["Title", "Amount", "Paid"]);
    expect(findView(db.schema, "vopen")?.sort?.key).toBe("Amount");
  });

  it("removing a column drops it from the views", () => {
    const db = withViews();
    db.removeColumn("Status");
    const view = findView(db.schema, "vopen")!;
    expect(view.columns).toEqual(["Title", "Fee"]);
    expect(view.filter).toBeUndefined();
    expect(view.sort).toEqual({ key: "Fee", dir: "desc" });
    db.removeColumn("Fee");
    expect(findView(db.schema, "vopen")?.sort).toBeUndefined();
    expect(findView(db.schema, "vopen")?.columns).toEqual(["Title"]);
  });

  it("the field configurator renames and removes fields in views", () => {
    const db = withViews();
    const draft = createDraft(db);
    draft.fields.find((d) => d.field.key === "Fee")!.field.key = "Amount";
    removeField(draft, draft.fields.find((d) => d.field.key === "Paid")!.uid);
    applyDraft(db, draft);
    expect(findView(db.schema, "vpay")?.columns).toEqual(["Title", "Amount"]);
    expect(findView(db.schema, "vopen")?.sort).toEqual({ key: "Amount", dir: "desc" });
  });

  it("a lookup field can be a column and follows its rename", () => {
    const db = withViews();
    db.schema.fields.push({
      key: "Brand name",
      type: "lookup",
      visible: { table: true, form: true, card: true },
      lookup: { relation: "Brand", field: "Name" },
    });
    saveView(db.schema, { id: "vlook", name: "Brands", columns: ["Title", "Brand name"] });
    expect(viewState(db.schema, findView(db.schema, "vlook")).columns).toEqual([
      "Title",
      "Brand name",
    ]);
    const draft = createDraft(db);
    draft.fields.find((d) => d.field.key === "Brand name")!.field.key = "Brand";
    applyDraft(db, draft);
    expect(findView(db.schema, "vlook")?.columns).toEqual(["Title", "Brand"]);
  });
});

describe("Unit: table views — stored and cleaned", () => {
  it("survives the schema line", () => {
    const db = withViews();
    const again = Database.parse(db.serialize(true));
    expect(again.schema.views).toEqual(db.schema.views);
    expect(again.schema.defaultView).toBe("vopen");
    expect(again.serialize(false)).toBe(db.serialize(false));
  });

  it("cleanViews drops unknown keys, broken views and a lost default", () => {
    const db = load();
    const schema: DatabaseSchema = {
      ...db.schema,
      views: [
        {
          id: "a",
          name: "Open deals",
          columns: ["Title", "Gone", "Fee", "Title"],
          filter: {
            join: "and",
            items: [
              { key: "Gone", op: "=", value: "x" },
              { key: "Paid", op: "=", value: "no" },
            ],
          },
          sort: { key: "Gone", dir: "asc" },
        },
        { id: "a", name: "Duplicate id", columns: [] },
        { id: "", name: "No id", columns: [] },
        { id: "b", name: " ", columns: [] },
      ],
      defaultView: "b",
    };
    const out = cleanViews(schema);
    expect(out.changed).toBe(true);
    expect(out.views).toEqual([
      {
        id: "a",
        name: "Open deals",
        columns: ["Title", "Fee"],
        filter: { join: "and", items: [{ key: "Paid", op: "=", value: "no" }] },
      },
    ]);
    expect(out.defaultView).toBeUndefined();
    expect(cleanViews(db.schema).changed).toBe(false);
  });

  it("reconcileSchema keeps views in step with the file's columns", () => {
    const db = withViews();
    const header = db.header.filter((h) => h !== "Paid");
    const rows = db.rows.map((r) => r.filter((_, i) => db.header[i] !== "Paid"));
    const { schema, changed } = reconcileSchema(db.schema, header, rows);
    expect(changed).toBe(true);
    expect(schema.views?.find((v) => v.id === "vpay")?.columns).toEqual(["Title", "Fee"]);
    expect(schema.defaultView).toBe("vopen");
    // The stored schema itself is left alone.
    expect(db.schema.views?.find((v) => v.id === "vpay")?.columns).toContain("Paid");
  });
});
