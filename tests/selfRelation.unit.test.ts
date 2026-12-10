/**
 * Relations within one database: a lesson requires other lessons of the same
 * list. Lookups, `where`, groups and the card's heading work like with two
 * files, and a cycle (7 ↔ 8) never loops.
 */

import { backlinkTitle } from "../src/data/linkRecords";
import { lookupResolver, lookupValues } from "../src/data/lookup";
import { aggregate, filterRows, groupBy } from "../src/dashboard/aggregate";
import { DEFAULT_CONTEXT } from "../src/schema/format";
import { relationTargetFor, relationTargetPath } from "../src/schema/relations";
import { lessons, lessonTitles } from "./helpers/lessons";

describe("Unit: relations within one database", () => {
  const db = lessons();
  const titles = lessonTitles(db);
  const opts = {
    relationTitles: () => titles,
    lookups: lookupResolver(db, () => db),
  };

  test("a database stores a relation to itself by its file name", () => {
    expect(relationTargetFor("Class/Lessons.csv", "Class/Lessons.csv")).toBe("Lessons.csv");
    expect(relationTargetPath("Class/Lessons.csv", "Lessons.csv")).toBe("Class/Lessons.csv");
  });

  test("a lookup reads the linked lessons of the same database", () => {
    const row = db.rowById("6");
    const res = lookupValues(db, db.rows[row], db.field("Required titles")!, db);
    expect(res.values).toEqual(["Pasta dough", "Tomato sauce"]);
    // A cycle is one step only: 7 shows 8's title, nothing loops.
    const seven = lookupValues(db, db.rows[db.rowById("7")], db.field("Required titles")!, db);
    expect(seven.values).toEqual(["Sourdough loaf"]);
  });

  test("where and value operations treat it like any relation", () => {
    const ids = (where: string) => filterRows(db, where, opts).map((r) => db.idOf(r));
    expect(ids("Requires = Knife skills")).toEqual(["2", "3"]);
    expect(ids("Requires is empty")).toEqual(["1"]);
    expect(ids("Required titles = Stocks")).toEqual(["5"]);
    expect(aggregate(db, "count", "Requires = Sourdough loaf", opts).value).toBe(1);
  });

  test("charts group by the linked lessons", () => {
    const res = groupBy(db, { group: "Requires", ...opts }, DEFAULT_CONTEXT);
    const knife = res.groups.find((g) => g.key === "1");
    expect(knife?.value).toBe(2);
  });

  test("the card names the other direction", () => {
    expect(backlinkTitle("Lessons", "Requires", { inverse: "Required by", self: true })).toBe(
      "Required by",
    );
    expect(backlinkTitle("Lessons", "Requires", { self: true })).toBe("Linked here as Requires");
    expect(backlinkTitle("Books", "Author")).toBe("Books");
    expect(backlinkTitle("Books", "Editor", { several: true })).toBe("Books · Editor");
  });
});
