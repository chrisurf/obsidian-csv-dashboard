import { readFileSync } from "fs";
import { join } from "path";
import { Database } from "../src/data/database";
import { aggregate, filterRows, groupBy, topRecords } from "../src/dashboard/aggregate";
import {
  chipText,
  CrossFilter,
  filterEnabled,
  filteredRowSet,
  filtersFor,
  isActive,
  matchesFilters,
  removeFilterValue,
  toggleFilter,
  valueId,
} from "../src/dashboard/crossFilter";
import { FieldSchema } from "../src/schema/types";

const ctx = { locale: "en-US", currency: "EUR", dateDisplay: "YYYY-MM-DD" };
const DIR = join(__dirname, "../test/vaults/sample/Mia's Kitchen");
const collabs = Database.parse(readFileSync(join(DIR, "Collaborations.csv"), "utf8"), {
  currency: "EUR",
});

const PATH = "Mia's Kitchen/Collaborations.csv";
const target = (key: string) => ({
  path: PATH,
  database: "Collaborations",
  key,
  field: key,
});
const field = (db: Database, key: string): FieldSchema => db.field(key)!;

describe("Unit: clickable filters — state", () => {
  const status = field(collabs, "Status");

  it("adds a value, and removes it when clicked again", () => {
    let s: CrossFilter = [];
    s = toggleFilter(s, target("Status"), { value: "Confirmed", label: "Confirmed" }, status);
    expect(s).toHaveLength(1);
    expect(isActive(s, target("Status"), "confirmed", status)).toBe(true);
    s = toggleFilter(s, target("Status"), { value: "CONFIRMED", label: "Confirmed" }, status);
    expect(s).toEqual([]);
  });

  it("keeps several values of one field in one filter", () => {
    let s: CrossFilter = [];
    s = toggleFilter(s, target("Status"), { value: "Confirmed", label: "Confirmed" }, status);
    s = toggleFilter(s, target("Status"), { value: "Posted", label: "Posted" }, status);
    expect(s).toHaveLength(1);
    expect(s[0].values.map((v) => v.value)).toEqual(["Confirmed", "Posted"]);
    s = removeFilterValue(s, target("Status"), "Confirmed");
    expect(s[0].values.map((v) => v.value)).toEqual(["Posted"]);
    expect(removeFilterValue(s, target("Status"), "Posted")).toEqual([]);
  });

  it("does not change the state it was given", () => {
    const s: CrossFilter = [];
    toggleFilter(s, target("Status"), { value: "Confirmed", label: "Confirmed" }, status);
    expect(s).toEqual([]);
  });

  it("picks the filters of one database, without a chart's own field", () => {
    let s: CrossFilter = [];
    s = toggleFilter(s, target("Status"), { value: "Confirmed", label: "Confirmed" }, status);
    s = toggleFilter(
      s,
      { ...target("Status"), path: "Messages.csv", database: "Messages" },
      { value: "New", label: "New" },
      status,
    );
    expect(filtersFor(s, PATH)).toHaveLength(1);
    expect(filtersFor(s, PATH, "Status")).toHaveLength(0);
    expect(filtersFor(s, "Other.csv")).toHaveLength(0);
  });

  it("writes chip texts, with the database when asked", () => {
    const f = { ...target("Status"), values: [{ value: "Confirmed", label: "Confirmed" }] };
    expect(chipText(f, f.values[0], false)).toBe("Status: Confirmed");
    expect(chipText(f, f.values[0], true)).toBe("Collaborations · Status: Confirmed");
  });

  it("reads the filter setting of a widget", () => {
    expect(filterEnabled(undefined)).toBe(true);
    expect(filterEnabled("on")).toBe(true);
    expect(filterEnabled("off")).toBe(false);
    expect(filterEnabled(" No ")).toBe(false);
  });
});

describe("Unit: clickable filters — records", () => {
  const status = field(collabs, "Status");
  const confirmed = collabs.column("Status").filter((s) => s === "Confirmed").length;
  const posted = collabs.column("Status").filter((s) => s === "Posted").length;

  it("narrows the records, or leaves them alone without a filter", () => {
    expect(filteredRowSet(collabs, [])).toBeUndefined();
    const s = toggleFilter(
      [],
      target("Status"),
      { value: "Confirmed", label: "Confirmed" },
      status,
    );
    const rows = filteredRowSet(collabs, s)!;
    expect(confirmed).toBeGreaterThan(0);
    expect(rows.size).toBe(confirmed);
  });

  it("combines values of one field with or, fields with and", () => {
    let s: CrossFilter = [];
    s = toggleFilter(s, target("Status"), { value: "Confirmed", label: "Confirmed" }, status);
    s = toggleFilter(s, target("Status"), { value: "Posted", label: "Posted" }, status);
    expect(filteredRowSet(collabs, s)!.size).toBe(confirmed + posted);
    const paid = field(collabs, "Paid");
    s = toggleFilter(s, target("Paid"), { value: "yes", label: "Yes" }, paid);
    const rows = filteredRowSet(collabs, s)!;
    expect(rows.size).toBe(filterRows(collabs, "Status = Posted and Paid = yes").length);
  });

  it("ignores filters on fields the database does not have", () => {
    const s = toggleFilter([], target("Mood"), { value: "Happy", label: "Happy" }, status);
    expect(filteredRowSet(collabs, s)).toBeUndefined();
    expect(matchesFilters(collabs, 0, s)).toBe(true);
  });

  it("matches multiple choices, yes/no values and empty values", () => {
    const db = Database.parse("id,Name,Tags,Done\n1,A,red; blue,yes\n2,B,blue,no\n3,C,,\n");
    db.field("Tags")!.type = "multiselect";
    db.field("Done")!.type = "boolean";
    const t = (key: string) => ({ path: "x.csv", database: "x", key, field: key });
    const tags = toggleFilter([], t("Tags"), { value: "Blue", label: "blue" }, db.field("Tags")!);
    expect([...filteredRowSet(db, tags)!]).toEqual([0, 1]);
    const none = toggleFilter([], t("Tags"), { value: "", label: "None" }, db.field("Tags")!);
    expect([...filteredRowSet(db, none)!]).toEqual([2]);
    const done = toggleFilter([], t("Done"), { value: "Yes", label: "Yes" }, db.field("Done")!);
    expect([...filteredRowSet(db, done)!]).toEqual([0]);
    expect(valueId("true", db.field("Done")!)).toBe(valueId("yes", db.field("Done")!));
  });

  it("feeds aggregation on top of the widget's own where", () => {
    const s = toggleFilter(
      [],
      target("Status"),
      { value: "Confirmed", label: "Confirmed" },
      status,
    );
    const only = filteredRowSet(collabs, s)!;
    const all = aggregate(collabs, "count");
    expect(all.filtered).toBe(false);
    const res = aggregate(collabs, "count", undefined, { only });
    expect(res.value).toBe(confirmed);
    expect(res.filtered).toBe(true);
    expect(res.total).toBe(collabs.size);

    const unpaid = aggregate(collabs, "count", "Paid = no", { only }).value;
    expect(unpaid).toBe(filterRows(collabs, "Status = Confirmed and Paid = no").length);

    const list = topRecords(collabs, { only, limit: 100 });
    expect(list.matched).toBe(confirmed);
    expect(list.rows.every((r) => collabs.get(r, "Status") === "Confirmed")).toBe(true);

    const chart = groupBy(collabs, { group: "Paid", only }, ctx);
    expect(chart.total).toBe(confirmed);
  });
});
