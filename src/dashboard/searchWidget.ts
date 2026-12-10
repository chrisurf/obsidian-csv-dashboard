/**
 * The `[!search]` widget: find records by any word in any of their shown
 * fields. Pure — the view builds an index per database once (until the data
 * changes) and searches it as you type.
 *
 * - Case and accents don't matter (`creme` finds “Crème”).
 * - Every word must occur, each in any field; `"pasta dough"` in quotes is
 *   found only as that exact sequence.
 * - Long text, every choice of a multiple choice, the names of linked
 *   records and lookups are searched too.
 * - A hit names the field it was found in, with the found words marked.
 */

import { normalizeText } from "../schema/format";

export interface SearchQuery {
  /** Normalized single words. */
  words: string[];
  /** Normalized exact sequences (written in quotes). */
  phrases: string[];
}

/** Reads `pasta "tomato sauce"` into words and phrases. */
export function parseQuery(text: string): SearchQuery {
  const words: string[] = [];
  const phrases: string[] = [];
  const re = /"([^"]*)"?|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[1] !== undefined) {
      const p = normalizeText(m[1]).replace(/\s+/g, " ").trim();
      if (p) phrases.push(p);
    } else if (m[2]) {
      const w = normalizeText(m[2]);
      if (w) words.push(w);
    }
  }
  return { words, phrases };
}

export function isEmptyQuery(q: SearchQuery): boolean {
  return q.words.length === 0 && q.phrases.length === 0;
}

/** Normalized text with, for every character, where it came from in the original. */
interface Folded {
  text: string;
  /** Index in the original for each index of `text`. */
  at: number[];
}

/** Lowercase, without accents, with whitespace runs as one space — positions kept. */
function fold(original: string): Folded {
  let text = "";
  const at: number[] = [];
  let space = false;
  for (let i = 0; i < original.length; i++) {
    const ch = original[i];
    if (/\s/.test(ch)) {
      if (!space) {
        text += " ";
        at.push(i);
      }
      space = true;
      continue;
    }
    space = false;
    const n = normalizeText(ch);
    for (let j = 0; j < n.length; j++) {
      text += n[j];
      at.push(i);
    }
  }
  return { text, at };
}

export interface IndexedField {
  key: string;
  label: string;
  /** Text as shown (choices and linked names joined). */
  text: string;
  folded: Folded;
}

export interface IndexedRecord {
  row: number;
  title: string;
  fields: IndexedField[];
}

export interface SearchIndex {
  records: IndexedRecord[];
}

/**
 * Indexes `rows`: for each, the shown text of each field `fields` names
 * (`text` gives it, "" for none) and the title.
 */
export function buildIndex(
  rows: readonly number[],
  fields: readonly { key: string; label: string }[],
  text: (row: number, key: string) => string,
  title: (row: number) => string,
): SearchIndex {
  return {
    records: rows.map((row) => ({
      row,
      title: title(row),
      fields: fields.flatMap((f) => {
        const t = text(row, f.key).trim();
        return t ? [{ key: f.key, label: f.label, text: t, folded: fold(t) }] : [];
      }),
    })),
  };
}

/** A stretch of a field's text to show, with the found words marked. */
export interface Snippet {
  key: string;
  label: string;
  /** Text before, the marked parts and the text between, in order. */
  parts: { text: string; mark: boolean }[];
}

export interface SearchHit {
  row: number;
  score: number;
  title: string;
  /** Where the words were found (title first when it matched). */
  snippets: Snippet[];
}

/** Every place `term` occurs in `f`, as ranges of the original text. */
function ranges(f: Folded, term: string): [number, number][] {
  const out: [number, number][] = [];
  if (!term) return out;
  let from = 0;
  for (;;) {
    const i = f.text.indexOf(term, from);
    if (i < 0) break;
    const start = f.at[i];
    const end = f.at[i + term.length - 1] + 1;
    out.push([start, end]);
    from = i + term.length;
  }
  return out;
}

