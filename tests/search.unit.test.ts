/**
 * The [!search] widget: words and exact phrases, case and accents ignored,
 * every field (long text, choices, linked names, lookups), marked snippets,
 * and 5,000 records without delay.
 */

import { lookupResolver } from "../src/data/lookup";
import { recordValues } from "../src/data/filter";
import {
  buildIndex,
  isEmptyQuery,
  matchingRows,
  parseQuery,
  search,
  sourceList,
} from "../src/dashboard/searchWidget";
import { fieldLabel } from "../src/schema/types";
import { lessons, lessonTitles } from "./helpers/lessons";

describe("Unit: the [!search] widget", () => {
  const db = lessons();
  db.set(db.rowById("5"), "Title", "Tomato sauce à la crème");
  const titles = lessonTitles(db);
  const lookups = lookupResolver(db, () => db);
  // What the view indexes: names for linked records, a lookup's values.
  const text = (row: number, key: string) => {
    const f = db.field(key)!;
    if (f.type === "relation")
      return db
        .get(row, key)
        .split(",")
        .map((id) => titles.get(id.trim()) ?? "")
        .join(", ");
    return recordValues(db, row, key, { lookups }).values.join(", ");
  };
  const fields = db.schema.fields.map((f) => ({ key: f.key, label: fieldLabel(f) }));
  const index = buildIndex([...Array(db.size).keys()], fields, text, (r) => db.get(r, "Title"));
  const ids = (q: string) => search(index, parseQuery(q), "Title").map((h) => db.idOf(h.row));

  test("reads words and phrases", () => {
    expect(parseQuery(' Pasta  "Tomato   SAUCE" crème ')).toEqual({
      words: ["pasta", "creme"],
      phrases: ["tomato sauce"],
    });
    expect(isEmptyQuery(parseQuery('  "" '))).toBe(true);
  });

  test("ignores case and accents", () => {
    // 6 requires 5: found by the linked record's name.
    expect(ids("CREME")).toEqual(["5", "6"]);
    expect(ids("crème")).toEqual(["5", "6"]);
  });

  test("every word must occur, in any field", () => {
    // “Bread dough” is 3's title and the lesson 4 requires.
    expect(ids("dough bread")).toEqual(["3", "4"]);
    expect(ids("doughs pasta")).toEqual(["4"]);
    expect(ids("dough nothing")).toEqual([]);
  });

  test("a phrase in quotes must occur as written", () => {
    expect(ids('"sourdough loaf"')).toEqual(["8", "7"]);
    expect(ids('"loaf sourdough"')).toEqual([]);
  });

  test("finds names of linked records and lookup values", () => {
    // Lasagne requires Pasta dough: found by the linked name, title matches first.
    expect(ids("pasta")).toEqual(["4", "6"]);
    const hit = search(index, parseQuery("pasta"), "Title")[1];
    expect(hit.snippets.map((s) => s.label)).toEqual(["Requires", "Required titles"]);
  });

  test("marks the found words, in the original spelling", () => {
    const hit = search(index, parseQuery("creme"), "Title")[0];
    expect(hit.snippets[0].parts).toEqual([
      { text: "Tomato sauce à la ", mark: false },
      { text: "crème", mark: true },
    ]);
  });

  test("cuts long text around the first match", () => {
    const long = buildIndex(
      [0],
      [{ key: "Notes", label: "Notes" }],
      () =>
        `${"Lorem ipsum dolor sit amet ".repeat(10)}the secret ingredient ${"is love ".repeat(20)}`,
      () => "X",
    );
    const parts = search(long, parseQuery("secret"))[0].snippets[0].parts;
    expect(parts[0]).toEqual({ text: "…", mark: false });
    expect(parts.find((p) => p.mark)?.text).toBe("secret");
    expect(parts[parts.length - 1]).toEqual({ text: "…", mark: false });
    expect(parts.map((p) => p.text).join("").length).toBeLessThan(100);
  });

  test("5,000 records search without delay", () => {
    const rows = Array.from({ length: 5000 }, (_, i) => i);
    const big = buildIndex(
      rows,
      fields,
      (r, key) => `${key} value ${r} ${r % 7 === 0 ? "Crème brûlée" : "bread"} with some words`,
      (r) => `Record ${r}`,
    );
    const t = Date.now();
    for (const q of ["c", "cr", "cre", "crem", "creme", "creme brulee"])
      matchingRows(big, parseQuery(q));
    expect(Date.now() - t).toBeLessThan(400);
    expect(matchingRows(big, parseQuery("creme brulee")).size).toBe(715);
  });

  test("reads one or several sources", () => {
    expect(sourceList("[[Lessons.csv]], [[Class/Recipes.csv|Recipes]]")).toEqual([
      "Lessons.csv",
      "Class/Recipes.csv",
    ]);
    expect(sourceList("Lessons.csv, Recipes.csv")).toEqual(["Lessons.csv", "Recipes.csv"]);
    expect(sourceList("[Lessons](My%20Lessons.csv)")).toEqual(["My Lessons.csv"]);
    expect(sourceList("")).toEqual([]);
  });
});
