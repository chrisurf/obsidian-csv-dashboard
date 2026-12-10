/**
 * Turning stored CSV values into something readable and back.
 * Pure helpers shared by table, form, card and dashboard.
 */

import {
  dateSortKey,
  DateParts,
  formatDate,
  formatYearless,
  parseDate,
  parseYearless,
  today,
  withoutYear,
} from "./dates";
import { FieldSchema } from "./types";

export interface FormatContext {
  /** Locale used when a field has none, e.g. "de-DE". */
  locale: string;
  /** Currency used when a currency field has none, e.g. "EUR". */
  currency: string;
  /** Display format for dates when a field has none. */
  dateDisplay: string;
  /**
   * Name of a linked record (relation fields store only its ID), when the
   * linked database is at hand. Lets search find "Bloom" in a collaboration.
   */
  relationTitle?: (field: FieldSchema, id: string) => string | undefined;
}

export const DEFAULT_CONTEXT: FormatContext = {
  locale: "en-US",
  currency: "USD",
  dateDisplay: "D MMM YYYY",
};

// --- Numbers ---------------------------------------------------------------

/**
 * Reads a number as written in the file. `sep` is the decimal separator; the
 * other of "." and "," is treated as a thousands separator. Currency symbols,
 * percent signs and spaces are ignored.
 */
