/**
 * The graph of records and their links across databases — the `[!graph]`
 * widget and the card's "Graph" section. Pure — works on databases and
 * paths, no Obsidian.
 *
 * - A node is a record; an edge joins two records one of them links to
 *   (any relation field, either direction, several links count once).
 * - A connections table can be left out with `via`: a collaboration that
 *   links a brand and a package becomes a line from the brand to the
 *   package — the many-to-many view.
 * - `neighborhood` keeps the records up to a few links away from one record,
 *   like Obsidian's local graph.
 * - `layoutGraph` places the nodes with a force simulation: links pull,
 *   nodes push each other apart. It is deterministic — the same graph is
 *   always drawn the same way.
 */

import { splitList } from "../schema/format";
import type { Database } from "./database";

export interface GraphLink {
  /** Column key of the relation field. */
  key: string;
  /** Display name of the field. */
  label: string;
  /** Vault path of the CSV it points to. */
  target: string;
}

export interface GraphSource {
  /** Vault path of the CSV. */
  path: string;
  /** Display name. */
  name: string;
  db: Database;
  links: GraphLink[];
  /** Rows taken in (all when unset). */
  rows?: readonly number[];
}

export interface GraphNode {
  id: string;
  /** Path of the node's database. */
  source: string;
  row: number;
  recordId: string;
  /** Number of edges. */
  degree: number;
}

