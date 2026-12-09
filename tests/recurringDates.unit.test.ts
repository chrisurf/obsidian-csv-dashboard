/**
 * Dates without a year (`--12-24`, for birthdays) and the placeholders of
 * filter values (`{this month}` …). "Today" is pinned. Made-up data.
 */

import { Database } from "../src/data/database";
import { expandPlaceholders, filterRecords, isoWeek, matchesCondition } from "../src/data/filter";
import { filterRows } from "../src/dashboard/aggregate";
import {
  dateSortKey,
  formatYearless,
  looksYearless,
  parseYearless,
  withoutYear,
} from "../src/schema/dates";
import { detectSchema } from "../src/schema/detect";
import {
  DEFAULT_CONTEXT,
  displayValue,
  fieldDate,
  sortValue,
  storeDate,
} from "../src/schema/format";
import { FieldSchema, FilterCondition } from "../src/schema/types";
import { validateValue } from "../src/schema/validate";

const VIS = { table: true, form: true, card: true };
const date: FieldSchema = { key: "Birthday", type: "date", visible: VIS };
const german: FieldSchema = { ...date, dateFormat: "DD.MM.YYYY" };
// A Wednesday.
const today = { year: 2026, month: 12, day: 9, hour: 0, minute: 0, second: 0 };

describe("Unit: dates without a year", () => {
  it("reads --MM-DD, 29 February included", () => {
    expect(parseYearless("--12-24")).toMatchObject({ month: 12, day: 24, noYear: true });
    expect(parseYearless("--02-29")).toMatchObject({ month: 2, day: 29 });
    expect(parseYearless("--02-30")).toBeNull();
    expect(parseYearless("--13-01")).toBeNull();
    expect(parseYearless("--1-5")).toBeNull();
    expect(parseYearless("2026-12-24")).toBeNull();
    expect(looksYearless(" --02-30 ")).toBe(true);
    expect(formatYearless({ month: 3, day: 7 })).toBe("--03-07");
  });

  it("is a valid value of date fields, whatever their storage format", () => {
    expect(fieldDate("--12-24", german)).toMatchObject({ month: 12, day: 24, noYear: true });
    expect(validateValue("--12-24", date)).toBeNull();
    expect(validateValue("--12-24", german)).toBeNull();
    expect(validateValue("--02-29", date)).toBeNull();
    expect(validateValue("--02-30", date)).toMatch(/day and month/);
    // Date and time fields keep their year.
    expect(validateValue("--12-24", { ...date, type: "datetime" })).toMatch(/valid date/);
  });

  it("keeps full dates working as before", () => {
    expect(fieldDate("2026-12-24", date)).toMatchObject({ year: 2026, month: 12, day: 24 });
    expect(fieldDate("2026-12-24", date)?.noYear).toBeUndefined();
    expect(validateValue("2026-02-30", date)).toMatch(/valid date/);
    expect(displayValue("2026-12-24", date, DEFAULT_CONTEXT)).toBe("24 Dec 2026");
  });

  it("shows the display format without its year and weekday", () => {
    expect(displayValue("--12-24", date, DEFAULT_CONTEXT)).toBe("24 Dec");
    const ctx = { ...DEFAULT_CONTEXT, dateDisplay: "MMM D, YYYY" };
    expect(displayValue("--12-24", date, ctx)).toBe("Dec 24");
    expect(displayValue("--12-24", { ...date, displayFormat: "DD.MM.YYYY" }, ctx)).toBe("24.12");
    expect(withoutYear("dddd, D MMMM YYYY")).toBe("D MMMM");
    expect(withoutYear("YYYY-MM-DD")).toBe("MM-DD");
    expect(withoutYear("MM/DD/YYYY")).toBe("MM/DD");
    expect(withoutYear("YYYY")).toBe("D MMM");
  });

  it("stores day and month again as --MM-DD", () => {
    const p = fieldDate("--03-07", german);
    expect(p && storeDate(p, german)).toBe("--03-07");
  });

  it("sorts by month and day, before dated values", () => {
    const keys = ["--12-24", "2001-01-01", "--01-05", "--02-29"].map((v) => sortValue(v, date));
    const order = [...keys].sort((a, b) => Number(a) - Number(b));
    expect(order).toEqual([keys[2], keys[3], keys[0], keys[1]]);
    const a = parseYearless("--01-31");
    const b = parseYearless("--02-01");
    expect(a && b && dateSortKey(a) < dateSortKey(b)).toBe(true);
  });

  it("is detected in date columns, also next to full dates", () => {
    const db = Database.parse(
      ["Name,Birthday,Signed on", "Elena Marsh,--03-12,2026-01-03", "Kenji Arata,--12-11,"].join(
        "\n",
      ),
    );
    expect(db.field("Birthday")?.type).toBe("date");
    const mixed = detectSchema(
      ["Name", "Birthday"],
      [
        ["Elena Marsh", "12.03.1974"],
        ["Kenji Arata", "--12-11"],
      ],
    );
    expect(mixed.fields[1]).toMatchObject({ type: "date", dateFormat: "DD.MM.YYYY" });
    const bad = detectSchema(["Birthday"], [["--02-30"], ["--12-11"]]);
    expect(bad.fields[0].type).not.toBe("date");
  });

  it("matches anniversaries and periods by day and month", () => {
    const c = (op: FilterCondition["op"], value: string): FilterCondition => ({
      key: "Birthday",
      op,
      value,
    });
    const m = (raw: string, cond: FilterCondition) => matchesCondition(raw, date, cond, { today });
    expect(m("--12-09", c("anniversary in", "today"))).toBe(true);
    expect(m("--12-11", c("anniversary in", "this week"))).toBe(true);
    expect(m("--12-14", c("anniversary in", "this week"))).toBe(false);
    expect(m("--12-14", c("anniversary in", "next week"))).toBe(true);
    expect(m("--01-02", c("anniversary in", "next 30 days"))).toBe(true);
    // `in` means the day in that period, whatever the year.
    expect(m("--12-24", c("in", "this month"))).toBe(true);
    expect(m("--12-24", c("not in", "this month"))).toBe(false);
    expect(m("--11-24", c("not in", "this month"))).toBe(true);
    // Equal and ordered among days without a year.
    expect(m("--12-24", c("=", "--12-24"))).toBe(true);
    expect(m("--12-24", c(">", "--12-01"))).toBe(true);
    expect(m("--12-24", c("<", "2030-01-01"))).toBe(false);
  });

  it("counts 29 February on 28 February in other years", () => {
    const feb = { ...today, month: 2, day: 28, year: 2027 };
    expect(
      matchesCondition(
        "--02-29",
        date,
        { key: "x", op: "anniversary in", value: "today" },
        {
          today: feb,
        },
      ),
    ).toBe(true);
  });
});

