/**
 * Segments: saved views of a database read as named groups — counts (with
 * lookups), the filter in words, the selection of a [!segments] widget and
 * the older `view:` name. In-memory data in the spirit of the sample vault
 * (made up).
 */

import { Database } from "../src/data/database";
import { lookupResolver } from "../src/data/lookup";
import {
  countText,
  findSegment,
  nameList,
  segmentSelection,
  segmentSetting,
  segmentSnippet,
  segmentsOf,
  selectSegments,
  summarizeSegments,
} from "../src/data/segments";
import { cleanViews } from "../src/data/tableViews";
import { DEFAULT_CONTEXT } from "../src/schema/format";
import { encodeSchemaLine } from "../src/schema/header";
import { DatabaseSchema, FieldSchema } from "../src/schema/types";

const VIS = { table: true, form: true, card: true };
const f = (key: string, type: FieldSchema["type"], extra: Partial<FieldSchema> = {}) =>
  ({ key, type, visible: VIS, ...extra }) as FieldSchema;

function withSchema(schema: Partial<DatabaseSchema>, lines: string[]): Database {
  const full: DatabaseSchema = {
    version: 1,
    idField: "id",
    layout: { sections: [] },
    fields: [],
    ...schema,
  };
  return Database.parse([encodeSchemaLine(full), ...lines, ""].join("\n"));
}

const brands = withSchema(
  {
    titleField: "Name",
    fields: [f("id", "id", { readonly: true }), f("Name", "text"), f("Category", "select")],
  },
  ["id,Name,Category", "1,Bloom Oat Drinks,Drinks", "2,Nonna Rosa Pasta,Food", "3,Fizz Lab,Drinks"],
);

const collaborations = withSchema(
  {
    titleField: "Title",
    fields: [
      f("id", "id", { readonly: true }),
      f("Title", "text"),
      f("Status", "select"),
      f("Fee", "currency"),
      f("Brand", "relation", { relation: { target: "Brands.csv" } }),
      f("Brand category", "lookup", { lookup: { relation: "Brand", field: "Category" } }),
    ],
    views: [
      {
        id: "vopen",
        name: "Open deals",
        columns: ["Title", "Status"],
        filter: {
          join: "and",
          items: [{ key: "Status", op: "any of", values: ["Requested", "Confirmed"] }],
        },
        pinned: true,
        icon: "handshake",
        color: "green",
        description: "Deals still to deliver",
      },
      {
        id: "vdrinks",
        name: "Drinks brands",
        columns: ["Title"],
        filter: { join: "and", items: [{ key: "Brand category", op: "=", value: "Drinks" }] },
      },
      { id: "vall", name: "Everything", columns: ["Title"] },
    ],
  },
  [
    "id,Title,Status,Fee,Brand",
    "1,Oat latte pancakes,Posted,650,1",
    "2,Summer pesto,Confirmed,550,2",
    "3,Sparkling lemonade,Requested,300,3",
    "4,Sunday sourdough,Requested,400,2",
    "5,Iced matcha,Posted,350,1",
  ],
);

const lookups = lookupResolver(collaborations, () => brands);

