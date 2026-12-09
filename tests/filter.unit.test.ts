/**
 * The shared filter engine: conditions, groups, periods, anniversaries and
 * the `where` text of dashboards. Data from the sample vault's Home Library
 * (made up).
 */

import { readFileSync } from "fs";
import { join } from "path";
import { Database } from "../src/data/database";
import {
  cleanFilter,
  columnCondition,
  filterRecords,
  FilterError,
  isPeriod,
  joinWhere,
  matchesCondition,
  parsePeriod,
  parseWhere,
  setColumnCondition,
} from "../src/data/filter";
import {
  describeCondition,
  describeFilter,
  filterKind,
  operatorsFor,
} from "../src/data/filterLabels";
import { filterRows } from "../src/dashboard/aggregate";
import { RecordFilter } from "../src/schema/types";

const LIB = join(__dirname, "../test/vaults/sample/Home Library");
const books = Database.parse(readFileSync(join(LIB, "Books.csv"), "utf8"), { currency: "EUR" });
// A Wednesday.
const today = { year: 2026, month: 12, day: 9, hour: 0, minute: 0, second: 0 };
const ids = (filter: RecordFilter | null) =>
  filterRecords(books, filter, { today }).map((r) => Number(books.idOf(r)));
const n = (where: string) => filterRows(books, where, { today }).length;
const day = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m - 1, d) / 86400000);

describe("Unit: filter engine", () => {
  it("evaluates conditions joined by and / or, nested", () => {
    const filter: RecordFilter = {
      join: "or",
      items: [
        {
          join: "and",
          items: [
            { key: "Genre", op: "=", value: "novel" },
            { key: "Status", op: "=", value: "Read" },
          ],
        },
        { key: "Genre", op: "=", value: "Travel" },
      ],
    };
    expect(ids(filter)).toEqual([3, 5, 9, 15]);
    expect(ids(null)).toHaveLength(16);
    expect(ids({ join: "and", items: [] })).toHaveLength(16);
  });

  it("matches lists of choices: any of, all of, none of, empty", () => {
    const tags = (op: "any of" | "all of" | "none of", values: string[]) =>
      ids({ join: "and", items: [{ key: "Tags", op, values }] });
    expect(tags("any of", ["cosy", "summer"])).toHaveLength(9);
    expect(tags("all of", ["Cosy", "favourite"])).toEqual([1]);
    expect(tags("none of", ["cosy"])).toHaveLength(11);
    expect(tags("any of", ["", "adventure"])).toEqual([4, 5, 7, 11, 12, 14, 16]);
    expect(
      ids({
        join: "and",
        items: [{ key: "Status", op: "any of", values: ["Reading", "Want to read"] }],
      }),
    ).toHaveLength(6);
  });

  it("compares numbers as numbers", () => {
    expect(n("Pages > 300 and Pages <= 400")).toBe(4);
    expect(n("Rating >= 5")).toBe(4);
  });

  it("reads periods relative to today", () => {
    expect(parsePeriod("today", today)).toEqual({ start: day(2026, 12, 9), end: day(2026, 12, 9) });
    expect(parsePeriod("this week", today)).toEqual({
      start: day(2026, 12, 7),
      end: day(2026, 12, 13),
    });
    expect(parsePeriod("last week", today)).toEqual({
      start: day(2026, 11, 30),
      end: day(2026, 12, 6),
    });
    expect(parsePeriod("next month", today)).toEqual({
      start: day(2027, 1, 1),
      end: day(2027, 1, 31),
    });
    expect(parsePeriod("last month", today)).toEqual({
      start: day(2026, 11, 1),
      end: day(2026, 11, 30),
    });
    expect(parsePeriod("this year", today)).toEqual({
      start: day(2026, 1, 1),
      end: day(2026, 12, 31),
    });
    expect(parsePeriod("last 30 days", today)).toEqual({
      start: day(2026, 11, 9),
      end: day(2026, 12, 9),
    });
    expect(parsePeriod("Next  7 days", today)).toEqual({
      start: day(2026, 12, 9),
      end: day(2026, 12, 16),
    });
    expect(parsePeriod("next 2 months", today)?.end).toBe(day(2027, 2, 9));
    expect(isPeriod("soon")).toBe(false);
    expect(parsePeriod("last week of May", today)).toBeNull();
  });

  it("filters dates by period", () => {
    expect(n("Started in this month")).toBe(1);
    expect(n("Started in last 30 days")).toBe(2);
    expect(n("Finished in this year")).toBe(10);
    expect(n("Finished in last year")).toBe(0);
    expect(n("Finished not in this year")).toBe(6);
    expect(n("Started >= today - 30 and Started <= today")).toBe(2);
  });

  it("matches anniversaries whatever the year", () => {
    const people = Database.parse(
      "id,Name,Birthday\n1,Elena Marsh,1974-12-11\n2,Kenji Arata,1981-12-30\n3,Ana Lima,1990-01-03\n4,Pip Rowe,1988-02-29\n5,Ola Berg,\n",
    );
    people.field("Birthday")!.type = "date";
    const who = (where: string, base = today) =>
      filterRows(people, where, { today: base }).map((r) => people.get(r, "Name"));
    expect(who("Birthday anniversary in next 7 days")).toEqual(["Elena Marsh"]);
    expect(who("Birthday anniversary in this month")).toEqual(["Elena Marsh", "Kenji Arata"]);
    // Across the turn of the year.
    expect(who("Birthday anniversary in next 30 days")).toEqual([
      "Elena Marsh",
      "Kenji Arata",
      "Ana Lima",
    ]);
    expect(who("Birthday anniversary is today", { ...today, month: 1, day: 3 })).toEqual([
      "Ana Lima",
    ]);
    // 29 February is celebrated on 28 February in other years.
    expect(
      who("Birthday anniversary is today", { ...today, year: 2027, month: 2, day: 28 }),
    ).toEqual(["Pip Rowe"]);
  });

  it("matches yes/no values whatever the file stores", () => {
    const f = {
      key: "Paid",
      type: "boolean" as const,
      visible: { table: true, form: true, card: true },
    };
    expect(matchesCondition("ja", f, { key: "Paid", op: "any of", values: ["yes"] })).toBe(true);
    expect(matchesCondition("", f, { key: "Paid", op: "any of", values: ["no"] })).toBe(true);
    expect(matchesCondition("false", f, { key: "Paid", op: "none of", values: ["no"] })).toBe(
      false,
    );
  });

  it("finds linked records by ID or name in lists", () => {
    const relation = {
      key: "Author",
      type: "relation" as const,
      visible: { table: true, form: true, card: true },
      relation: { target: "Authors.csv" },
    };
    const relationTitles = () => new Map([["3", "Mara Wilde"]]);
    const c = (values: string[]) => ({ key: "Author", op: "any of" as const, values });
    expect(matchesCondition("3", relation, c(["3"]), { relationTitles })).toBe(true);
    expect(matchesCondition("3", relation, c(["mara wilde"]), { relationTitles })).toBe(true);
    expect(matchesCondition("2", relation, c(["Mara Wilde"]), { relationTitles })).toBe(false);
  });
});