export interface GraphEdge {
  a: string;
  b: string;
  /** What joins them: the relation field, or the connections table with `via`. */
  label: string;
  /** How many links join the two (several collaborations of one brand and package). */
  count: number;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

const SEP = "\n";

export function nodeId(path: string, recordId: string): string {
  return `${path}${SEP}${recordId}`;
}

const samePath = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The graph of `sources`; `via` names connections tables (paths) to leave out. */
export function buildGraph(sources: readonly GraphSource[], via: readonly string[] = []): Graph {
  const byPath = (p: string) => sources.find((s) => samePath(s.path, p));
  const nodes = new Map<string, GraphNode>();
  for (const s of sources) {
    const rows = s.rows ?? [...Array(s.db.size).keys()];
    for (const row of rows) {
      const recordId = s.db.idOf(row).trim();
      if (!recordId) continue;
      const id = nodeId(s.path, recordId);
      if (!nodes.has(id)) nodes.set(id, { id, source: s.path, row, recordId, degree: 0 });
    }
  }

  // Edges, undirected and counted once per pair and label.
  const edges = new Map<string, GraphEdge>();
  const add = (a: string, b: string, label: string) => {
    if (a === b) return;
    const [x, y] = a < b ? [a, b] : [b, a];
    const k = `${x}${SEP}${y}${SEP}${label}`;
    const e = edges.get(k);
    if (e) e.count++;
    else edges.set(k, { a: x, b: y, label, count: 1 });
  };
  for (const s of sources) {
    for (const l of s.links) {
      const target = byPath(l.target);
      if (!target) continue;
      for (const n of nodes.values()) {
        if (n.source !== s.path) continue;
        for (const id of splitList(s.db.get(n.row, l.key))) {
          const other = nodeId(target.path, id.trim());
          if (nodes.has(other)) add(n.id, other, l.label);
        }
      }
    }
  }

  // Connections tables become direct lines between the records they join.
  let list = [...edges.values()];
  for (const path of via) {
    const table = byPath(path);
    if (!table) continue;
    const isTable = (id: string) => nodes.get(id)?.source === table.path;
    const around = new Map<string, Set<string>>();
    for (const e of list) {
      if (isTable(e.a) && !isTable(e.b))
        (around.get(e.a) ?? around.set(e.a, new Set()).get(e.a))?.add(e.b);
      if (isTable(e.b) && !isTable(e.a))
        (around.get(e.b) ?? around.set(e.b, new Set()).get(e.b))?.add(e.a);
    }
    list = list.filter((e) => !isTable(e.a) && !isTable(e.b));
    edges.clear();
    for (const e of list) edges.set(`${e.a}${SEP}${e.b}${SEP}${e.label}`, e);
    for (const ends of around.values()) {
      const arr = [...ends].sort();
      for (let i = 0; i < arr.length; i++)
        for (let j = i + 1; j < arr.length; j++) add(arr[i], arr[j], table.name);
    }
    list = [...edges.values()];
    for (const [id, n] of nodes) if (n.source === table.path) nodes.delete(id);
  }

  for (const e of list) {
    const a = nodes.get(e.a);
    const b = nodes.get(e.b);
    if (a) a.degree++;
    if (b) b.degree++;
  }
  return { nodes: [...nodes.values()], edges: list };
}

/** Steps from `start` to every node it reaches (undirected). */
export function distances(graph: Graph, start: string, depth = Infinity): Map<string, number> {
  const near = new Map<string, string[]>();
  for (const e of graph.edges) {
    (near.get(e.a) ?? near.set(e.a, []).get(e.a))?.push(e.b);
    (near.get(e.b) ?? near.set(e.b, []).get(e.b))?.push(e.a);
  }
  const dist = new Map([[start, 0]]);
  let frontier = [start];
  for (let d = 1; d <= depth && frontier.length; d++) {
    const next: string[] = [];
    for (const id of frontier)
      for (const n of near.get(id) ?? []) {
        if (dist.has(n)) continue;
        dist.set(n, d);
        next.push(n);
      }
    frontier = next;
  }
  return dist;
}

/**
 * The records up to `depth` links away from `start`, with the edges between
 * them; at most `limit` nodes, the nearest first.
 */
export function neighborhood(graph: Graph, start: string, depth: number, limit = Infinity): Graph {
  const dist = distances(graph, start, depth);
  const keep = new Set(
    [...dist.entries()]
      .sort((a, b) => a[1] - b[1])
      .slice(0, limit)
      .map(([id]) => id),
  );
  return subgraph(graph, keep);
}

/** The nodes in `keep` and the edges between them, degrees counted again. */
export function subgraph(graph: Graph, keep: ReadonlySet<string>): Graph {
  const edges = graph.edges.filter((e) => keep.has(e.a) && keep.has(e.b));
  const degree = new Map<string, number>();
  for (const e of edges) {
    degree.set(e.a, (degree.get(e.a) ?? 0) + 1);
    degree.set(e.b, (degree.get(e.b) ?? 0) + 1);
  }
  return {
    nodes: graph.nodes
      .filter((n) => keep.has(n.id))
      .map((n) => ({ ...n, degree: degree.get(n.id) ?? 0 })),
    edges,
  };
}

/** Leaves out records without any link. */
export function withoutOrphans(graph: Graph): Graph {
  return subgraph(graph, new Set(graph.nodes.filter((n) => n.degree > 0).map((n) => n.id)));
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Places the nodes: links pull, nodes push apart, a little gravity keeps the
 * graph together. `start` sits in the middle. Deterministic.
 */
export function layoutGraph(graph: Graph, start?: string): Map<string, Point> {
  const n = graph.nodes.length;
  const index = new Map(graph.nodes.map((node, i) => [node.id, i]));
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  // Start on a spiral, the start node (and then the busiest ones) inside.
  const order = [...graph.nodes.keys()].sort(
    (a, b) =>
      Number(graph.nodes[b].id === start) - Number(graph.nodes[a].id === start) ||
      graph.nodes[b].degree - graph.nodes[a].degree ||
      a - b,
  );
  order.forEach((v, i) => {
    const r = 28 * Math.sqrt(i);
    const angle = i * 2.399963; // the golden angle
    xs[v] = r * Math.cos(angle);
    ys[v] = r * Math.sin(angle);
  });
  const pinned = start !== undefined ? (index.get(start) ?? -1) : -1;
  if (pinned >= 0) xs[pinned] = ys[pinned] = 0;

  const edges = graph.edges.flatMap((e) => {
    const a = index.get(e.a);
    const b = index.get(e.b);
    return a === undefined || b === undefined ? [] : [[a, b] as const];
  });
  // The length an edge settles at: longer when few dots leave room for names.
  const k = n <= 40 ? 100 : 70;
  const reach2 = (k * 5) ** 2;
  const iterations = n > 400 ? 120 : n > 150 ? 200 : 300;
  const dx = new Float64Array(n);
  const dy = new Float64Array(n);
  for (let it = 0; it < iterations; it++) {
    const temperature = 40 * (1 - it / iterations) + 1;
    dx.fill(0);
    dy.fill(0);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        let ex = xs[i] - xs[j];
        let ey = ys[i] - ys[j];
        let d2 = ex * ex + ey * ey;
        // Push only nearby nodes apart: loose records stay near the middle
        // instead of drifting off and shrinking the rest to a dot.
        if (d2 > reach2) continue;
        if (d2 < 0.01) {
          // Two nodes on one spot: nudge them apart the same way every time.
          ex = ((i * 7 + j * 13) % 11) - 5 + 0.1;
          ey = ((i * 11 + j * 5) % 7) - 3 + 0.1;
          d2 = ex * ex + ey * ey;
        }
        const f = (k * k) / d2;
        dx[i] += ex * f;
        dy[i] += ey * f;
        dx[j] -= ex * f;
        dy[j] -= ey * f;
      }
    for (const [a, b] of edges) {
      const ex = xs[a] - xs[b];
      const ey = ys[a] - ys[b];
      const d = Math.sqrt(ex * ex + ey * ey) || 0.01;
      const f = d / k;
      dx[a] -= ex * f;
      dy[a] -= ey * f;
      dx[b] += ex * f;
      dy[b] += ey * f;
    }
    for (let i = 0; i < n; i++) {
      if (i === pinned) continue;
      // Gravity toward the middle keeps loose parts close.
      dx[i] -= xs[i] * 0.03;
      dy[i] -= ys[i] * 0.03;
      const len = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]);
      if (len > 0) {
        const step = Math.min(len, temperature);
        xs[i] += (dx[i] / len) * step;
        ys[i] += (dy[i] / len) * step;
      }
    }
  }
  const out = new Map<string, Point>();
  graph.nodes.forEach((node, i) => out.set(node.id, { x: xs[i], y: ys[i] }));
  return out;
}
