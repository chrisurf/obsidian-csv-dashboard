/**
 * Proposes a schema for a CSV that has none, from the header names and the
 * values. Also keeps an existing schema in step with the file's columns
 * (`reconcileSchema`) and builds/repairs the form layout (`normalizeLayout`).
 */

import {
  looksYearless,
  parseDate,
  parseYearless,
  STORAGE_DATE_FORMATS,
  STORAGE_DATETIME_FORMATS,
} from "./dates";
import { mediaKind, linkTarget, parseNumber, splitList } from "./format";
import { cleanRule } from "./conditions";
import { normalizeViews } from "../data/tableViews";
import { EMAIL_RE } from "./validate";
import {
  ALL_VISIBLE,
  ChoiceOption,
  CHOICE_COLORS,
  DatabaseSchema,
  FieldSchema,
  FieldType,
  isVirtualField,
  LayoutSection,
  TYPE_INFO,
} from "./types";

export interface DetectOptions {
  /** Default currency for detected currency columns. */
  currency?: string;
  /** Other databases in the same folder, to detect relations. */
  siblings?: { file: string; ids: string[] }[];
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");

const NAME_HINTS: [RegExp, FieldType][] = [
  [/^(e?mail|emailaddress|mailadresse|emailadresse)$/, "email"],
  [/(phone|telephone|tel|mobile|cell|telefon|handy|mobil|fax)/, "phone"],
  [/(website|homepage|webseite|url|link)$/, "url"],
  [/(photo|picture|image|avatar|logo|bild|foto|cover|thumbnail)/, "image"],
  [/(rating|stars|bewertung|sterne)$/, "rating"],
];

const CURRENCY_HINT =
  /(price|amount|revenue|total|cost|budget|salary|fee|value|preis|betrag|umsatz|summe|kosten|gehalt|wert|dealvalue)/;
const CURRENCY_SYMBOL: Record<string, string> = {
  "€": "EUR",
  $: "USD",
  "£": "GBP",
  "¥": "JPY",
  CHF: "CHF",
  EUR: "EUR",
  USD: "USD",
  GBP: "GBP",
};
const TAGS_HINT = /(tags|labels|categories|kategorien|skills|interests|schlagworte)/;
const TITLE_HINT =
  /^(name|fullname|title|subject|company|firma|titel|betreff|product|produkt|productname|companyname)$/;
const SUBTITLE_HINT =
  /(author|artist|writer|contact|format|genre|country|company|firma|email|role|position|status|category|kategorie|city|stadt|organization)/;
const ID_NAMES = new Set(["id", "key", "uuid", "nr", "no", "number", "recordid"]);

const BOOLEAN_PAIRS: [string, string][] = [
  ["true", "false"],
  ["yes", "no"],
  ["ja", "nein"],
  ["y", "n"],
  ["j", "n"],
  ["1", "0"],
  ["x", ""],
  ["wahr", "falsch"],
];

/** Detects one column. */
export function detectField(key: string, values: string[], opts: DetectOptions = {}): FieldSchema {
  const field: FieldSchema = { key, type: "text", visible: { ...ALL_VISIBLE } };
  const n = norm(key);
  const filled = values.map((v) => v.trim()).filter((v) => v !== "");
  const total = values.length;

  // ID column: by name, unique and complete.
  if (ID_NAMES.has(n) && filled.length === total && total > 0 && new Set(filled).size === total) {
    field.type = "id";
    field.readonly = true;
    // Shown in the table; the form and card don't need the key.
    field.visible = { table: true, form: false, card: false };
    return field;
  }

  // Relation: "customer_id", "Customer ID", "Customer" next to Customers.csv.
  const relation = detectRelation(key, filled, opts.siblings ?? []);
  if (relation) {
    field.type = "relation";
    field.relation = relation;
    return field;
  }

  for (const [re, type] of NAME_HINTS) {
    if (re.test(n)) {
      if (type === "image" || type === "url" || type === "email" || type === "phone") {
        field.type = type;
        return finish(field, filled);
      }
      if (type === "rating" && filled.every((v) => /^[0-5]$/.test(v))) {
        field.type = "rating";
        field.max = 5;
        return field;
      }
    }
  }

  if (filled.length === 0) return field;

  if (filled.some((v) => v.includes("\n") || v.length > 120)) {
    field.type = "longtext";
    return field;
  }

  const lower = new Set(filled.map((v) => v.toLowerCase()));
  for (const [t, f] of BOOLEAN_PAIRS) {
    if ([...lower].every((v) => v === t || v === f) && (lower.has(t) || lower.has(f))) {
      if (t === "1" && !/^(is|has|active|aktiv|done|erledigt)/.test(n) && lower.size < 2) break;
      field.type = "boolean";
      const sample = filled.find((v) => v.toLowerCase() === t);
      const sampleF = filled.find((v) => v.toLowerCase() === f);
      field.trueValue = sample ?? t;
      field.falseValue = sampleF ?? f;
      return field;
    }
  }

  if (filled.every((v) => EMAIL_RE.test(v))) {
    field.type = "email";
    return field;
  }

  const media = filled.map((v) => mediaKind(linkTarget(v)));
  if (media.every((k) => k !== null)) {
    const kinds = new Set(media);
    field.type = kinds.size === 1 && media[0] ? media[0] : "file";
    return field;
  }
  if (filled.every((v) => /^!?\[\[[^\]]+]]$/.test(v))) {
    field.type = "file";
    return field;
  }