describe("Unit: where text", () => {
  it("binds and tighter than or, and reads parentheses", () => {
    expect(n("Genre = Novel and Status = Read or Genre = Travel")).toBe(4);
    expect(n("Genre = Novel and (Status = Read or Format = Ebook)")).toBe(2);
    expect(n("(Genre = Novel or Genre = Travel) and Status = Want to read")).toBe(2);
    expect(n("Status = Reading or Status = Want to read")).toBe(6);
    expect(parseWhere(books, "Status = Read or Pages > 400")).toEqual({
      join: "or",
      items: [
        { key: "Status", op: "=", value: "Read" },
        { key: "Pages", op: ">", value: "400" },
      ],
    });
  });

  it("reads list operators, is / is not and period words", () => {
    expect(n("Tags contains any of cosy, summer")).toBe(9);
    expect(n("Tags all of cosy, favourite")).toBe(1);
    expect(n("Tags none of cosy")).toBe(11);
    expect(n("Status is any of Reading, 'Want to read'")).toBe(6);
    expect(n("Status is Reading")).toBe(2);
    expect(n("Status is not Read")).toBe(6);
    expect(n("Notes does not contain winter")).toBe(15);
  });

  it("keeps values with brackets and quoted and / or", () => {
    const db = Database.parse(
      "id,Title\n1,Salt and pepper\n2,Bread (sourdough)\n3,Tea or coffee\n4,Mia's Kitchen\n",
    );
    expect(filterRows(db, 'Title = "Salt and pepper"').length).toBe(1);
    expect(filterRows(db, "Title = 'Tea or coffee' or Title = Mia's Kitchen").length).toBe(2);
    expect(filterRows(db, "(Title = Bread (sourdough) or Title = Mia)").length).toBe(1);
    expect(filterRows(db, "Title contains (sour")).toHaveLength(1);
  });

  it("reports what it can't read", () => {
    expect(() => parseWhere(books, "Colour = red")).toThrow("Unknown field “Colour”");
    expect(() => parseWhere(books, "Status = Read or ()")).toThrow(FilterError);
    expect(() => parseWhere(books, "(Status = Read")).toThrow(/no matching/);
    expect(() => parseWhere(books, "Finished anniversary in soon")).toThrow(
      "Unknown period “soon”",
    );
  });

  it("joins widget filters so each keeps its meaning", () => {
    expect(joinWhere("A = 1 or B = 2", "C = 3")).toBe("(A = 1 or B = 2) and (C = 3)");
    expect(joinWhere(undefined, " C = 3 ")).toBe("C = 3");
    expect(n(joinWhere("Status = Reading or Status = Want to read", "Format = Ebook"))).toBe(1);
  });
});