describe("Unit: segments of a database", () => {
  test("a file without segments has none", () => {
    expect(segmentsOf(brands)).toEqual([]);
    expect(summarizeSegments(brands, "Brands.csv", "Brands", { fmt: DEFAULT_CONTEXT })).toEqual([]);
  });

  test("counts, also through lookups, and says the filter in words", () => {
    const list = summarizeSegments(
      collaborations,
      "Mia's Kitchen/Collaborations.csv",
      "Collaborations",
      {
        fmt: DEFAULT_CONTEXT,
        filter: { lookups },
      },
    );
    expect(list.map((s) => [s.name, s.count, s.total])).toEqual([
      ["Open deals", 3, 5],
      ["Drinks brands", 3, 5],
      ["Everything", 5, 5],
    ]);
    expect(list[0]).toMatchObject({
      path: "Mia's Kitchen/Collaborations.csv",
      database: "Collaborations",
      id: "vopen",
      icon: "handshake",
      color: "green",
      description: "Deals still to deliver",
      pinned: true,
    });
    expect(list[0].filterText).toBe("Status: Requested, Confirmed");
    expect(list[2].filterText).toBe("");
  });

  test("a broken filter counts what it can and never throws", () => {
    const broken = withSchema(
      {
        fields: [f("id", "id"), f("Status", "select")],
        views: [
          {
            id: "v",
            name: "Broken",
            columns: [],
            // A field that is gone, and an operator nobody knows.
            filter: {
              join: "and",
              items: [
                { key: "Gone", op: "=", value: "x" },
                { key: "Status", op: "nonsense" as never, value: "y" },
              ],
            },
          },
        ],
      },
      ["id,Status", "1,Open", "2,Done"],
    );
    const [s] = summarizeSegments(broken, "B.csv", "B", { fmt: DEFAULT_CONTEXT });
    expect(s.name).toBe("Broken");
    expect(s.total).toBe(2);
    expect(s.count).toBeLessThanOrEqual(2);
  });

  test("looks and pin survive cleaning; junk is dropped", () => {
    const schema: DatabaseSchema = {
      ...collaborations.schema,
      views: [
        {
          id: "a",
          name: "A",
          columns: [],
          icon: " star ",
          color: "red",
          description: " ",
          pinned: true,
        },
        { id: "b", name: "B", columns: [], pinned: "yes" as never, icon: 3 as never },
      ],
    };
    const out = cleanViews(schema).views ?? [];
    expect(out[0]).toMatchObject({ icon: "star", color: "red", pinned: true });
    expect(out[0].description).toBeUndefined();
    expect(out[1].pinned).toBeUndefined();
    expect(out[1].icon).toBeUndefined();
  });
});

describe("Unit: the segments a [!segments] widget shows", () => {
  const list = [
    { id: "1", name: "Requests", pinned: false, count: 4 },
    { id: "2", name: "Archive", pinned: false, count: 40 },
    { id: "3", name: "Open deals", pinned: true, count: 7 },
    { id: "4", name: "Payments", pinned: false, count: 9 },
  ];
  const names = (sel: Parameters<typeof selectSegments>[1]) =>
    selectSegments(list, sel).map((s) => s.name);

  test("pinned first, then by name", () => {
    expect(names({})).toEqual(["Open deals", "Archive", "Payments", "Requests"]);
  });

  test("sort by count, biggest first", () => {
    expect(names({ sort: "count" })).toEqual(["Open deals", "Archive", "Payments", "Requests"]);
    expect(names({ sort: "count", exclude: ["archive"] })).toEqual([
      "Open deals",
      "Payments",
      "Requests",
    ]);
  });

  test("only keeps its order (pinned still first); names or ids", () => {
    expect(names({ only: ["payments", "1", "Open deals"] })).toEqual([
      "Open deals",
      "Payments",
      "Requests",
    ]);
  });

  test("limit", () => {
    expect(names({ limit: 2 })).toEqual(["Open deals", "Archive"]);
    expect(names({ limit: 0 })).toEqual([]);
  });

  test("reads the widget's settings", () => {
    expect(
      segmentSelection({
        only: "Open deals, Payments",
        exclude: "Archive",
        limit: "3",
        sort: "Count",
      }),
    ).toEqual({ only: ["Open deals", "Payments"], exclude: ["Archive"], limit: 3, sort: "count" });
    expect(segmentSelection({ limit: "many", sort: "size" })).toEqual({ only: [], exclude: [] });
    expect(nameList(" a, ,b ")).toEqual(["a", "b"]);
  });
});

describe("Unit: naming a segment in a widget", () => {
  test("segment:, or the older view:", () => {
    expect(segmentSetting({ segment: " Open deals " })).toBe("Open deals");
    expect(segmentSetting({ view: "Payments" })).toBe("Payments");
    expect(segmentSetting({ segment: "Open deals", view: "Payments" })).toBe("Open deals");
    expect(segmentSetting({ segment: "  " })).toBeUndefined();
    expect(segmentSetting({})).toBeUndefined();
  });

  test("finds it by name or id", () => {
    expect(findSegment(collaborations, "open DEALS")?.id).toBe("vopen");
    expect(findSegment(collaborations, "vdrinks")?.name).toBe("Drinks brands");
    expect(findSegment(collaborations, "Nope")).toBeNull();
  });

  test("count text and the widget snippet", () => {
    expect(countText(12, 80, "en-US")).toBe("12 of 80 records");
    expect(countText(1, 1, "en-US")).toBe("1 of 1 record");
    expect(segmentSnippet("Open deals", "Mia's Kitchen/Collaborations.csv")).toBe(
      "> [!segment] Open deals\n> - source: [[Mia's Kitchen/Collaborations.csv]]\n> - segment: Open deals\n",
    );
  });
});
