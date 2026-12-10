/**
 * The graph of records across databases: edges from every relation, a
 * connections table turned into many-to-many lines (`via`), the records
 * around one record, and a deterministic force layout.
 */

import { Database } from "../src/data/database";
import {
  buildGraph,
  distances,
  GraphSource,
  layoutGraph,
  neighborhood,
  nodeId,
  withoutOrphans,
} from "../src/data/graph";
import { findStart, readGraphSettings } from "../src/dashboard/graphWidget";
import { lessons } from "./helpers/lessons";

const brands = Database.parse(
  "id,Brand\n1,Bloom Oat Drinks\n2,Golden Crumb Bakery\n3,Quiet Brand\n",
);
const packages = Database.parse("id,Package\n1,Recipe Reel\n2,Story Set\n");
const deals = Database.parse(
  [
    "id,Title,Brand,Package",
    "101,Pancakes,1,1",
    "102,Sourdough,2,1",
    "103,Latte story,1,2",
    "104,Oat cookies,1,1",
    "",
  ].join("\n"),
);
const sources: GraphSource[] = [
  { path: "K/Brands.csv", name: "Brands", db: brands, links: [] },
  { path: "K/Packages.csv", name: "Packages", db: packages, links: [] },
  {
    path: "K/Collaborations.csv",
    name: "Collaborations",
    db: deals,
    links: [
      { key: "Brand", label: "Brand", target: "K/Brands.csv" },
      { key: "Package", label: "Package", target: "K/Packages.csv" },
    ],
  },
];
const B = (id: string) => nodeId("K/Brands.csv", id);
const P = (id: string) => nodeId("K/Packages.csv", id);
const C = (id: string) => nodeId("K/Collaborations.csv", id);

describe("Unit: the graph of records", () => {
  test("every record is a node; every link an edge, whichever side holds it", () => {
    const g = buildGraph(sources);
    expect(g.nodes).toHaveLength(9);
    expect(g.edges).toHaveLength(8);
    expect(g.nodes.find((n) => n.id === B("1"))?.degree).toBe(3);
    expect(g.edges).toContainEqual({ a: B("1"), b: C("101"), label: "Brand", count: 1 });
  });

  test("via turns a connections table into many-to-many lines", () => {
    const g = buildGraph(sources, ["K/Collaborations.csv"]);
    expect(g.nodes.map((n) => n.id).sort()).toEqual(
      [B("1"), B("2"), B("3"), P("1"), P("2")].sort(),
    );
    // Bloom booked the Recipe Reel twice and the Story Set once; Golden Crumb the reel.
    expect(g.edges).toHaveLength(3);
    expect(g.edges.find((e) => e.a === B("1") && e.b === P("1"))).toMatchObject({
      label: "Collaborations",
      count: 2,
    });
    expect(withoutOrphans(g).nodes.map((n) => n.id)).not.toContain(B("3"));
  });

  test("links within one database, cycles included", () => {
    const db = lessons();
    const g = buildGraph([
      {
        path: "C/Lessons.csv",
        name: "Lessons",
        db,
        links: [{ key: "Requires", label: "Requires", target: "C/Lessons.csv" }],
      },
    ]);
    const L = (id: string) => nodeId("C/Lessons.csv", id);
    // 7 and 8 require each other: one edge, counted twice.
    expect(g.edges.find((e) => e.a === L("7") && e.b === L("8"))?.count).toBe(2);
    expect(distances(g, L("1")).get(L("6"))).toBe(3);
  });

  test("the records around one record, nearest first", () => {
    const g = buildGraph(sources);
    expect(
      neighborhood(g, B("2"), 1)
        .nodes.map((n) => n.id)
        .sort(),
    ).toEqual([B("2"), C("102")].sort());
    const two = neighborhood(g, B("2"), 2);
    expect(two.nodes.map((n) => n.id).sort()).toEqual([B("2"), C("102"), P("1")].sort());
    expect(two.edges).toHaveLength(2);
    expect(neighborhood(g, B("1"), 3, 4).nodes).toHaveLength(4);
  });

  test("leaves out rows a filter drops", () => {
    const g = buildGraph([sources[0], sources[1], { ...sources[2], rows: [0] }]);
    expect(g.edges).toHaveLength(2);
  });

  test("lays nodes out apart, the start in the middle, the same way every time", () => {
    const g = buildGraph(sources);
    const a = layoutGraph(g, B("1"));
    const b = layoutGraph(g, B("1"));
    expect([...a.entries()]).toEqual([...b.entries()]);
    expect(a.get(B("1"))).toEqual({ x: 0, y: 0 });
    const pts = [...a.values()];
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++)
        expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThan(20);
    // Linked records end up closer than the unlinked one.
    const d = (x: string, y: string) => {
      const p = a.get(x)!;
      const q = a.get(y)!;
      return Math.hypot(p.x - q.x, p.y - q.y);
    };
    expect(d(B("1"), C("101"))).toBeLessThan(d(B("1"), B("3")));
  });

  test("lays out 300 records quickly", () => {
    const db = Database.parse(
      [
        "id,Name,Knows",
        ...Array.from({ length: 300 }, (_, i) => `${i},P${i},"${(i * 7) % 300}, ${(i + 1) % 300}"`),
        "",
      ].join("\n"),
    );
    const g = buildGraph([
      {
        path: "P.csv",
        name: "People",
        db,
        links: [{ key: "Knows", label: "Knows", target: "P.csv" }],
      },
    ]);
    const t = Date.now();
    const pos = layoutGraph(g);
    expect(Date.now() - t).toBeLessThan(3000);
    expect([...pos.values()].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
  });
});

describe("Unit: the [!graph] widget", () => {
  test("reads its settings", () => {
    const s = readGraphSettings({
      source: "[[Brands.csv]], [[Packages.csv]], [[Collaborations.csv]]",
      via: "[[Collaborations.csv]]",
      start: "Bloom Oat Drinks",
      depth: "3",
      orphans: "hide",
      labels: "always",
    });
    expect(s).toMatchObject({
      sources: ["Brands.csv", "Packages.csv", "Collaborations.csv"],
      via: ["Collaborations.csv"],
      start: "Bloom Oat Drinks",
      depth: 3,
      orphans: "hide",
      labels: "always",
      unmatched: "dim",
      limit: 300,
    });
    expect(readGraphSettings({ source: "[[Brands.csv]]" }).depth).toBe(2);
    expect(() => readGraphSettings({})).toThrow("source");
  });

  test("finds the start by name, ID or “Database: name”", () => {
    const dbs = [
      { path: "K/Brands.csv", name: "Brands", db: brands },
      { path: "K/Packages.csv", name: "Packages", db: packages },
    ];
    expect(findStart(dbs, "bloom oat drinks")).toEqual({ path: "K/Brands.csv", row: 0 });
    // ID 2 exists in both: the first database wins, unless one is named.
    expect(findStart(dbs, "2")).toEqual({ path: "K/Brands.csv", row: 1 });
    expect(findStart(dbs, "Packages: 2")).toEqual({ path: "K/Packages.csv", row: 1 });
    expect(findStart(dbs, "Packages: Story Set")).toEqual({ path: "K/Packages.csv", row: 1 });
    expect(findStart(dbs, "Nobody")).toBeNull();
  });
});
