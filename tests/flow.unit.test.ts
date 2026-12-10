/**
 * The flow along dependencies: steps from left to right, several
 * requirements, cycles, `start` and `depth`, and a larger graph.
 */

import { Database } from "../src/data/database";
import { edgesFromLinks, layoutFlow, neighborhood } from "../src/data/flow";
import { filterRows } from "../src/dashboard/aggregate";
import {
  findRecord,
  readFlowSettings,
  relationEdges,
  tableEdges,
} from "../src/dashboard/flowWidget";
import { splitList } from "../src/schema/format";
import { lessons } from "./helpers/lessons";

const step = (layout: ReturnType<typeof layoutFlow>, id: string) =>
  (layout.nodes.find((n) => n.id === id)?.layer ?? -1) + 1;

describe("Unit: flow along dependencies", () => {
  test("a chain A → B → C takes steps 1, 2 and 3", () => {
    const layout = layoutFlow(
      ["C", "A", "B"],
      [
        { from: "A", to: "B" },
        { from: "B", to: "C" },
      ],
    );
    expect(["A", "B", "C"].map((id) => step(layout, id))).toEqual([1, 2, 3]);
    expect(layout.layers).toBe(3);
  });

  test("a record comes after the latest of the records it requires", () => {
    const db = lessons();
    const ids = [...Array(db.size).keys()].map((r) => db.idOf(r));
    const edges = edgesFromLinks(ids, (id) => splitList(db.get(db.rowById(id), "Requires")));
    const layout = layoutFlow(ids, edges);
    // Lasagne (6) requires Pasta dough (4, step 3) and Tomato sauce (5, step 3).
    expect(["1", "2", "3", "4", "5", "6"].map((id) => step(layout, id))).toEqual([
      1, 2, 2, 3, 3, 4,
    ]);
  });

  test("cycles are found and marked, without looping", () => {
    const db = lessons();
    const ids = [...Array(db.size).keys()].map((r) => db.idOf(r));
    const edges = edgesFromLinks(ids, (id) => splitList(db.get(db.rowById(id), "Requires")));
    const layout = layoutFlow(ids, edges);
    const cyc = layout.nodes.filter((n) => n.cycle).map((n) => n.id);
    expect(cyc).toEqual(["7", "8"]);
    expect(step(layout, "7")).toBe(step(layout, "8"));
    expect(layout.edges.filter((e) => e.cycle)).toHaveLength(2);
    // A record that requires itself is marked too.
    const self = layoutFlow(["A"], [{ from: "A", to: "A" }]);
    expect(self.nodes[0].cycle).toBe(true);
  });

  test("reverse reads a field that names the next records", () => {
    expect(
      edgesFromLinks(["A", "B", "X"], (id) => (id === "A" ? ["B", "Gone"] : []), true),
    ).toEqual([{ from: "A", to: "B" }]);
  });

  test("start and depth keep the records around one record", () => {
    const edges = [
      { from: "A", to: "B" },
      { from: "B", to: "C" },
      { from: "C", to: "D" },
      { from: "D", to: "E" },
      { from: "X", to: "Y" },
    ];
    expect([...neighborhood(edges, "C", 1)].sort()).toEqual(["B", "C", "D"]);
    expect([...neighborhood(edges, "C", 2)].sort()).toEqual(["A", "B", "C", "D", "E"]);
    expect([...neighborhood(edges, "C")].sort()).toEqual(["A", "B", "C", "D", "E"]);
    // A cycle around the start ends.
    const loop = [
      { from: "A", to: "B" },
      { from: "B", to: "A" },
    ];
    expect([...neighborhood(loop, "A")].sort()).toEqual(["A", "B"]);
  });

  test("the order within a step follows the neighbours", () => {
    // Two chains; B2 sits next to A2's partner after sorting.
    const layout = layoutFlow(
      ["A1", "B1", "B2", "A2"],
      [
        { from: "A1", to: "A2" },
        { from: "B1", to: "B2" },
      ],
    );
    const order = (id: string) => layout.nodes.find((n) => n.id === id)?.order;
    expect(order("A2")).toBe(order("A1"));
    expect(order("B2")).toBe(order("B1"));
  });

  test("lays out a thousand records quickly", () => {
    const ids = Array.from({ length: 1000 }, (_, i) => String(i));
    const edges = ids.slice(1).map((id, i) => ({ from: String(Math.floor(i / 3)), to: id }));
    const t = Date.now();
    const layout = layoutFlow(ids, edges);
    expect(Date.now() - t).toBeLessThan(1000);
    expect(layout.nodes).toHaveLength(1000);
    expect(layout.layers).toBeGreaterThan(5);
  });
});

describe("Unit: the [!flow] widget", () => {
  test("reads its settings", () => {
    const s = readFlowSettings({
      source: "[[Lessons.csv]]",
      relation: "Requires",
      start: "Pasta dough",
      depth: "2",
      color: "Chapter",
      unmatched: "hide",
    });
    expect(s).toMatchObject({
      relation: "Requires",
      start: "Pasta dough",
      depth: 2,
      color: "Chapter",
      unmatched: "hide",
      from: "From",
      to: "To",
      reverse: false,
    });
    expect(readFlowSettings({ edges: "[[Links.csv]]" }).unmatched).toBe("dim");
    expect(() => readFlowSettings({ source: "[[Lessons.csv]]" })).toThrow("relation");
  });

  test("finds the start by ID or name", () => {
    const db = lessons();
    expect(findRecord(db, "4")).toBe(3);
    expect(findRecord(db, "pasta DOUGH")).toBe(3);
    expect(findRecord(db, "Nothing")).toBe(-1);
  });

  test("a relation within the database gives the arrows; another one is refused", () => {
    const db = lessons();
    expect(relationEdges(db, "Requires", false, true)).toContainEqual({ from: "4", to: "6" });
    expect(() => relationEdges(db, "Requires", false, false)).toThrow("another database");
    expect(() => relationEdges(db, "Chapter", false, true)).toThrow("not a relation");
  });

  test("a connections table gives the arrows of its rows, by ID or name", () => {
    const db = lessons();
    const links = Database.parse(
      [
        "From,Kind,To",
        "Knife skills,requires,Stocks",
        "1,requires,3",
        "Stocks,see also,Bread dough",
        "Nobody,requires,Stocks",
        "",
      ].join("\n"),
    );
    const rows = filterRows(links, "Kind = requires");
    expect(tableEdges(db, links, rows, { from: "From", to: "To", reverse: false })).toEqual([
      { from: "1", to: "2" },
      { from: "1", to: "3" },
    ]);
    expect(tableEdges(db, links, rows, { from: "from", to: "to", reverse: true })[0]).toEqual({
      from: "2",
      to: "1",
    });
  });
});
