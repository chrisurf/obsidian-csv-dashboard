/**
 * Records in groups for the grouped list and the board: the order of the
 * groups, records with several values, records without one, lookups and
 * linked records, and the value a card gets when it moves to another group.
 */

import { canMoveBetweenGroups, groupRecords, isGroupable, movedValue } from "../src/data/groups";
import {
  captureView,
  cleanViews,
  isModified,
  renameInViews,
  viewState,
} from "../src/data/tableViews";
import { lookupResolver } from "../src/data/lookup";
import { sortRows } from "../src/data/sort";
import { DEFAULT_CONTEXT, sortValue } from "../src/schema/format";
import { FieldSchema } from "../src/schema/types";
import { lessons, lessonTitles, VIS } from "./helpers/lessons";

describe("Unit: groups of records", () => {
  const db = lessons();
  const all = [...Array(db.size).keys()];
  const opts = {
    ctx: DEFAULT_CONTEXT,
    relationTitles: () => lessonTitles(db),
    lookups: lookupResolver(db, () => db),
  };
  const shape = (key: string, o = {}) =>
    groupRecords(db, all, key, { ...opts, ...o }).groups.map(
      (g) => `${g.label}: ${g.rows.map((r) => db.idOf(r)).join(" ")}`,
    );

  test("choices group in the order of their options, with their colors", () => {
    const res = groupRecords(db, all, "Chapter", opts);
    expect(res.groups.map((g) => [g.label, g.color, g.rows.length])).toEqual([
      ["Basics", "green", 2],
      ["Doughs", "orange", 4],
      ["Sauces", "red", 2],
    ]);
  });

  test("records without a value are last, in “None”, unless hidden", () => {
    expect(shape("Status")).toEqual(["Done: 1 2", "Next: 3", "None: 4 5 6 7 8"]);
    expect(shape("Status", { hideEmpty: true })).toEqual(["Done: 1 2", "Next: 3"]);
  });

  test("a record with several linked records is in each of their groups", () => {
    expect(shape("Requires")).toEqual([
      "Bread dough: 4",
      "Knife skills: 2 3",
      "Pasta dough: 6",
      "Sourdough loaf: 7",
      "Sourdough starter: 8",
      "Stocks: 5",
      "Tomato sauce: 6",
      "None: 1",
    ]);
  });

  test("groups of linked records follow a field of the linked record (group-sort)", () => {
    const nr = (id: string) => {
      const r = db.rowById(id);
      return r < 0 ? "" : sortValue(db.get(r, "Chapter"), db.field("Chapter")!);
    };
    const res = groupRecords(db, all, "Requires", { ...opts, order: nr, hideEmpty: true });
    expect(res.groups.map((g) => g.label).slice(0, 3)).toEqual([
      "Knife skills",
      "Stocks",
      "Bread dough",
    ]);
  });

  test("a lookup groups by the linked field's values", () => {
    expect(shape("Required titles")[0]).toBe("Bread dough: 4");
    expect(groupRecords(db, all, "Required titles", opts).field.type).toBe("text");
  });

  test("numbers group by value; records keep the order they come in", () => {
    const sorted = sortRows(all, [{ key: "Title", dir: "desc" }], (r) =>
      db.get(r, "Title").toLowerCase(),
    );
    expect(groupRecords(db, sorted, "Nr", opts).groups.map((g) => g.label)).toEqual([
      "1",
      "2",
      "3",
      "4",
    ]);
    expect(shape("Nr")[0]).toBe("1: 1 3 5");
    const desc = groupRecords(db, sorted, "Nr", opts).groups[0].rows.map((r) => db.idOf(r));
    expect(desc).toEqual(["5", "1", "3"]);
  });

  test("a new value in the data is a new group", () => {
    const db2 = lessons();
    db2.set(0, "Chapter", "Desserts");
    const res = groupRecords(db2, all, "Chapter", opts);
    expect(res.groups.map((g) => g.label)).toEqual(["Basics", "Doughs", "Sauces", "Desserts"]);
  });

  test("moving a card sets the group's value; several values swap one", () => {
    const select = db.field("Chapter")!;
    expect(movedValue(select, "Basics", "Basics", "Doughs")).toBe("Doughs");
    expect(movedValue(select, "Basics", "Basics", "")).toBe("");
    const multi: FieldSchema = { key: "Tags", type: "multiselect", visible: VIS };
    expect(movedValue(multi, "Quick, Vegan", "Quick", "Slow")).toBe("Vegan, Slow");
    expect(movedValue(multi, "Quick, Vegan", "Quick", "Vegan")).toBe("Vegan");
    expect(movedValue(multi, "Quick", "Quick", "")).toBe("");
    expect(movedValue(db.field("Required titles")!, "", "a", "b")).toBeNull();
    expect(canMoveBetweenGroups({ ...select, readonly: true })).toBe(false);
  });
});

describe("Unit: the table as a board in a segment", () => {
  test("a segment stores the board's field and follows renames", () => {
    const db = lessons();
    const state = { columns: ["Title"], filter: null, sort: [], board: "Chapter" };
    const view = captureView(db.schema, "v1", "By chapter", state);
    expect(view.board).toBe("Chapter");
    expect(viewState(db.schema, view).board).toBe("Chapter");
    expect(isModified(db.schema, view, { ...state, board: null })).toBe(true);
    expect(isModified(db.schema, view, state)).toBe(false);
    renameInViews({ ...db.schema, views: [view] }, "Chapter", "Part");
    expect(view.board).toBe("Part");
    db.schema.views = [{ ...view, board: "Gone" }];
    expect(cleanViews(db.schema).views?.[0].board).toBeUndefined();
  });

  test("lists the fields a board can group by", () => {
    const keys = lessons()
      .schema.fields.filter(isGroupable)
      .map((f) => f.key);
    expect(keys).toEqual(["Title", "Chapter", "Nr", "Status", "Requires", "Required titles"]);
  });
});

describe("Unit: groups in a given order", () => {
  test("order: puts the named groups first, by value or name", () => {
    const db = lessons();
    const all = [...Array(db.size).keys()];
    const res = groupRecords(db, all, "Chapter", {
      ctx: DEFAULT_CONTEXT,
      first: ["sauces", "Doughs"],
    });
    expect(res.groups.map((g) => g.label)).toEqual(["Sauces", "Doughs", "Basics"]);
    const linked = groupRecords(db, all, "Requires", {
      ctx: DEFAULT_CONTEXT,
      relationTitles: () => lessonTitles(db),
      first: ["Stocks"],
    });
    expect(linked.groups[0].label).toBe("Stocks");
    expect(linked.groups[linked.groups.length - 1].label).toBe("None");
  });
});
