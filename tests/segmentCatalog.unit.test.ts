import {
  CatalogEntry,
  filterEntries,
  groupEntries,
  searchSuggestions,
} from "../src/browser/catalog";
import {
  copyName,
  duplicateSegment,
  parseSegmentKey,
  removeSegmentFavorites,
  renameSegmentFavorites,
  segmentCountText,
  segmentKey,
  switcherItems,
} from "../src/browser/segmentCatalog";
import { DatabaseSchema } from "../src/schema/types";

const KITCHEN = "Mia's Kitchen/Collaborations.csv";
const BOOKS = "Home Library/Books.csv";

describe("Unit: segment favorites", () => {
  test("keys are the database path and the segment id", () => {
    expect(segmentKey(KITCHEN, "v1")).toBe("Mia's Kitchen/Collaborations.csv#v1");
    expect(parseSegmentKey("Mia's Kitchen/Collaborations.csv#v1")).toEqual({
      path: KITCHEN,
      id: "v1",
    });
    expect(parseSegmentKey("no-id")).toBeNull();
    expect(parseSegmentKey("trailing#")).toBeNull();
  });

  test("follow a renamed file or folder", () => {
    const list = [segmentKey(KITCHEN, "v1"), segmentKey(BOOKS, "v2"), "broken"];
    expect(renameSegmentFavorites(list, KITCHEN, "Mia's Kitchen/Deals.csv")).toEqual([
      "Mia's Kitchen/Deals.csv#v1",
      `${BOOKS}#v2`,
      "broken",
    ]);
    expect(renameSegmentFavorites(list, "Home Library", "Library")).toEqual([
      `${KITCHEN}#v1`,
      "Library/Books.csv#v2",
      "broken",
    ]);
  });

  test("are dropped with a deleted file or folder", () => {
    const list = [segmentKey(KITCHEN, "v1"), segmentKey(BOOKS, "v2")];
    expect(removeSegmentFavorites(list, BOOKS)).toEqual([`${KITCHEN}#v1`]);
    expect(removeSegmentFavorites(list, "Mia's Kitchen")).toEqual([`${BOOKS}#v2`]);
    expect(removeSegmentFavorites(list, "Mia's")).toEqual(list);
  });
});

describe("Unit: segment switcher", () => {
  const s = (path: string, database: string, id: string, name: string, pinned = false) => ({
    path,
    database,
    id,
    name,
    pinned,
  });

  test("pinned first, then by name, with the database", () => {
    const items = switcherItems([
      s(KITCHEN, "Collaborations", "a", "Open deals"),
      s(BOOKS, "Books", "b", "Reading list"),
      s(KITCHEN, "Collaborations", "c", "Confirmed deals", true),
    ]);
    expect(items.map((i) => i.text)).toEqual([
      "Confirmed deals — Collaborations",
      "Open deals — Collaborations",
      "Reading list — Books",
    ]);
    expect(items[0]).toMatchObject({ path: KITCHEN, id: "c", pinned: true });
  });

  test("adds the folder when two databases share a name", () => {
    const items = switcherItems([
      s("A/Books.csv", "Books", "x", "Unread"),
      s("B/Books.csv", "Books", "y", "Unread"),
      s("Notes.csv", "Notes", "z", "Recent"),
    ]);
    expect(items.map((i) => i.text)).toEqual([
      "Recent — Notes",
      "Unread — Books (A)",
      "Unread — Books (B)",
    ]);
  });

  test("count text", () => {
    expect(segmentCountText(1)).toBe("1 segment");
    expect(segmentCountText(3)).toBe("3 segments");
  });
});

describe("Unit: duplicating a segment", () => {
  const schema = (): DatabaseSchema => ({
    version: 1,
    fields: [],
    layout: { sections: [] },
    views: [
      {
        id: "v1",
        name: "Open deals",
        columns: ["Title"],
        filter: { join: "and", items: [{ key: "Status", op: "=", value: "Requested" }] },
        color: "green",
        pinned: true,
      },
      { id: "v2", name: "Later", columns: [] },
    ],
  });

  test("a free copy name", () => {
    const s = schema();
    expect(copyName(s, "Open deals")).toBe("Open deals (copy)");
    s.views?.push({ id: "v3", name: "Open deals (copy)", columns: [] });
    expect(copyName(s, "Open deals")).toBe("Open deals (copy 2)");
    expect(copyName(s, "Open deals (copy)")).toBe("Open deals (copy 2)");
  });

  test("inserts a deep copy after the original, not pinned", () => {
    const s = schema();
    const copy = duplicateSegment(s, "v1", "v9");
    expect(copy).toMatchObject({ id: "v9", name: "Open deals (copy)", color: "green" });
    expect(copy?.pinned).toBeUndefined();
    expect(s.views?.map((v) => v.id)).toEqual(["v1", "v9", "v2"]);
    copy?.filter?.items.push({ key: "City", op: "=", value: "Berlin" });
    expect(s.views?.[0].filter?.items).toHaveLength(1);
    expect(duplicateSegment(s, "missing", "v10")).toBeNull();
  });
});

describe("Unit: catalog entries that share a file", () => {
  const entry = (id: string, name: string, database: string, path: string): CatalogEntry => ({
    key: segmentKey(path, id),
    path,
    name,
    context: database,
    mtime: 0,
    size: 1,
    favorite: false,
  });
  const ENTRIES = [
    entry("a", "Open deals", "Collaborations", KITCHEN),
    entry("b", "Confirmed deals", "Collaborations", KITCHEN),
    entry("c", "Reading list", "Books", BOOKS),
  ];

  test("search finds the database name too, and filters by file", () => {
    expect(filterEntries(ENTRIES, { text: "collab" }).map((e) => e.name)).toEqual([
      "Open deals",
      "Confirmed deals",
    ]);
    expect(filterEntries(ENTRIES, { text: "", path: BOOKS }).map((e) => e.name)).toEqual([
      "Reading list",
    ]);
  });

  test("suggestions carry the unique key and the database", () => {
    expect(searchSuggestions(ENTRIES, "open")[0]).toEqual({
      kind: "entry",
      value: "Open deals",
      path: KITCHEN,
      key: `${KITCHEN}#a`,
      context: "Collaborations",
    });
  });

  test("groups by database, sorted by heading", () => {
    const groups = groupEntries(ENTRIES, "name", "asc", (e) => ({
      key: e.path,
      label: e.context ?? "",
    }));
    expect(groups.map((g) => [g.key, g.label, g.entries.map((e) => e.name)])).toEqual([
      [`group:${BOOKS}`, "Books", ["Reading list"]],
      [`group:${KITCHEN}`, "Collaborations", ["Confirmed deals", "Open deals"]],
    ]);
  });
});