  if (filled.every((v) => /^https?:\/\/\S+$/i.test(v))) {
    field.type = "url";
    return field;
  }

  const dateFormat = detectDateFormat(filled, STORAGE_DATETIME_FORMATS);
  if (dateFormat) {
    field.type = "datetime";
    field.dateFormat = dateFormat;
    return field;
  }
  // Dates without a year (`--12-24`, birthdays) may sit between full dates.
  const dated = filled.filter((v) => !looksYearless(v));
  const badYearless = filled.some((v) => looksYearless(v) && !parseYearless(v));
  const dFormat = badYearless
    ? null
    : dated.length === 0
      ? "YYYY-MM-DD"
      : detectDateFormat(dated, STORAGE_DATE_FORMATS);
  if (dFormat) {
    field.type = "date";
    field.dateFormat = dFormat;
    return field;
  }
  if (filled.every((v) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(v))) {
    field.type = "time";
    return field;
  }

  if (filled.every((v) => /^-?[\d.,\s]+\s?%$/.test(v))) {
    field.type = "percent";
    field.decimalSeparator = filled.some((v) => /\d,\d/.test(v) && !/\d\.\d/.test(v)) ? "," : ".";
    return field;
  }

  const currency = detectCurrency(filled);
  const number = detectNumber(filled);
  if (currency || (number && CURRENCY_HINT.test(n) && number.type !== "number")) {
    field.type = "currency";
    field.currency = currency ?? opts.currency;
    field.decimalSeparator =
      number?.sep ?? (filled.some((v) => /\d,\d{1,2}\b/.test(v)) ? "," : ".");
    field.decimals = 2;
    return field;
  }
  if (number) {
    // Leading zeros (zip codes, phone numbers) stay text.
    if (filled.some((v) => /^0\d/.test(v))) return finish(field, filled);
    field.type = number.type;
    if (number.type === "decimal") field.decimalSeparator = number.sep;
    if (CURRENCY_HINT.test(n)) {
      field.type = "currency";
      field.currency = opts.currency;
      field.decimals = 2;
      field.decimalSeparator = number.sep;
    }
    return field;
  }

  return finish(field, filled);
}

/** Text columns: maybe a phone number, a choice or a multiple choice. */
function finish(field: FieldSchema, filled: string[]): FieldSchema {
  if (field.type !== "text") return field;
  const n = norm(field.key);

  if (
    filled.length > 0 &&
    filled.every((v) => /^\+?[\d\s()\-/.]{6,}$/.test(v) && v.replace(/\D/g, "").length >= 6) &&
    filled.some((v) => /^(\+|0)/.test(v))
  ) {
    field.type = "phone";
    return field;
  }

  if (TAGS_HINT.test(n) || filled.some((v) => /,\s/.test(v) && v.length < 80)) {
    const tokens = filled.flatMap(splitList);
    const distinct = new Set(tokens);
    if (TAGS_HINT.test(n) || (tokens.length >= 6 && distinct.size <= tokens.length * 0.5)) {
      field.type = "multiselect";
      field.options = toOptions([...distinct]);
      field.allowNew = true;
      return field;
    }
  }

  const distinct = new Set(filled);
  if (
    filled.length >= 4 &&
    distinct.size <= Math.max(2, Math.min(12, Math.ceil(filled.length * 0.5))) &&
    filled.every((v) => v.length <= 40)
  ) {
    field.type = "select";
    field.options = toOptions([...distinct]);
    field.allowNew = true;
  }
  return field;
}

