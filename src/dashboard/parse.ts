/**
 * Splits the body of a dashboard note into blocks: a table of databases,
 * widgets written as callouts, and the Markdown in between. Pure — no
 * Obsidian dependency, so it is unit tested directly.
 *
 *   | Database  | File              | Open as | Icon  |
 *   | --------- | ----------------- | ------- | ----- |
 *   | Customers | [[Customers.csv]] | card    | users |
 *
 *   > [!metric] Open tickets
 *   > - source: [[Support.csv]]
 *   > - value: count
 *   > - where: Status != Closed
 */

import { ViewMode } from "../schema/types";

export const WIDGET_TYPES = [
  "metric",
  "chart",
  "list",
  "board",
  "flow",
  "graph",
  "search",
  "progress",
  "filter",
  "segment",
  "segments",
] as const;
export type WidgetType = (typeof WIDGET_TYPES)[number];

export interface DatabaseEntry {
  /** Display name of the tile. */
  name: string;
  /** Link target as written, e.g. "Customers.csv" or "CRM/Customers". */
  target: string;
  openAs?: ViewMode;
  /** Lucide icon name. */
  icon?: string;
  /** Name (or id) of a segment (saved view) the tile opens and counts ("Saved view" or "Segment" column). */
  view?: string;
}

export interface DatabasesBlock {
  kind: "databases";
  rows: DatabaseEntry[];
}

export interface WidgetBlock {
  kind: "widget";
  /** One of WIDGET_TYPES, or the unknown type as written. */
  type: string;
  title: string;
  /** Settings by lower-case key; values as written (wikilinks kept). */
  props: Record<string, string>;
  /** Set when the widget cannot be shown (e.g. an unknown type). */
  error?: string;
}

export interface MarkdownBlock {
  kind: "markdown";
  text: string;
}

export type DashboardBlock = DatabasesBlock | WidgetBlock | MarkdownBlock;

export function isWidgetType(type: string): type is WidgetType {
  return (WIDGET_TYPES as readonly string[]).includes(type);
}

/** The note without its YAML frontmatter. */
export function stripFrontmatter(text: string): string {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const m = /^---\r?\n(?:[\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$)/.exec(clean);
  return m ? clean.slice(m[0].length) : clean;
}

const CALLOUT_RE = /^\s*>\s*\[!([\w-]+)\][+-]?\s*(.*)$/;

/** Splits the note body (frontmatter removed) into dashboard blocks. */
export function parseDashboard(body: string): DashboardBlock[] {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const blocks: DashboardBlock[] = [];
  let markdown: string[] = [];
  let fence: string | null = null;

  const flush = () => {
    const text = markdown
      .join("\n")
      .replace(/^\s*\n/, "")
      .trimEnd();
    if (text.trim() !== "") blocks.push({ kind: "markdown", text });
    markdown = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Code fences are Markdown, whatever they contain.
    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      markdown.push(line);
      if (fenceMatch && fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length)
        fence = null;
      i++;
      continue;
    }
    if (fenceMatch) {
      fence = fenceMatch[1];
      markdown.push(line);
      i++;
      continue;
    }

    // Tables
    if (isTableLine(line) && i + 1 < lines.length && isSeparatorLine(lines[i + 1])) {
      let end = i + 2;
      while (end < lines.length && isTableLine(lines[end])) end++;
      const rows = parseDatabaseTable(lines.slice(i, end));
      if (rows) {
        flush();
        blocks.push({ kind: "databases", rows });
      } else {
        markdown.push(...lines.slice(i, end));
      }
      i = end;
      continue;
    }

    // Callouts
    const callout = CALLOUT_RE.exec(line);
    if (callout) {
      let end = i + 1;
      // A callout ends at the first line outside the quote, or where the
      // next callout starts (widgets are often written without blank lines).
      while (end < lines.length && /^\s*>/.test(lines[end]) && !CALLOUT_RE.test(lines[end])) end++;
      const bodyLines = lines.slice(i + 1, end).map((l) => l.replace(/^\s*>\s?/, ""));
      const widget = parseWidget(callout[1], callout[2], bodyLines);
      if (widget) {
        flush();
        blocks.push(widget);
      } else {
        markdown.push(...lines.slice(i, end));
      }
      i = end;
      continue;
    }

    markdown.push(line);
    i++;
  }
  flush();
  return blocks;
}

// --- Widgets -----------------------------------------------------------------

const PROP_RE = /^\s*(?:[-*+]\s+)?([A-Za-z][\w -]*?)\s*:\s*(.*)$/;

/** A widget from a callout, or null when the callout is an ordinary one. */
function parseWidget(rawType: string, rawTitle: string, body: string[]): WidgetBlock | null {
  const type = rawType.toLowerCase();
  const props: Record<string, string> = {};
  let allProps = true;
  for (const l of body) {
    if (l.trim() === "") continue;
    const m = PROP_RE.exec(l);
    if (!m) {
      allProps = false;
      continue;
    }
    props[m[1].trim().toLowerCase()] = m[2].trim();
  }
  const title = rawTitle.trim();
  if (isWidgetType(type)) return { kind: "widget", type, title, props };
  // Something that looks like a widget (settings with a source) but has a
  // type we do not know: show it as an error instead of a stray callout.
  if (allProps && props.source !== undefined) {
    return { kind: "widget", type, title, props, error: `Unknown widget type “${rawType}”` };
  }
  return null;
}