describe("Unit: filter placeholders", () => {
  const num: FieldSchema = { key: "Birth month", type: "number", visible: VIS };
  const text: FieldSchema = { key: "Birth month", type: "select", visible: VIS };

  it("replaces placeholders with today's parts", () => {
    expect(expandPlaceholders("{this month}", num, today)).toEqual(["12"]);
    expect(expandPlaceholders("{next month}", num, today)).toEqual(["1"]);
    expect(expandPlaceholders("{last month}", num, today)).toEqual(["11"]);
    expect(expandPlaceholders("{this year}", num, today)).toEqual(["2026"]);
    expect(expandPlaceholders("{this day}", num, today)).toEqual(["9"]);
    expect(expandPlaceholders("{this week}", num, today)).toEqual(["50"]);
    expect(expandPlaceholders("{today}", date, today)).toEqual(["2026-12-09"]);
    expect(expandPlaceholders("{ This  Month }", num, today)).toEqual(["12"]);
    expect(expandPlaceholders("Week {this week}", text, today)).toEqual(["Week 50"]);
    expect(expandPlaceholders("{tomorrow}", num, today)).toEqual(["{tomorrow}"]);
  });

  it("lets a month stand for its names in text and choice fields", () => {
    expect(expandPlaceholders("{this month}", text, today)).toEqual(["12", "December", "Dec"]);
    expect(expandPlaceholders("{next month}", text, today, "de-DE")).toEqual(
      expect.arrayContaining(["1", "01", "January", "Jan", "Januar"]),
    );
  });

  it("numbers ISO weeks", () => {
    expect(isoWeek({ year: 2026, month: 1, day: 1 })).toBe(1);
    expect(isoWeek({ year: 2027, month: 1, day: 1 })).toBe(53);
    expect(isoWeek({ year: 2024, month: 12, day: 30 })).toBe(1);
  });

  const people = Database.parse(
    [
      "id,Name,Birth month,Birth day,Month name,Signed on",
      "1,Elena Marsh,12,24,December,2026-12-09",
      "2,Kenji Arata,12,3,Dec,2026-11-30",
      "3,Lucia Verdi,1,15,January,",
      "4,Sofia Lindgren,11,9,november,",
    ].join("\n"),
  );
  const ids = (where: string) =>
    filterRows(people, where, { today }).map((r) => Number(people.idOf(r)));

  it("works in `where` with numbers, names and dates", () => {
    expect(people.field("Birth month")?.type).toBe("number");
    expect(ids("Birth month = {this month}")).toEqual([1, 2]);
    expect(ids("Birth month = {this month} and Birth day >= {this day}")).toEqual([1]);
    expect(ids("Birth month = {next month}")).toEqual([3]);
    expect(ids("Birth month != {this month}")).toEqual([3, 4]);
    expect(ids("Month name = {this month}")).toEqual([1, 2]);
    expect(ids("Month name != {this month}")).toEqual([3, 4]);
    expect(ids("Month name = {last month}")).toEqual([4]);
    expect(ids("Month name is any of {this month}, {next month}")).toEqual([1, 2, 3]);
    expect(ids("Signed on = {today}")).toEqual([1]);
    expect(ids("Signed on < {today}")).toEqual([2]);
  });

  it("works in table filters (list values)", () => {
    const filter = {
      join: "and" as const,
      items: [{ key: "Month name", op: "none of" as const, values: ["{this month}"] }],
    };
    expect(filterRecords(people, filter, { today }).map((r) => r + 1)).toEqual([3, 4]);
  });
});
