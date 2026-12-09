/**
 * Lookup fields in filters and dashboards: conditions, `where`, groups,
 * value operations, list columns and sorting read the linked records'
 * values, typed like the linked field. In-memory Books and Authors in the
 * spirit of the sample vault's Home Library (made up).
 */

import { Database } from "../src/data/database";
import {
  cleanFilter,
  filterKeys,
  filterRecords,
  FilterOptions,
  findField,
  matchesValues,
  parseWhere,
} from "../src/data/filter";
import { lookupFilterField, lookupResolver } from "../src/data/lookup";
import { aggregate, filterRows, groupBy, topRecords } from "../src/dashboard/aggregate";
import { filteredRowSet } from "../src/dashboard/crossFilter";
import { filterChoices } from "../src/dashboard/filterWidget";
import { DEFAULT_CONTEXT } from "../src/schema/format";
import { encodeSchemaLine } from "../src/schema/header";
import { DatabaseSchema, FieldSchema } from "../src/schema/types";

const VIS = { table: true, form: true, card: true };
const today = { year: 2026, month: 12, day: 9, hour: 0, minute: 0, second: 0 };

function withSchema(fields: FieldSchema[], lines: string[], title = "Name"): Database {
  const schema: DatabaseSchema = {
    version: 1,
    idField: "id",
    titleField: title,
    fields,
    layout: { sections: [] },
  };
  return Database.parse([encodeSchemaLine(schema), ...lines, ""].join("\n"));
}

const authors = withSchema(
  [
    { key: "id", type: "id", readonly: true, visible: VIS },
    { key: "Name", type: "text", visible: VIS },
    {
      key: "Country",
      type: "select",
      options: [
        { value: "Italy", color: "green" },
        { value: "Japan", color: "red" },
        { value: "United Kingdom", color: "blue" },
      ],
      visible: VIS,
    },
    { key: "Born", type: "number", visible: VIS },
    { key: "Birthday", type: "date", visible: VIS },
    { key: "Signed", type: "boolean", trueValue: "yes", falseValue: "no", visible: VIS },
  ],
  [
    "id,Name,Country,Born,Birthday,Signed",
    "1,Elena Marsh,United Kingdom,1974,1974-03-12,yes",
    "2,Kenji Arata,Japan,1981,--12-11,no",
    "3,Lucia Verdi,Italy,1990,--12-24,yes",
    "4,Sofia Lindgren,,1966,,no",
  ],
);

const lookup = (key: string, relation: string, field: string): FieldSchema => ({
  key,
  type: "lookup",
  lookup: { relation, field },
  visible: VIS,
});

const books = withSchema(
  [
    { key: "id", type: "id", readonly: true, visible: VIS },
    { key: "Title", type: "text", visible: VIS },
    { key: "Author", type: "relation", relation: { target: "Authors.csv" }, visible: VIS },
    {
      key: "Co-authors",
      type: "relation",
      relation: { target: "Authors.csv", multiple: true },
      visible: VIS,
    },
    { key: "Pages", type: "number", visible: VIS },
    lookup("Author country", "Author", "Country"),
    lookup("Author born", "Author", "Born"),
    lookup("Author birthday", "Author", "Birthday"),
    lookup("Author signed", "Author", "Signed"),
    { ...lookup("co_countries", "Co-authors", "Country"), label: "Co-author countries" },
  ],
  [
    "id,Title,Author,Co-authors,Pages",
    '1,Moss & Moonlight,1,"2, 3",288',
    "2,The Teacup Expedition,1,,320",
    '3,Rice and Rain,2,"1",210',
    "4,Lemon Grove Letters,3,,190",
    "5,Notes Without Author,,,90",
    "6,Missing Link,9,,150",
  ],
  "Title",
);

const opts: FilterOptions = {
  today,
  lookups: lookupResolver(books, (rel) =>
    rel.relation?.target === "Authors.csv" ? authors : null,
  ),
};
const titles = (where: string) => filterRows(books, where, opts).map((r) => books.get(r, "Title"));
const ids = (where: string) => filterRows(books, where, opts).map((r) => Number(books.idOf(r)));