/** The text cut around its first mark, with all marks inside. */
function snippet(text: string, marks: [number, number][], width = 90): Snippet["parts"] {
  const sorted = [...marks].sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const m of sorted) {
    const last = merged[merged.length - 1];
    if (last && m[0] <= last[1]) last[1] = Math.max(last[1], m[1]);
    else merged.push([m[0], m[1]]);
  }
  let start = 0;
  let end = text.length;
  if (text.length > width && merged.length) {
    start = Math.max(0, merged[0][0] - Math.floor(width / 3));
    end = Math.min(text.length, start + width);
    // Start and end at a word.
    if (start > 0) {
      const sp = text.indexOf(" ", start);
      if (sp >= 0 && sp < merged[0][0]) start = sp + 1;
    }
    if (end < text.length) {
      const sp = text.lastIndexOf(" ", end);
      if (sp > merged[0][1]) end = sp;
    }
  } else if (text.length > width) end = width;
  const parts: Snippet["parts"] = [];
  if (start > 0) parts.push({ text: "…", mark: false });
  let pos = start;
  for (const [a, b] of merged) {
    if (b <= start || a >= end) continue;
    const s = Math.max(a, start);
    const e = Math.min(b, end);
    if (s > pos) parts.push({ text: text.slice(pos, s), mark: false });
    parts.push({ text: text.slice(s, e), mark: true });
    pos = e;
  }
  if (pos < end) parts.push({ text: text.slice(pos, end), mark: false });
  if (end < text.length) parts.push({ text: "…", mark: false });
  return parts;
}

/**
 * Records of the index matching every word and phrase of `q`, best first:
 * matches in the title, at the start of a word and exact phrases rank higher.
 */
export function search(index: SearchIndex, q: SearchQuery, titleKey?: string): SearchHit[] {
  const terms = [...q.phrases, ...q.words];
  if (terms.length === 0) return [];
  const hits: SearchHit[] = [];
  for (const rec of index.records) {
    let score = 0;
    let ok = true;
    const found = new Map<IndexedField, [number, number][]>();
    for (const term of terms) {
      let best = 0;
      for (const f of rec.fields) {
        const i = f.folded.text.indexOf(term);
        if (i < 0) continue;
        let s = 1;
        if (i === 0 || /\W/.test(f.folded.text[i - 1])) s += 2;
        if (f.folded.text === term) s += 3;
        if (f.key === titleKey) s += 3;
        if (term.includes(" ")) s += 1;
        best = Math.max(best, s);
        const list = found.get(f) ?? [];
        list.push(...ranges(f.folded, term));
        found.set(f, list);
      }
      if (best === 0) {
        ok = false;
        break;
      }
      score += best;
    }
    if (!ok) continue;
    const snippets = [...found.entries()]
      .sort(([a], [b]) => Number(b.key === titleKey) - Number(a.key === titleKey))
      .map(([f, marks]) => ({ key: f.key, label: f.label, parts: snippet(f.text, marks) }));
    hits.push({ row: rec.row, score, title: rec.title, snippets });
  }
  hits.sort((a, b) => b.score - a.score || a.row - b.row);
  return hits;
}

/** Rows matching `q` (all words and phrases), for the dashboard filter. */
export function matchingRows(index: SearchIndex, q: SearchQuery): Set<number> {
  return new Set(search(index, q).map((h) => h.row));
}

/**
 * `source: [[Lessons.csv]], [[Recipes.csv]]`: every link of a setting, in
 * order (plain names separated by commas too).
 */
export function sourceList(value: string | undefined): string[] {
  const v = (value ?? "").trim();
  if (!v) return [];
  const re = /!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?]]|\[[^\]]*]\(([^)]+)\)/g;
  const links: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(v)) !== null) {
    let target = m[1] ?? m[2] ?? "";
    try {
      if (m[2]) target = decodeURI(target);
    } catch {
      // keep as written
    }
    links.push(target.trim());
  }
  if (links.length) return links;
  return v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