export function parseNumber(raw: string, sep: "." | "," = "."): number | null {
  let s = raw.trim();
  if (s === "") return null;
  s = s.replace(/[\s\u00a0\u202f%]/g, "").replace(/[^\d.,+-]/g, "");
  if (s === "" || s === "-" || s === "+") return null;
  if (sep === ",") s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Writes a number the way the field stores it (no grouping). */
export function storeNumber(n: number, field: FieldSchema): string {
  let s: string;
  if (field.type === "number" || field.type === "rating") s = String(Math.round(n));
  else if (field.decimals !== undefined) s = n.toFixed(field.decimals);
  else s = String(n);
  return field.decimalSeparator === "," ? s.replace(".", ",") : s;
}

export function fieldNumber(raw: string, field: FieldSchema): number | null {
  return parseNumber(raw, field.decimalSeparator ?? ".");
}

// --- Dates -----------------------------------------------------------------

export function storageDateFormat(field: FieldSchema): string {
  if (field.dateFormat) return field.dateFormat;
  if (field.type === "datetime") return "YYYY-MM-DD HH:mm";
  if (field.type === "time") return "HH:mm";
  return "YYYY-MM-DD";
}

/**
 * The date of a stored value. Date fields also take a date without a year,
 * `--MM-DD` (a birthday: `--12-24`), whatever their storage format.
 */
export function fieldDate(raw: string, field: FieldSchema): DateParts | null {
  if (!raw.trim()) return null;
  if (field.type === "date" && raw.trim().startsWith("--")) return parseYearless(raw);
  return parseDate(raw, storageDateFormat(field));
}

export function storeDate(p: DateParts, field: FieldSchema): string {
  if (p.noYear && field.type === "date") return formatYearless(p);
  return formatDate(p, storageDateFormat(field));
}

function displayDateFormat(field: FieldSchema, ctx: FormatContext): string {
  if (field.displayFormat) return field.displayFormat;
  if (field.type === "time") return "HH:mm";
  if (field.type === "datetime") return `${ctx.dateDisplay} HH:mm`;
  return ctx.dateDisplay;
}

// --- Lists -----------------------------------------------------------------

/** Values of a multiple choice or to-many relation cell. */
export function splitList(raw: string): string[] {
  return raw
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter((s) => s !== "");
}

export function joinList(values: string[]): string {
  return values.join(", ");
}

// --- Booleans --------------------------------------------------------------

const TRUE_WORDS = ["true", "yes", "y", "1", "ja", "j", "x", "✓", "wahr", "oui", "si", "sí"];
const FALSE_WORDS = ["false", "no", "n", "0", "nein", "", "falsch", "non"];

export function fieldBoolean(raw: string, field: FieldSchema): boolean | null {
  const v = raw.trim().toLowerCase();
  if (field.trueValue !== undefined && v === field.trueValue.toLowerCase()) return true;
  if (field.falseValue !== undefined && v === field.falseValue.toLowerCase()) return false;
  if (TRUE_WORDS.includes(v)) return true;
  if (FALSE_WORDS.includes(v)) return false;
  return null;
}

export function storeBoolean(b: boolean, field: FieldSchema): string {
  return b ? (field.trueValue ?? "true") : (field.falseValue ?? "false");
}

// --- Links and media -------------------------------------------------------

/** The link target of `[[x]]`, `![[x|alias]]`, `[x](y)` or a bare path/URL. */
export function linkTarget(raw: string): string {
  const v = raw.trim();
  const wiki = /^!?\[\[([^\]|#]+)(?:[#|][^\]]*)?]]$/.exec(v);
  if (wiki) return wiki[1].trim();
  const md = /^!?\[[^\]]*]\(([^)]+)\)$/.exec(v);
  if (md) return decodeURI(md[1].trim());
  return v;
}

/**
 * True when a text value holds Markdown worth rendering: wikilinks
 * (`[[Note]]`, `![[image.png]]`), Markdown links (`[label](target)`), bare
 * web addresses, **bold**, _italic_, ==highlights==, `code` or #tags.
 * Plain text stays plain (and fast).
 */
export function hasInlineMarkdown(v: string): boolean {
  return (
    /\[\[[^\]\n]+\]\]/.test(v) ||
    /\[[^\]\n]*\]\([^)\s]+\)/.test(v) ||
    /(^|\s)https?:\/\/\S/i.test(v) ||
    /\*\*[^*\n]+\*\*|__[^_\n]+__|==[^=\n]+==|`[^`\n]+`/.test(v) ||
    /(^|\s)_[^_\s][^_\n]*_(?=\s|$|[.,;:!?])/.test(v) ||
    /(^|\s)\*[^*\s][^*\n]*\*(?=\s|$|[.,;:!?])/.test(v) ||
    /(^|\s)#[\p{L}_][\p{L}\p{N}_/-]*/u.test(v)
  );
}

export function isUrl(v: string): boolean {
  return /^https?:\/\//i.test(v.trim());
}

const MEDIA_EXT: Record<string, "image" | "audio" | "video"> = {};
for (const e of ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif", "heic"])
  MEDIA_EXT[e] = "image";
for (const e of ["mp3", "wav", "m4a", "ogg", "flac", "aac", "opus", "webm_audio"])
  MEDIA_EXT[e] = "audio";
for (const e of ["mp4", "webm", "mov", "mkv", "ogv", "m4v"]) MEDIA_EXT[e] = "video";

export function mediaKind(path: string): "image" | "audio" | "video" | null {
  const clean = path.split(/[?#]/)[0];
  const ext = clean.slice(clean.lastIndexOf(".") + 1).toLowerCase();
  return MEDIA_EXT[ext] ?? null;
}

// --- Display ---------------------------------------------------------------

/** Plain text shown for a value in the table, the card and widgets. */
export function displayValue(raw: string, field: FieldSchema, ctx: FormatContext): string {
  if (raw === undefined || raw === null) return "";
  const v = String(raw);
  if (v.trim() === "") return "";
  const locale = field.locale || ctx.locale;
  switch (field.type) {
    case "number": {
      const n = fieldNumber(v, field);
      return n === null ? v : new Intl.NumberFormat(locale).format(n);
    }
    case "decimal": {
      const n = fieldNumber(v, field);
      if (n === null) return v;
      return new Intl.NumberFormat(locale, {
        minimumFractionDigits: field.decimals,
        maximumFractionDigits: field.decimals ?? 6,
      }).format(n);
    }
    case "currency": {
      const n = fieldNumber(v, field);
      if (n === null) return v;
      return formatCurrency(n, field, ctx);
    }
    case "percent": {
      const n = fieldNumber(v, field);
      if (n === null) return v;
      return (
        new Intl.NumberFormat(locale, {
          maximumFractionDigits: field.decimals ?? 2,
          minimumFractionDigits: field.decimals,
        }).format(n) + " %"
      );
    }
    case "boolean": {
      const b = fieldBoolean(v, field);
      return b === null ? v : b ? "Yes" : "No";
    }
    case "date":
    case "datetime":
    case "time": {
      const p = fieldDate(v, field);
      if (!p) return v;
      const format = displayDateFormat(field, ctx);
      return formatDate(p, p.noYear ? withoutYear(format) : format, locale);
    }
    case "rating": {
      const n = fieldNumber(v, field) ?? 0;
      const max = field.max ?? 5;
      const r = Math.max(0, Math.min(max, Math.round(n)));
      return "★".repeat(r) + "☆".repeat(max - r);
    }
    case "multiselect":
      return splitList(v).join(", ");
    case "image":
    case "audio":
    case "video":
    case "file":
      return linkTarget(v);
    default:
      return v;
  }
}

export function formatCurrency(n: number, field: FieldSchema, ctx: FormatContext): string {
  const locale = field.locale || ctx.locale;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: field.currency || ctx.currency,
      minimumFractionDigits: field.decimals,
      maximumFractionDigits: field.decimals ?? 2,
    }).format(n);
  } catch {
    return `${n.toFixed(field.decimals ?? 2)} ${field.currency ?? ""}`.trim();
  }
}

/** A value that sorts correctly: numbers, dates and text. */
export function sortValue(raw: string, field: FieldSchema): number | string {
  if (!raw || raw.trim() === "") return "";
  switch (field.type) {
    case "number":
    case "decimal":
    case "currency":
    case "percent":
    case "rating": {
      const n = fieldNumber(raw, field);
      return n === null ? raw.toLowerCase() : n;
    }
    case "date":
    case "datetime":
    case "time": {
      const p = fieldDate(raw, field);
      return p ? dateSortKey(p) : raw;
    }
    case "boolean":
      return fieldBoolean(raw, field) ? 1 : 0;
    case "select":
    case "multiselect":
      return choiceSortValue(field.type === "multiselect" ? (splitList(raw)[0] ?? "") : raw, field);
    default:
      return raw.toLowerCase();
  }
}

/**
 * Choices sort in the order of their options (“High, Medium, Low”, chapters
 * as listed); values that aren't options come after them, alphabetically.
 */
function choiceSortValue(raw: string, field: FieldSchema): string {
  const v = raw.trim();
  if (!v) return "";
  const options = field.options ?? [];
  const at = options.findIndex((o) => normalizeText(o.value) === normalizeText(v));
  const pad = (n: number) => String(n).padStart(5, "0");
  return at >= 0 ? pad(at) : `${pad(options.length)} ${v.toLowerCase()}`;
}

export function compareValues(a: number | string, b: number | string): number {
  if (a === "" && b !== "") return 1;
  if (b === "" && a !== "") return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

/** The stored value of "today" / "now" defaults, else the default as is. */
export function resolveDefault(field: FieldSchema): string {
  const d = field.default ?? "";
  if (d === "") return "";
  const lower = d.trim().toLowerCase();
  if ((lower === "today" || lower === "now") && ["date", "datetime", "time"].includes(field.type)) {
    return storeDate(today(), field);
  }
  return d;
}

/** Lowercase text without accents, for searching. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
