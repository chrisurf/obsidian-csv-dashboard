/**
 * The `[!segment]` and `[!segments]` dashboard widgets: parsing, which
 * segments they show (with and without a source), tile looks and texts, and
 * the "Segment" column of a database table. Made-up data in the spirit of
 * the sample vault's Mia's Kitchen.
 */

import { parseDashboard } from "../src/dashboard/parse";
import {
  emptySegmentsText,
  ofTotalText,
  pickSegments,
  segmentColor,
  segmentCountText,
  segmentError,
  segmentIcon,
  showDescription,
} from "../src/dashboard/segmentWidget";
import { SegmentSummary } from "../src/data/segments";

const seg = (database: string, name: string, count: number, pinned = false): SegmentSummary => ({
  path: `Mia's Kitchen/${database}.csv`,
  database,
  id: `${database}-${name}`,
  name,
  pinned,
  count,
  total: 20,
  filterText: "",
});

describe("Unit: segment widgets in a dashboard note", () => {
  test("are widgets, with view: kept as written", () => {
    const blocks = parseDashboard(
      [
        "> [!segment] Open deals",
        "> - source: [[Collaborations.csv]]",
        "> - view: Open deals",
        "> [!segments]",
        "> - limit: 4",
      ].join("\n"),
    );
    expect(blocks).toEqual([
      {
        kind: "widget",
        type: "segment",
        title: "Open deals",
        props: { source: "[[Collaborations.csv]]", view: "Open deals" },
      },
      { kind: "widget", type: "segments", title: "", props: { limit: "4" } },
    ]);
  });

  test("a [!segments] callout without settings is still a widget", () => {
    expect(parseDashboard("> [!segments] Pinned")).toEqual([
      { kind: "widget", type: "segments", title: "Pinned", props: {} },
    ]);
  });
});

describe("Unit: which segments a [!segments] widget shows", () => {
  const all = [
    seg("Collaborations", "Open deals", 7, true),
    seg("Collaborations", "Payments", 3),
    seg("Collaborations", "Confirmed deals", 9),
    seg("Brands", "Drinks", 4, true),
    seg("Messages", "Unanswered", 2),
  ];

  test("with a source: every segment, pinned first, then by name", () => {
    const list = all.filter((s) => s.database === "Collaborations");
    expect(pickSegments(list, {}, true).map((s) => s.name)).toEqual([
      "Open deals",
      "Confirmed deals",
      "Payments",
    ]);
    expect(pickSegments(list, { sort: "count", limit: "2" }, true).map((s) => s.name)).toEqual([
      "Open deals",
      "Confirmed deals",
    ]);
    expect(pickSegments(list, { exclude: "payments" }, true).map((s) => s.name)).toEqual([
      "Open deals",
      "Confirmed deals",
    ]);
  });

  test("without a source: only pinned segments of all databases", () => {
    expect(pickSegments(all, {}, false).map((s) => s.name)).toEqual(["Drinks", "Open deals"]);
  });

  test("without a source, only: picks from all segments", () => {
    expect(pickSegments(all, { only: "Unanswered, Open deals" }, false).map((s) => s.name)).toEqual(
      ["Open deals", "Unanswered"],
    );
  });
});

describe("Unit: segment tiles", () => {
  test("the description: shown on [!segment], hidden on compact tiles unless asked", () => {
    expect(showDescription(undefined, false, "Deals still open")).toBe(true);
    expect(showDescription("hide", false, "Deals still open")).toBe(false);
    expect(showDescription("off", false, "Deals still open")).toBe(false);
    expect(showDescription(undefined, true, "Deals still open")).toBe(false);
    expect(showDescription("show", true, "Deals still open")).toBe(true);
    expect(showDescription("show", false, "  ")).toBe(false);
  });

  test("the widget's color and icon win over the segment's", () => {
    expect(segmentColor("Green", "blue")).toBe("green");
    expect(segmentColor(undefined, "blue")).toBe("blue");
    expect(segmentColor("teal", "red")).toBe("red");
    expect(segmentColor(undefined, undefined)).toBeNull();
    expect(segmentIcon("`star`", "handshake")).toBe("star");
    expect(segmentIcon(undefined, "handshake")).toBe("handshake");
    expect(segmentIcon("no icon!", undefined)).toBe("filter");
  });

  test("texts", () => {
    expect(ofTotalText(16, "en")).toBe("of 16 records");
    expect(ofTotalText(1, "en")).toBe("of 1 record");
    expect(segmentCountText(3, "en")).toBe("3 segments");
    expect(segmentCountText(1, "en")).toBe("1 segment");
    expect(segmentCountText(0, "en")).toBe("");
    expect(segmentError("Old deals", "Collaborations")).toBe(
      "Unknown segment “Old deals” in Collaborations",
    );
    expect(segmentError(undefined, "Collaborations")).toMatch(/Add “segment: …”/);
    expect(emptySegmentsText(true)).toMatch(/Save as new segment…/);
    expect(emptySegmentsText(false)).toMatch(/pinned/);
  });
});

describe("Unit: the Segment column of a database table", () => {
  const tiles = (md: string) => {
    const block = parseDashboard(md)[0];
    if (block?.kind !== "databases") throw new Error("no database table");
    return block.rows;
  };

  test("is the tile's segment, next to Open as", () => {
    const rows = tiles(
      [
        "| Database | File | Open as | Segment |",
        "| --- | --- | --- | --- |",
        "| Open deals | [[Collaborations.csv]] | table | Open deals |",
        "| Brands | [[Brands.csv]] | card | |",
      ].join("\n"),
    );
    expect(rows).toEqual([
      { name: "Open deals", target: "Collaborations.csv", openAs: "table", view: "Open deals" },
      { name: "Brands", target: "Brands.csv", openAs: "card" },
    ]);
  });

  test("Segments (plural) and the column order do not matter", () => {
    const rows = tiles(
      [
        "| Segments | Open as | File |",
        "| --- | --- | --- |",
        "| Payments | card | [[Collaborations.csv]] |",
      ].join("\n"),
    );
    expect(rows[0]).toEqual({
      name: "Collaborations",
      target: "Collaborations.csv",
      openAs: "card",
      view: "Payments",
    });
  });
});
