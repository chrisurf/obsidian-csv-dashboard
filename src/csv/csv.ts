/**
 * RFC 4180 CSV reading and writing.
 *
 * Pure functions, no Obsidian dependency. The reader keeps everything needed
 * to write the file back the way it was found: delimiter, line ending, UTF-8
 * byte-order mark and whether the file ended with a line break.
 */

export type Newline = "\n" | "\r\n";

export interface CsvFormat {
  delimiter: string;
  newline: Newline;
  bom: boolean;
  trailingNewline: boolean;
}

export interface ParsedCsv {
  rows: string[][];
  format: CsvFormat;
}

export const DEFAULT_FORMAT: CsvFormat = {
  delimiter: ",",
  newline: "\n",
  bom: false,
  trailingNewline: true,
};

const CANDIDATES = [",", ";", "\t", "|"];

/**
 * Guesses the delimiter from the first lines: the candidate that appears
 * outside quotes most consistently (same, non-zero count on every line) wins.
 */
export function detectDelimiter(text: string): string {
  const lines = splitLogicalLines(text, 20).filter((l) => l.trim() !== "");
  if (lines.length === 0) return ",";
  let best = ",";
  let bestScore = -1;
  for (const d of CANDIDATES) {
    const counts = lines.map((l) => countOutsideQuotes(l, d));
    const first = counts[0];
    if (first === 0) continue;
    const consistent = counts.filter((c) => c === first).length;
    // Consistency dominates, the number of columns breaks ties.
    const score = consistent * 1000 + first;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

/** Splits into at most `limit` lines, keeping quoted line breaks inside. */
function splitLogicalLines(text: string, limit: number): string[] {
  const out: string[] = [];
  let quoted = false;
  let start = 0;
  for (let i = 0; i < text.length && out.length < limit; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (c === "\n" && !quoted) {
      out.push(text.slice(start, i).replace(/\r$/, ""));
      start = i + 1;
    }
  }
  if (out.length < limit && start < text.length) out.push(text.slice(start));
  return out;
}

function countOutsideQuotes(line: string, d: string): number {
  let n = 0;
  let quoted = false;
  for (const c of line) {
    if (c === '"') quoted = !quoted;
    else if (c === d && !quoted) n++;
  }
  return n;
}

/** Reads CSV text into rows of cells. */
export function parseCsv(input: string, delimiter?: string): ParsedCsv {
  let text = input;
  const bom = text.charCodeAt(0) === 0xfeff;
  if (bom) text = text.slice(1);
  const newline: Newline = /\r\n/.test(text) ? "\r\n" : "\n";
  const trailingNewline = /\r?\n$/.test(text);
  const d = delimiter ?? detectDelimiter(text);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let i = 0;
  const n = text.length;

  while (i < n) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      cell += c;
      i++;
      continue;
    }
    if (c === '"' && cell === "") {
      quoted = true;
      i++;
      continue;
    }
    if (c === d) {
      row.push(cell);
      cell = "";
      i++;
      continue;
    }
    if (c === "\r" && text[i + 1] === "\n") {
      i++;
      continue;
    }
    if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
      continue;
    }
    cell += c;
    i++;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return { rows, format: { delimiter: d, newline, bom, trailingNewline } };
}

/** Quotes a cell when it has to be quoted. */
export function quoteCell(value: string, delimiter: string): string {
  if (
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r") ||
    /^\s|\s$/.test(value)
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Writes rows back to CSV text in the given format. */
export function serializeCsv(
  rows: string[][],
  format: CsvFormat = DEFAULT_FORMAT,
  preamble: string[] = [],
): string {
  const lines = [
    ...preamble,
    ...rows.map((r) =>
      r.map((c) => quoteCell(c ?? "", format.delimiter)).join(format.delimiter),
    ),
  ];
  let out = lines.join(format.newline);
  if (format.trailingNewline && lines.length > 0) out += format.newline;
  return (format.bom ? "\ufeff" : "") + out;
}