describe("Unit: column filters", () => {
  it("sets, replaces and removes the condition of a column", () => {
    let f = setColumnCondition(null, "Status", { key: "Status", op: "any of", values: ["Read"] });
    f = setColumnCondition(f, "Pages", { key: "Pages", op: ">", value: "300" });
    expect(ids(f)).toEqual([2, 4, 5, 8]);
    f = setColumnCondition(f, "Status", { key: "Status", op: "any of", values: ["Reading"] });
    expect(columnCondition(f, "Status")?.values).toEqual(["Reading"]);
    expect(ids(f)).toEqual([11]);
    f = { ...f!, join: "or" };
    expect(ids(f)).toHaveLength(8);
    f = setColumnCondition(f, "Pages", null);
    f = setColumnCondition(f, "Status", null);
    expect(f).toBeNull();
  });

  it("cleans incomplete conditions and unknown columns", () => {
    const f: RecordFilter = {
      join: "and",
      items: [
        { key: "Status", op: "any of", values: [] },
        { key: "Gone", op: "=", value: "x" },
        { key: "Pages", op: ">", value: "" },
        { join: "or", items: [{ key: "Tags", op: "empty" }] },
      ],
    };
    expect(cleanFilter(f, books.header)).toEqual({
      join: "and",
      items: [{ join: "or", items: [{ key: "Tags", op: "empty" }] }],
    });
    expect(
      cleanFilter({ join: "and", items: [{ key: "Status", op: "in", value: "" }] }),
    ).toBeNull();
  });

  it("keeps a pinned filter in step with renamed and removed columns", () => {
    const db = Database.parse("id,Title,Status\n1,A,Read\n");
    db.schema.filter = {
      join: "and",
      items: [
        { key: "Status", op: "=", value: "Read" },
        { key: "Title", op: "contains", value: "A" },
      ],
    };
    db.renameColumn("Status", "State");
    expect(db.schema.filter.items[0]).toMatchObject({ key: "State" });
    db.removeColumn("Title");
    expect(db.schema.filter.items).toHaveLength(1);
    db.removeColumn("State");
    expect(db.schema.filter).toBeUndefined();
    // The schema line carries the filter.
    db.schema.filter = { join: "or", items: [{ key: "id", op: "=", value: "1" }] };
    expect(Database.parse(db.serialize()).schema.filter).toEqual(db.schema.filter);
  });
});

describe("Unit: filter labels", () => {
  const fmt = { locale: "en-US", currency: "EUR", dateDisplay: "D MMM YYYY" };
  const field = (key: string) => books.field(key)!;

  it("offers operators by field type", () => {
    expect(filterKind(field("Status"))).toBe("choice");
    expect(filterKind(field("Pages"))).toBe("number");
    expect(filterKind(field("Finished"))).toBe("date");
    expect(filterKind(field("Title"))).toBe("text");
    expect(operatorsFor(field("Tags")).map((o) => o.op)).toEqual([
      "any of",
      "all of",
      "none of",
      "empty",
      "not empty",
    ]);
    expect(operatorsFor(field("Status")).map((o) => o.op)).not.toContain("all of");
    expect(operatorsFor(field("Finished")).map((o) => o.op)).toContain("anniversary in");
  });

  it("describes conditions for chips", () => {
    const d = (c: Parameters<typeof describeCondition>[0]) =>
      describeCondition(c, field(c.key), fmt, (id) => (id === "3" ? "Mara Wilde" : undefined));
    expect(d({ key: "Status", op: "any of", values: ["Read", "Reading"] })).toBe(
      "Status: Read, Reading",
    );
    expect(d({ key: "Tags", op: "none of", values: ["cosy", ""] })).toBe("Tags: not cosy, (empty)");
    expect(d({ key: "Pages", op: ">", value: "300" })).toBe("Pages > 300");
    expect(d({ key: "Finished", op: "in", value: "this year" })).toBe("Finished: this year");
    expect(d({ key: "Finished", op: ">=", value: "2026-03-01" })).toBe(
      "Finished is on or after 1 Mar 2026",
    );
    expect(d({ key: "Title", op: "contains", value: "moss" })).toBe("Title contains “moss”");
    const author = { ...field("Author"), type: "relation" as const };
    expect(
      describeCondition({ key: "Author", op: "any of", values: ["3"] }, author, fmt, (id) =>
        id === "3" ? "Mara Wilde" : undefined,
      ),
    ).toBe("Author: Mara Wilde");
    expect(d({ key: "Notes", op: "empty" })).toBe("Notes is empty");
  });

  it("describes a whole filter with groups", () => {
    const f = parseWhere(books, "Genre = Novel and (Status = Read or Pages > 400)");
    expect(describeFilter(f, (k) => books.field(k), fmt)).toBe(
      "Genre is Novel and (Status is Read or Pages > 400)",
    );
  });
});
