/**
 * Sorting by several fields: the pure levels (parse, click, marks), the
 * dashboard list (`sort: Chapter, Nr desc`, lookups, relations) and saved
 * segments with more than one level.
 */

import { requireField } from "../src/data/filter";
import { lookupResolver } from "../src/data/lookup";
import { clickSort, parseSortLevels, sortMark, sortRows, viewSortLevels } from "../src/data/sort";
import { cleanViews } from "../src/data/tableViews";
import { topRecords } from "../src/dashboard/aggregate";
import { compareValues, sortValue } from "../src/schema/format";
import { FieldSchema } from "../src/schema/types";
import { lessons, lessonTitles } from "./helpers/lessons";

describe("Unit: sort levels", () => {
  const db = lessons();
  const value = (r: number, key: string) => sortValue(db.get(r, key), db.field(key)!);
  const titles = (rows: number[]) => rows.map((r) => db.get(r, "Title"));
  const all = [...Array(db.size).keys()];

  test("sorts by the first level, then by the next on ties", () => {
    const rows = sortRows(
      all,
      [
        { key: "Chapter", dir: "asc" },
        { key: "Nr", dir: "desc" },
      ],
      value,
    );
    expect(titles(rows)).toEqual([
      "Stocks",
      "Knife skills",
      "Sourdough loaf",
      "Sourdough starter",
      "Pasta dough",
      "Bread dough",
      "Lasagne",
      "Tomato sauce",
    ]);
  });

  test("empty values go last in every level, in both directions", () => {
    for (const dir of ["asc", "desc"] as const) {
      const rows = sortRows(all, [{ key: "Status", dir }], value);
      expect(titles(rows).slice(-5)).toEqual([
        "Pasta dough",
        "Tomato sauce",
        "Lasagne",
        "Sourdough starter",
        "Sourdough loaf",
      ]);
    }
  });

  test("reads `A asc, B desc` and the old one-field form", () => {
    const resolve = (n: string) => requireField(db, n);
    expect(parseSortLevels("chapter asc, Nr descending", resolve)).toEqual([
      { key: "Chapter", dir: "asc" },
      { key: "Nr", dir: "desc" },
    ]);
    expect(parseSortLevels("Nr desc", resolve)).toEqual([{ key: "Nr", dir: "desc" }]);
    expect(parseSortLevels("", resolve)).toEqual([]);
    expect(() => parseSortLevels("Chapter, Nope", resolve)).toThrow("Nope");
  });

  test("a click sorts by one column; Shift-click adds, flips and removes levels", () => {
    let s = clickSort([], "Chapter", false);
    expect(s).toEqual([{ key: "Chapter", dir: "asc" }]);
    s = clickSort(s, "Nr", true);
    expect(s).toEqual([
      { key: "Chapter", dir: "asc" },
      { key: "Nr", dir: "asc" },
    ]);
    expect(sortMark(s, "Chapter")).toBe("↑1");
    s = clickSort(s, "Nr", true);
    expect(sortMark(s, "Nr")).toBe("↓2");
    expect(clickSort(s, "Nr", true)).toEqual([{ key: "Chapter", dir: "asc" }]);
    // A plain click on a level of several starts over with that column.
    expect(clickSort(s, "Nr", false)).toEqual([{ key: "Nr", dir: "asc" }]);
    expect(clickSort([{ key: "Nr", dir: "asc" }], "Nr", false)).toEqual([
      { key: "Nr", dir: "desc" },
    ]);
    expect(clickSort([{ key: "Nr", dir: "desc" }], "Nr", false)).toEqual([]);
    expect(sortMark([{ key: "Nr", dir: "asc" }], "Nr")).toBe("↑");
    // Three levels at most.
    const three = ["Status", "Title"].reduce((acc, k) => clickSort(acc, k, true), s);
    expect(clickSort(three, "id", true)).toHaveLength(3);
  });

  test("a saved segment keeps several levels; broken ones are dropped", () => {
    expect(
      viewSortLevels({ key: "Chapter", dir: "asc" }, [
        { key: "Nr", dir: "desc" },
        { key: "Chapter", dir: "desc" },
      ]),
    ).toEqual([
      { key: "Chapter", dir: "asc" },
      { key: "Nr", dir: "desc" },
    ]);
    const schema = lessons().schema;
    schema.views = [
      {
        id: "v1",
        name: "Course order",
        columns: ["Title"],
        sort: { key: "Chapter", dir: "asc" },
        thenBy: [
          { key: "Gone", dir: "asc" },
          { key: "Nr", dir: "asc" },
        ],
      },
    ];
    const { views } = cleanViews(schema);
    expect(views?.[0].sort).toEqual({ key: "Chapter", dir: "asc" });
    expect(views?.[0].thenBy).toEqual([{ key: "Nr", dir: "asc" }]);
  });
});

describe("Unit: sorting dashboard lists", () => {
  const db = lessons();
  const opts = {
    relationTitles: () => lessonTitles(db),
    lookups: lookupResolver(db, () => db),
  };
  const titles = (sort: string, limit = 8) =>
    topRecords(db, { ...opts, sort, limit }).rows.map((r) => db.get(r, "Title"));

  test("sort: A asc, B desc", () => {
    expect(titles("Chapter asc, Nr desc", 4)).toEqual([
      "Stocks",
      "Knife skills",
      "Sourdough loaf",
      "Sourdough starter",
    ]);
  });

  test("a list sorts by a lookup and by the names of linked records", () => {
    // Required titles: Bread dough (4), Knife skills (2, 3), Pasta dough (6) …
    expect(titles("Required titles", 3)).toEqual(["Pasta dough", "Stocks", "Bread dough"]);
    // First linked lesson, by name, descending: Stocks, Sourdough starter …
    expect(titles("Requires desc", 2)).toEqual(["Tomato sauce", "Sourdough loaf"]);
  });

  test("the sorted fields show next to the title", () => {
    const res = topRecords(db, { ...opts, sort: "Chapter, Nr" });
    expect(res.columns).toEqual(["Chapter", "Nr"]);
  });
});

describe("Unit: choices sort in the order of their options", () => {
  test("High, Medium, Low — not alphabetically; other values after them", () => {
    const priority: FieldSchema = {
      key: "Priority",
      type: "select",
      options: [{ value: "High" }, { value: "Medium" }, { value: "Low" }],
      visible: { table: true, form: true, card: true },
    };
    const values = ["Low", "", "Someday", "high", "Medium", "Asap"];
    const sorted = sortRows(
      values.map((_, i) => i),
      [{ key: "Priority", dir: "asc" }],
      (r) => sortValue(values[r], priority),
    ).map((r) => values[r]);
    expect(sorted).toEqual(["high", "Medium", "Low", "Asap", "Someday", ""]);
    const multi = { ...priority, type: "multiselect" as const };
    expect(
      compareValues(sortValue("Low, High", multi), sortValue("Medium", multi)),
    ).toBeGreaterThan(0);
  });
});