describe("Unit: lookup resolver", () => {
  it("gives the linked records' values and the linked field", () => {
    const res = opts.lookups?.(books.field("Author country") as FieldSchema, 0);
    expect(res?.values).toEqual(["United Kingdom"]);
    expect(res?.field.key).toBe("Country");
    expect(opts.lookups?.(books.field("co_countries") as FieldSchema, 0)?.values).toEqual([
      "Japan",
      "Italy",
    ]);
    // No link, a link to a missing record: no values.
    expect(opts.lookups?.(books.field("Author country") as FieldSchema, 4)?.values).toEqual([]);
    expect(opts.lookups?.(books.field("Author country") as FieldSchema, 5)?.values).toEqual([]);
  });

  it("returns null when the lookup cannot be resolved", () => {
    const none = lookupResolver(books, () => null);
    expect(none(books.field("Author country") as FieldSchema, 0)).toBeNull();
    const bad = lookupResolver(books, () => authors);
    expect(bad(lookup("X", "Author", "Shoe size"), 0)).toBeNull();
    expect(bad(lookup("X", "Title", "Country"), 0)).toBeNull();
  });

  it("indexes each linked database once", () => {
    let calls = 0;
    const counted = lookupResolver(books, () => {
      calls++;
      return authors;
    });
    const f = books.field("Author country") as FieldSchema;
    for (let r = 0; r < books.size; r++) counted(f, r);
    expect(calls).toBe(1);
  });
});

describe("Unit: filters on lookup fields", () => {
  it("names lookups by key and label in `where`", () => {
    expect(findField(books, "author country")).toBe("Author country");
    expect(findField(books, "Co-author countries")).toBe("co_countries");
    expect(findField(books, "co_countries")).toBe("co_countries");
    expect(filterKeys(books)).toContain("Author country");
  });

  it("compares choices, also through `any of` and `none of`", () => {
    expect(titles("Author country = Italy")).toEqual(["Lemon Grove Letters"]);
    expect(ids("Author country != United Kingdom")).toEqual([3, 4, 5, 6]);
    expect(ids("Author country is any of Japan, Italy")).toEqual([3, 4]);
    expect(ids("Author country is none of United Kingdom")).toEqual([3, 4, 5, 6]);
    expect(ids("Author country contains king")).toEqual([1, 2]);
  });

  it("compares numbers as numbers and dates as dates", () => {
    expect(ids("Author born >= 1981")).toEqual([3, 4]);
    expect(ids("Author born < 1980")).toEqual([1, 2]);
    expect(ids("Author birthday anniversary in this month")).toEqual([3, 4]);
    // Days without a year are not before or after a dated day.
    expect(ids("Author birthday < 1980-01-01")).toEqual([1, 2]);
    expect(ids("Author birthday >= 1980-01-01")).toEqual([]);
    expect(ids("Author birthday = --12-24")).toEqual([4]);
    expect(ids("Author birthday > --12-15")).toEqual([4]);
  });

  it("reads yes/no values like the linked field", () => {
    expect(ids("Author signed = yes")).toEqual([1, 2, 4]);
    // Without a linked record a yes/no lookup reads as “no”, like an empty yes/no field.
    expect(ids("Author signed = no")).toEqual([3, 5, 6]);
  });

  it("treats records without linked values as empty", () => {
    expect(ids("Author country is empty")).toEqual([5, 6]);
    expect(ids("Author country is not empty")).toEqual([1, 2, 3, 4]);
    expect(ids("Co-author countries is empty")).toEqual([2, 4, 5, 6]);
  });

  it("matches several values like a multiple choice", () => {
    expect(ids("Co-author countries = Italy")).toEqual([1]);
    expect(ids("Co-author countries = United Kingdom")).toEqual([3]);
    expect(ids("Co-author countries != Italy")).toEqual([2, 3, 4, 5, 6]);
    expect(ids("Co-author countries contains all of Japan, Italy")).toEqual([1]);
    expect(ids("Co-author countries contains all of Japan, United Kingdom")).toEqual([]);
    expect(ids("Co-author countries is any of United Kingdom, Italy")).toEqual([1, 3]);
    expect(ids("Co-author countries is none of Japan")).toEqual([2, 3, 4, 5, 6]);
  });

  it("combines with other conditions", () => {
    expect(ids("Author country = United Kingdom and Pages > 300")).toEqual([2]);
    expect(ids("(Author country = Japan or Author country = Italy) and Pages < 200")).toEqual([4]);
  });

  it("ignores lookup conditions without a resolver", () => {
    const filter = parseWhere(books, "Author country = Italy");
    expect(filterRecords(books, filter).length).toBe(books.size);
  });

  it("keeps lookup conditions when a filter is cleaned", () => {
    const filter = parseWhere(books, "Author country = Italy");
    expect(cleanFilter(filter, filterKeys(books))?.items).toHaveLength(1);
  });

  it("matches lists of values directly", () => {
    const country = authors.field("Country") as FieldSchema;
    expect(matchesValues(["Japan", "Italy"], country, { key: "x", op: "=", value: "italy" })).toBe(
      true,
    );
    expect(matchesValues([], country, { key: "x", op: "!=", value: "Italy" })).toBe(true);
    expect(matchesValues([], country, { key: "x", op: "=", value: "" })).toBe(true);
    expect(matchesValues(["Japan"], country, { key: "x", op: "!=", value: "" })).toBe(true);
  });
});

