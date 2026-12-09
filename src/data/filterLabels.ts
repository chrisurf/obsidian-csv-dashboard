/**
 * Words for filters in the UI: which operators a field offers, and the short
 * text of a condition on a chip ("Status: Read, Reading", "Pages > 300").
 * Pure — no Obsidian.
 */

import { formatDate, parseDate } from "../schema/dates";
import { displayValue, FormatContext } from "../schema/format";
import {
  FieldSchema,
  fieldLabel,
  FilterCondition,
  FilterNode,
  FilterOp,
  NUMERIC_TYPES,
} from "../schema/types";
import { isGroup } from "./filter";

/** How a field is filtered in the UI. */
export type FilterKind = "choice" | "number" | "date" | "time" | "text";

export function filterKind(f: FieldSchema): FilterKind {
  if (["select", "multiselect", "boolean", "relation"].includes(f.type)) return "choice";
  if (NUMERIC_TYPES.includes(f.type)) return "number";
  if (f.type === "date" || f.type === "datetime") return "date";
  if (f.type === "time") return "time";
  return "text";
}

export interface OperatorChoice {
  op: FilterOp;
  label: string;
}

const EMPTY_OPS: OperatorChoice[] = [
  { op: "empty", label: "is empty" },
  { op: "not empty", label: "is not empty" },
];

/** The operators offered for a field, the default first. */
export function operatorsFor(f: FieldSchema): OperatorChoice[] {
  const multi = f.type === "multiselect" || (f.type === "relation" && !!f.relation?.multiple);
  switch (filterKind(f)) {
    case "choice":
      return [
        { op: "any of", label: multi ? "has any of" : "is any of" },
        ...(multi ? [{ op: "all of" as FilterOp, label: "has all of" }] : []),
        { op: "none of", label: multi ? "has none of" : "is none of" },
        ...EMPTY_OPS,
      ];
    case "number":
      return [
        { op: "=", label: "=" },
        { op: "!=", label: "≠" },
        { op: ">", label: ">" },
        { op: "<", label: "<" },
        { op: ">=", label: "≥" },
        { op: "<=", label: "≤" },
        ...EMPTY_OPS,
      ];
    case "date":
      return [
        { op: "in", label: "is within" },
        { op: "not in", label: "is not within" },
        ...(f.type === "date" ? [{ op: "=" as FilterOp, label: "is on" }] : []),
        { op: "<", label: "is before" },
        { op: ">", label: "is after" },
        { op: "<=", label: "is on or before" },
        { op: ">=", label: "is on or after" },
        { op: "anniversary in", label: "anniversary within" },
        ...EMPTY_OPS,
      ];
    case "time":
      return [
        { op: "=", label: "is at" },
        { op: "<", label: "is before" },
        { op: ">", label: "is after" },
        ...EMPTY_OPS,
      ];
    default:
      return [
        { op: "contains", label: "contains" },
        { op: "not contains", label: "does not contain" },
        { op: "=", label: "is" },
        { op: "!=", label: "is not" },
        ...EMPTY_OPS,
      ];
  }
}

/** Words for operators a field doesn't offer in its picker (from `where` text). */
const FALLBACK_LABELS: Partial<Record<FilterOp, string>> = {
  "=": "is",
  "!=": "is not",
  contains: "contains",
  "not contains": "does not contain",
};

/** A value of a condition as the user reads it. */
function valueText(
  v: string,
  f: FieldSchema,
  fmt: FormatContext,
  title?: (id: string) => string | undefined,
): string {
  if (v === "") return "(empty)";
  if (f.type === "relation") return title?.(v) ?? v;
  if (f.type === "boolean")
    return /^(yes|true)$/i.test(v) ? "Yes" : /^(no|false)$/i.test(v) ? "No" : v;
  if (f.type === "date" || f.type === "datetime") {
    const p = parseDate(v, "YYYY-MM-DD");
    if (p) return formatDate(p, fmt.dateDisplay, f.locale || fmt.locale);
  }
  return displayValue(v, f, fmt) || v;
}

/** Short text of a condition, e.g. "Status: Read, Reading" or "Pages > 300". */
export function describeCondition(
  c: FilterCondition,
  f: FieldSchema,
  fmt: FormatContext,
  title?: (id: string) => string | undefined,
): string {
  const name = fieldLabel(f);
  const one = valueText(c.value ?? "", f, fmt, title);
  const list = (c.values ?? []).map((v) => valueText(v, f, fmt, title)).join(", ");
  const label = operatorsFor(f).find((o) => o.op === c.op)?.label ?? FALLBACK_LABELS[c.op] ?? c.op;
  switch (c.op) {
    case "any of":
      return `${name}: ${list}`;
    case "none of":
      return `${name}: not ${list}`;
    case "all of":
      return `${name}: all of ${list}`;
    case "empty":
      return `${name} is empty`;
    case "not empty":
      return `${name} is not empty`;
    case "in":
      return `${name}: ${c.value ?? ""}`;
    case "not in":
      return `${name}: not ${c.value ?? ""}`;
    case "anniversary in":
      return `${name}: anniversary ${c.value ?? ""}`;
    case "contains":
    case "not contains":
      return `${name} ${label} “${c.value ?? ""}”`;
    default:
      return `${name} ${label} ${one}`;
  }
}

/** Text of a whole filter, groups in brackets. */
export function describeFilter(
  node: FilterNode,
  field: (key: string) => FieldSchema | undefined,
  fmt: FormatContext,
  title?: (f: FieldSchema, id: string) => string | undefined,
): string {
  if (!isGroup(node)) {
    const f = field(node.key);
    return f ? describeCondition(node, f, fmt, (id) => title?.(f, id)) : node.key;
  }
  const parts = node.items.map((n) => {
    const t = describeFilter(n, field, fmt, title);
    return isGroup(n) && n.items.length > 1 ? `(${t})` : t;
  });
  return parts.join(node.join === "or" ? " or " : " and ");
}