export function toOptions(values: string[]): ChoiceOption[] {
  return values
    .slice()
    .sort((a, b) => a.localeCompare(b))
    .map((value, i) => ({ value, color: CHOICE_COLORS[i % CHOICE_COLORS.length] }));
}

function detectDateFormat(values: string[], formats: string[]): string | null {
  for (const f of formats) {
    if (values.every((v) => parseDate(v, f) !== null)) {
      // DD/MM vs MM/DD: prefer the one where every value is valid (done
      // above); when both are, keep the first in the list (US for "/").
      return f;
    }
  }
  return null;
}

function detectCurrency(values: string[]): string | null {
  let code: string | null = null;
  for (const v of values) {
    const m =
      /^(€|\$|£|¥|CHF|EUR|USD|GBP)\s?[-\d.,\s]+$|^[-\d.,\s]+\s?(€|\$|£|¥|CHF|EUR|USD|GBP)$/.exec(v);
    if (!m) return null;
    const sym = m[1] ?? m[2];
    code = CURRENCY_SYMBOL[sym] ?? code;
  }
  return code;
}

function detectNumber(values: string[]): { type: "number" | "decimal"; sep: "." | "," } | null {
  const stripped = values.map((v) => v.replace(/[€$£¥]|CHF|EUR|USD|GBP/g, "").trim());
  if (stripped.every((v) => /^-?\d+$/.test(v))) return { type: "number", sep: "." };
  const dot = stripped.every((v) => /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(v));
  const comma = stripped.every((v) => /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(v));
  if (dot && !comma) return { type: "decimal", sep: "." };
  if (comma && !dot) return { type: "decimal", sep: "," };
  if (dot && comma) {
    // e.g. "1.250" — ambiguous; a dot with 3 decimals everywhere reads as
    // German thousands.
    const allThree = stripped.every((v) => /\.\d{3}$/.test(v));
    return { type: "decimal", sep: allThree ? "," : "." };
  }
  // Only digits, a minus, separators and spaces: "MIA10" is a code and
  // "+1 555 0110" a phone number, not numbers.
  if (stripped.every((v) => /^-?[\d.,\s']+$/.test(v) && parseNumber(v) !== null)) {
    return { type: "decimal", sep: "." };
  }
  return null;
}

/** Singular/plural-insensitive base name of a CSV file, e.g. "customer". */
export function entityName(file: string): string {
  const base = norm(file.replace(/^.*\//, "").replace(/\.csv$/i, ""));
  return base
    .replace(/(ies)$/, "y")
    .replace(/(ses|xes)$/, (m) => m.slice(0, -2))
    .replace(/s$/, "");
}

function detectRelation(
  key: string,
  filled: string[],
  siblings: { file: string; ids: string[] }[],
): FieldSchema["relation"] | null {
  const n = norm(key).replace(/(id|ids|ref|key|nr)$/, "");
  if (!n) return null;
  const base = n.replace(/(ies)$/, "y").replace(/s$/, "");
  for (const s of siblings) {
    if (entityName(s.file) !== base) continue;
    const ids = new Set(s.ids);
    const tokens = filled.flatMap(splitList);
    if (tokens.length === 0 || !tokens.every((t) => ids.has(t))) continue;
    const multiple = filled.some((v) => splitList(v).length > 1);
    return { target: s.file.replace(/^.*\//, ""), multiple: multiple || undefined };
  }
  return null;
}

/** Proposes a full schema for a CSV without one. */
export function detectSchema(
  header: string[],
  rows: string[][],
  opts: DetectOptions = {},
): DatabaseSchema {
  const sample = rows.slice(0, 2000);
  const fields = header.map((key, i) =>
    detectField(
      key,
      sample.map((r) => r[i] ?? ""),
      opts,
    ),
  );
  const schema: DatabaseSchema = { version: 1, fields, layout: { sections: [] } };
  pickSpecialFields(schema);
  schema.layout = normalizeLayout(schema).layout;
  return schema;
}

/** Chooses id, title, subtitle and image fields when they are not set. */
export function pickSpecialFields(schema: DatabaseSchema): void {
  const f = schema.fields;
  if (!schema.idField) schema.idField = f.find((x) => x.type === "id")?.key;
  if (!schema.titleField) {
    const textual = f.filter((x) => x.type === "text");
    const hinted = textual.find((x) => TITLE_HINT.test(norm(x.key)));
    const first = f.find((x) => /^(firstname|vorname|givenname)$/.test(norm(x.key)));
    schema.titleField = (
      hinted ??
      first ??
      textual[0] ??
      f.find((x) => x.type !== "id" && !isVirtualField(x))
    )?.key;
  }
  if (!schema.subtitleField) {
    schema.subtitleField = f.find(
      (x) =>
        x.key !== schema.titleField &&
        x.type !== "id" &&
        SUBTITLE_HINT.test(norm(x.key)) &&
        ["text", "select", "email", "relation"].includes(x.type),
    )?.key;
  }
  if (!schema.imageField) schema.imageField = f.find((x) => x.type === "image")?.key;
}

/**
 * Keeps a stored schema in step with the file: columns without a field are
 * detected, fields whose column is gone are dropped, the order follows the
 * file. Virtual fields (lookups) have no column and are kept as they are.
 * Returns the new schema and whether anything changed.
 */
export function reconcileSchema(
  schema: DatabaseSchema,
  header: string[],
  rows: string[][],
  opts: DetectOptions = {},
): { schema: DatabaseSchema; changed: boolean } {
  // Keep the stored order (the field list order), drop fields whose column is
  // gone and append newly found columns at the end.
  const keys0 = new Set(header);
  const kept = schema.fields.filter((f) =>
    isVirtualField(f) ? !keys0.has(f.key) : keys0.has(f.key),
  );
  const known = new Set(kept.map((f) => f.key));
  const added = header.flatMap((key, i) =>
    known.has(key)
      ? []
      : [
          detectField(
            key,
            rows.map((r) => r[i] ?? ""),
            opts,
          ),
        ],
  );
  const fields = [...kept, ...added];
  let changed = added.length > 0 || kept.length !== schema.fields.length;
  const next: DatabaseSchema = { ...schema, fields };
  const keys = new Set(header);
  for (const k of ["idField", "titleField", "subtitleField", "imageField"] as const) {
    if (next[k] && !keys.has(next[k])) {
      next[k] = undefined;
      changed = true;
    }
  }
  const layout = normalizeLayout(next);
  if (layout.changed) changed = true;
  next.layout = layout.layout;
  if (normalizeViews(next)) changed = true;
  return { schema: next, changed };
}

/**
 * Makes sure every field appears exactly once in the layout and nothing else
 * does. Missing fields are appended to the last section with their type's
 * default width. Section conditions on fields that no longer exist are dropped.
 */
export function normalizeLayout(schema: DatabaseSchema): {
  layout: DatabaseSchema["layout"];
  changed: boolean;
} {
  const keys = new Set(schema.fields.map((f) => f.key));
  const seen = new Set<string>();
  let changed = false;
  const sections: LayoutSection[] = (schema.layout?.sections ?? []).map((s) => {
    const section: LayoutSection = {
      ...s,
      items: s.items.filter((it) => {
        const ok = keys.has(it.key) && !seen.has(it.key);
        if (ok) seen.add(it.key);
        else changed = true;
        return ok;
      }),
    };
    // Conditions on fields that are gone are dropped; the section then shows.
    const rule = cleanRule(s.showWhen, keys);
    if (rule.changed) changed = true;
    if (rule.rule) section.showWhen = rule.rule;
    else delete section.showWhen;
    return section;
  });
  const missing = schema.fields.filter((f) => !seen.has(f.key));
  if (missing.length > 0) {
    changed = true;
    if (sections.length === 0) sections.push({ id: "general", title: "General", items: [] });
    const target = sections[sections.length - 1];
    for (const f of missing) target.items.push({ key: f.key, width: TYPE_INFO[f.type].width });
  }
  return { layout: { sections }, changed };
}

/** A short unique id for new layout sections. */
export function newSectionId(): string {
  return `s${Math.random().toString(36).slice(2, 8)}`;
}