// --- Tables ------------------------------------------------------------------

function isTableLine(line: string): boolean {
  return /^\s*\|.*\|\s*$/.test(line);
}

function isSeparatorLine(line: string): boolean {
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
}

/** Cells of a table row; `\|` (used inside wikilinks) does not split. */
export function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (c === "|") {
      cells.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

export interface LinkInfo {
  target: string;
  alias?: string;
}

/** The first wikilink or Markdown link in a cell. */
export function cellLink(cell: string): LinkInfo | null {
  const wiki = /!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?]]/.exec(cell);
  if (wiki) return { target: wiki[1].trim(), alias: wiki[2]?.trim() || undefined };
  const md = /\[([^\]]*)]\(([^)]+)\)/.exec(cell);
  if (md && !/^[a-z]+:\/\//i.test(md[2])) {
    let target = md[2].trim().replace(/^<|>$/g, "");
    try {
      target = decodeURI(target);
    } catch {
      // keep as written
    }
    return { target, alias: md[1].trim() || undefined };
  }
  return null;
}

/** "Customers.csv" / "folder/Customers" → "Customers". */
export function baseName(target: string): string {
  const name = target.split("/").pop() ?? target;
  return name.replace(/\.csv$/i, "");
}

function headerRole(cell: string): "name" | "file" | "open" | "icon" | "view" | null {
  const h = cell.toLowerCase().replace(/[*_`]/g, "").trim();
  if (/icon|symbol/.test(h)) return "icon";
  // Before "open": "Saved view" would otherwise read as "Open as".
  if (/saved\s*view|gespeicherte\s*ansicht|segment/.test(h)) return "view";
  if (/open|view|ansicht|mode/.test(h)) return "open";
  if (/file|source|csv|link|path|datei|quelle/.test(h)) return "file";
  if (/database|name|title|table|datenbank|titel/.test(h)) return "name";
  return null;
}

export function parseOpenAs(value: string): ViewMode | undefined {
  const v = value.toLowerCase().replace(/[*_`]/g, "").trim();
  if (/^cards?$|^karten?$/.test(v)) return "card";
  if (/^table$|^tabelle$|^list$/.test(v)) return "table";
  if (/^form$|^formular$/.test(v)) return "form";
  return undefined;
}

function cleanIcon(value: string): string | undefined {
  const v = value.replace(/[`:]/g, "").trim().toLowerCase();
  return /^[a-z0-9-]+$/.test(v) ? v : undefined;
}

function isCsvTarget(target: string): boolean {
  return /\.csv$/i.test(target);
}

/** Rows of a table that lists databases, or null for any other table. */
function parseDatabaseTable(lines: string[]): DatabaseEntry[] | null {
  const header = splitRow(lines[0]);
  const body = lines.slice(2).map(splitRow);
  const roles = header.map(headerRole);
  const col = (role: string) => roles.indexOf(role as never);
  const fileCol = col("file");
  const nameCol = col("name");
  const openCol = col("open");
  const iconCol = col("icon");
  const viewCol = col("view");

  const anyCsv = body.some((cells) => cells.some((c) => isCsvTarget(cellLink(c)?.target ?? "")));
  // A table counts when it links a CSV file, or when its header says it lists
  // files and its rows hold links.
  const linked = body.some((cells) => cells.some((c) => cellLink(c)));
  if (!anyCsv && !(fileCol >= 0 && linked)) return null;

  const rows: DatabaseEntry[] = [];
  for (const cells of body) {
    let link: LinkInfo | null = fileCol >= 0 ? cellLink(cells[fileCol] ?? "") : null;
    if (!link) {
      const csv = cells.map(cellLink).find((l) => l && isCsvTarget(l.target));
      link = csv ?? cells.map(cellLink).find((l) => l !== null) ?? null;
    }
    if (!link) continue;
    const nameCell = nameCol >= 0 && nameCol !== fileCol ? (cells[nameCol] ?? "") : "";
    const nameLink = cellLink(nameCell);
    const name =
      (nameLink
        ? (nameLink.alias ?? baseName(nameLink.target))
        : nameCell.replace(/[*_`]/g, "").trim()) ||
      link.alias ||
      baseName(link.target);
    const entry: DatabaseEntry = { name, target: link.target };
    const openAs = openCol >= 0 ? parseOpenAs(cells[openCol] ?? "") : undefined;
    if (openAs) entry.openAs = openAs;
    const icon = iconCol >= 0 ? cleanIcon(cells[iconCol] ?? "") : undefined;
    if (icon) entry.icon = icon;
    const view = viewCol >= 0 ? (cells[viewCol] ?? "").replace(/[*_`]/g, "").trim() : "";
    if (view) entry.view = view;
    rows.push(entry);
  }
  return rows.length > 0 ? rows : null;
}

/** "[[Customers.csv|Kunden]]" → "Customers.csv"; plain text is returned trimmed. */
export function linkText(value: string): string {
  return cellLink(value)?.target ?? value.trim();
}