describe("Unit: dashboards on lookup fields", () => {
  it("groups by a lookup, with the linked field's labels and colors", () => {
    const res = groupBy(books, { group: "Author country", ...opts }, DEFAULT_CONTEXT);
    expect(res.field.key).toBe("Author country");
    expect(res.groups.map((g) => [g.label, g.value, g.color])).toEqual([
      ["United Kingdom", 2, "blue"],
      ["None", 2, undefined],
      ["Italy", 1, "green"],
      ["Japan", 1, "red"],
    ]);
  });

  it("groups a lookup through several links once per value", () => {
    const res = groupBy(books, { group: "Co-author countries", ...opts }, DEFAULT_CONTEXT);
    expect(res.groups.map((g) => [g.label, g.value])).toEqual([
      ["None", 4],
      ["Italy", 1],
      ["Japan", 1],
      ["United Kingdom", 1],
    ]);
  });

  it("sums, averages and counts unique lookup values", () => {
    expect(aggregate(books, "unique(Author country)", undefined, opts).value).toBe(3);
    expect(aggregate(books, "unique(Co-author countries)", undefined, opts).value).toBe(3);
    expect(aggregate(books, "max(Author born)", undefined, opts).value).toBe(1990);
    expect(
      aggregate(books, "avg(Author born)", "Author country = United Kingdom", opts).value,
    ).toBe(1974);
    expect(aggregate(books, "sum(Pages)", "Author country = United Kingdom", opts).value).toBe(608);
    expect(aggregate(books, "count", "Author country = Japan", opts).value).toBe(1);
  });

  it("keeps the linked field for formatting min/max of dates", () => {
    const res = aggregate(books, "min(Author birthday)", undefined, opts);
    expect(res.field?.key).toBe("Birthday");
    // Dates without a year sort before dated ones.
    expect(res.raw).toBe("--12-11");
  });

  it("sorts lists by a lookup and shows it as a column", () => {
    const res = topRecords(books, {
      ...opts,
      sort: "Author born desc",
      show: "Author country",
      limit: 10,
    });
    expect(res.columns).toEqual(["Author country"]);
    expect(res.rows.map((r) => Number(books.idOf(r)))).toEqual([4, 3, 1, 2, 5, 6]);
  });
});

describe("Unit: lookup filter field", () => {
  it("takes the linked field's type under the lookup's key and label", () => {
    const relation = books.field("Author") as FieldSchema;
    const f = lookupFilterField(
      books.field("Author country") as FieldSchema,
      relation,
      authors.field("Country"),
    );
    expect(f.key).toBe("Author country");
    expect(f.label).toBe("Author country");
    expect(f.type).toBe("select");
    expect(f.options?.length).toBe(3);
  });

  it("makes a choice through several links a multiple choice", () => {
    const f = lookupFilterField(
      books.field("co_countries") as FieldSchema,
      books.field("Co-authors"),
      authors.field("Country"),
    );
    expect(f.type).toBe("multiselect");
    expect(f.label).toBe("Co-author countries");
  });

  it("falls back to text without a linked field", () => {
    expect(
      lookupFilterField(books.field("Author country") as FieldSchema, undefined, undefined).type,
    ).toBe("text");
  });
});

describe("Unit: lookup fields in clickable dashboard filters", () => {
  const lookups = lookupResolver(books, () => authors);
  const country = books.field("Author country") as FieldSchema;
  const filter = (values: string[]) => [
    {
      path: "Books.csv",
      database: "Books",
      key: "Author country",
      field: "Author country",
      values: values.map((value) => ({ value, label: value })),
    },
  ];

  test("a click on a lookup value narrows the records", () => {
    const rows = filteredRowSet(books, filter(["Japan"]), lookups);
    expect([...(rows ?? [])].map((r) => books.get(r, "Title"))).toEqual(
      books.rows
        .map((_, r) => r)
        .filter((r) => lookups(country, r)?.values.includes("Japan"))
        .map((r) => books.get(r, "Title")),
    );
    expect(rows?.size).toBeGreaterThan(0);
  });

  test("without a resolver a lookup filter is ignored", () => {
    expect(filteredRowSet(books, filter(["Japan"]))).toBeUndefined();
  });

  test("filter buttons offer the linked values", () => {
    const typed = lookupFilterField(country, books.field("Author"), authors.field("Country"));
    const choices = filterChoices(books, typed, {
      cells: (row) => lookups(country, row)?.values ?? [],
    });
    expect(choices.map((c) => c.value)).toEqual(
      expect.arrayContaining(["Italy", "Japan", "United Kingdom"]),
    );
  });
});
