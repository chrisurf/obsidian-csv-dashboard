/**
 * The flow along dependencies: records as boxes in steps from left to right,
 * each after the latest of the records it requires. Used by the `[!flow]`
 * widget and the card's "Flow" section. Pure — works on IDs and edges.
 *
 * - An edge `from → to` means: `from` comes before `to` (a lesson that
 *   another one requires is on its left).
 * - Records that require nothing are in step 1; any other record is one step
 *   after the latest record it requires.
 * - Records that require each other (a cycle, A → B → A) share a step and
 *   are marked; nothing loops.
 */

export interface FlowEdge {
  from: string;
  to: string;
}

export interface FlowNode {
  id: string;
  /** Step, from 0 (shown as 1). */
  layer: number;
  /** Position within its step, from the top. */
  order: number;
  /** Part of a cycle (or requires itself). */
  cycle: boolean;
}

export interface FlowLayout {
  nodes: FlowNode[];
  /** Edges between shown nodes; `cycle` for those within a cycle. */
  edges: (FlowEdge & { cycle: boolean })[];
  /** Number of steps. */
  layers: number;
  /** Most boxes in one step. */
  height: number;
}

/**
 * Edges from a relation field: a record that lists others there comes after
 * them (`Requires`); with `reverse` before them (`Leads to`). `links` gives
 * the IDs a record lists.
 */
export function edgesFromLinks(
  ids: readonly string[],
  links: (id: string) => readonly string[],
  reverse = false,
): FlowEdge[] {
  const known = new Set(ids);
  const out: FlowEdge[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    for (const other of links(id)) {
      if (!known.has(other)) continue;
      const e = reverse ? { from: id, to: other } : { from: other, to: id };
      const k = `${e.from}\n${e.to}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(e);
    }
  }
  return out;
}

/**
 * The records around `start`: what it requires, `depth` steps back, and what
 * requires it, `depth` steps on (all of them without a depth).
 */
export function neighborhood(
  edges: readonly FlowEdge[],
  start: string,
  depth = Infinity,
): Set<string> {
  const before = new Map<string, string[]>();
  const after = new Map<string, string[]>();
  for (const e of edges) {
    (before.get(e.to) ?? before.set(e.to, []).get(e.to))?.push(e.from);
    (after.get(e.from) ?? after.set(e.from, []).get(e.from))?.push(e.to);
  }
  const out = new Set([start]);
  for (const next of [before, after]) {
    let frontier = [start];
    const seen = new Set([start]);
    for (let d = 0; d < depth && frontier.length; d++) {
      const step: string[] = [];
      for (const id of frontier)
        for (const n of next.get(id) ?? []) {
          if (seen.has(n)) continue;
          seen.add(n);
          out.add(n);
          step.push(n);
        }
      frontier = step;
    }
  }
  return out;
}

/** Strongly connected parts (Tarjan, without recursion): each a list of node indexes. */
function components(n: number, out: number[][]): number[][] {
  const index = new Array<number>(n).fill(-1);
  const low = new Array<number>(n).fill(0);
  const onStack = new Array<boolean>(n).fill(false);
  const stack: number[] = [];
  const result: number[][] = [];
  let counter = 0;
  for (let root = 0; root < n; root++) {
    if (index[root] >= 0) continue;
    const work: { v: number; i: number }[] = [{ v: root, i: 0 }];
    index[root] = low[root] = counter++;
    stack.push(root);
    onStack[root] = true;
    while (work.length) {
      const top = work[work.length - 1];
      const { v } = top;
      if (top.i < out[v].length) {
        const w = out[v][top.i++];
        if (index[w] < 0) {
          index[w] = low[w] = counter++;
          stack.push(w);
          onStack[w] = true;
          work.push({ v: w, i: 0 });
        } else if (onStack[w]) low[v] = Math.min(low[v], index[w]);
        continue;
      }
      if (low[v] === index[v]) {
        const comp: number[] = [];
        let w: number;
        do {
          w = stack.pop() ?? v;
          onStack[w] = false;
          comp.push(w);
        } while (w !== v);
        result.push(comp);
      }
      work.pop();
      if (work.length) {
        const parent = work[work.length - 1].v;
        low[parent] = Math.min(low[parent], low[v]);
      }
    }
  }
  return result;
}

/**
 * Steps and order of the records `ids` (in the order given, e.g. the file's)
 * along `edges`. Edges to records outside `ids` are left out.
 */
export function layoutFlow(ids: readonly string[], edges: readonly FlowEdge[]): FlowLayout {
  const at = new Map(ids.map((id, i) => [id, i]));
  const n = ids.length;
  const out: number[][] = ids.map(() => []);
  const shown = edges.filter((e) => at.has(e.from) && at.has(e.to));
  for (const e of shown) out[at.get(e.from) ?? 0].push(at.get(e.to) ?? 0);

  // Cycles: records that require each other form one part, in one step.
  const comps = components(n, out);
  const compOf = new Array<number>(n).fill(0);
  comps.forEach((c, i) => c.forEach((v) => (compOf[v] = i)));
  const cycle = new Array<boolean>(n).fill(false);
  for (const c of comps) if (c.length > 1) c.forEach((v) => (cycle[v] = true));
  for (const e of shown) if (e.from === e.to) cycle[at.get(e.from) ?? 0] = true;

  // Longest path over the parts (Tarjan lists them in reverse topological order).
  const layerOf = new Array<number>(comps.length).fill(0);
  for (let ci = comps.length - 1; ci >= 0; ci--)
    for (const v of comps[ci])
      for (const w of out[v]) {
        const cw = compOf[w];
        if (cw !== ci) layerOf[cw] = Math.max(layerOf[cw], layerOf[ci] + 1);
      }
  const layer = ids.map((_, v) => layerOf[compOf[v]]);
  const layers = n ? Math.max(...layer) + 1 : 0;

  // Order within a step: start in the given order, then move each record
  // toward the middle of its neighbours (barycenters), a few sweeps each way.
  const rows: number[][] = Array.from({ length: layers }, () => []);
  ids.forEach((_, v) => rows[layer[v]].push(v));
  const into: number[][] = ids.map(() => []);
  for (let v = 0; v < n; v++) for (const w of out[v]) into[w].push(v);
  const pos = new Array<number>(n).fill(0);
  const place = () => rows.forEach((r) => r.forEach((v, i) => (pos[v] = i)));
  place();
  const sweep = (downward: boolean) => {
    const order = downward ? rows.keys() : [...rows.keys()].reverse();
    for (const l of order) {
      const r = rows[l];
      const key = new Map<number, number>();
      for (const v of r) {
        const near = (downward ? into[v] : out[v]).filter((w) => layer[w] !== l);
        key.set(v, near.length ? near.reduce((s, w) => s + pos[w], 0) / near.length : pos[v]);
      }
      r.sort((a, b) => (key.get(a) ?? 0) - (key.get(b) ?? 0) || pos[a] - pos[b]);
      r.forEach((v, i) => (pos[v] = i));
    }
  };
  for (let i = 0; i < 4; i++) {
    sweep(true);
    sweep(false);
  }

  return {
    nodes: ids.map((id, v) => ({ id, layer: layer[v], order: pos[v], cycle: cycle[v] })),
    edges: shown.map((e) => ({
      ...e,
      cycle: compOf[at.get(e.from) ?? 0] === compOf[at.get(e.to) ?? 0],
    })),
    layers,
    height: rows.reduce((m, r) => Math.max(m, r.length), 0),
  };
}
