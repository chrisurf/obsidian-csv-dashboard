/**
 * Conditional form sections: a section shows only when its rule holds for
 * the record, e.g. "Loan" only when Status is "Lent out". Pure — evaluating,
 * describing, cleaning and renaming rules. Values in hidden sections are
 * never touched; they are only not shown and not validated.
 */

import { fieldBoolean, fieldNumber, normalizeText, splitList } from "./format";
import {
  CONDITION_OPS,
  ConditionOp,
  DatabaseSchema,
  FieldSchema,
  fieldLabel,
  LayoutSection,
  SectionCondition,
  SectionRule,
} from "./types";

export const OP_LABELS: Record<ConditionOp, string> = {
  is: "is",
  "is-not": "is not",
  "any-of": "is any of",
  contains: "contains",
  "not-contains": "does not contain",
  empty: "is empty",
  "not-empty": "is not empty",
  checked: "is checked",
  "not-checked": "is not checked",
};

/** Operators that need no value. */
export const VALUELESS_OPS: ConditionOp[] = ["empty", "not-empty", "checked", "not-checked"];

/** Operators that take several values. */
export const MULTI_VALUE_OPS: ConditionOp[] = ["any-of"];

/** Fields holding a list of values (tags, several linked records). */
export function isListField(field: FieldSchema): boolean {
  return field.type === "multiselect" || (field.type === "relation" && !!field.relation?.multiple);
}

/** The operators that make sense for a field, most useful first. */
export function operatorsFor(field: FieldSchema): ConditionOp[] {
  if (field.type === "boolean") return ["checked", "not-checked"];
  if (isListField(field)) return ["contains", "not-contains", "any-of", "empty", "not-empty"];
  if (field.type === "select") return ["is", "is-not", "any-of", "empty", "not-empty"];
  return ["is", "is-not", "any-of", "contains", "not-contains", "empty", "not-empty"];
}

function sameValue(raw: string, wanted: string, field: FieldSchema): boolean {
  if (field.type === "boolean") {
    const a = fieldBoolean(raw, field);
    const b = fieldBoolean(wanted, field);
    if (a !== null && b !== null) return a === b;
  }
  if (["number", "decimal", "currency", "percent", "rating"].includes(field.type)) {
    const a = fieldNumber(raw, field);
    const b = fieldNumber(wanted, field);
    if (a !== null && b !== null) return a === b;
  }
  return normalizeText(raw.trim()) === normalizeText(wanted.trim());
}

/** Whether one condition holds for a stored value. */
export function conditionHolds(c: SectionCondition, field: FieldSchema, raw: string): boolean {
  const value = raw ?? "";
  const wanted = (c.values ?? []).filter((v) => v.trim() !== "");
  const list = isListField(field);
  const items = list ? splitList(value) : [value];
  const empty = list ? items.length === 0 : value.trim() === "";
  const anyEqual = () => items.some((it) => wanted.some((w) => sameValue(it, w, field)));
  const anyContains = () =>
    list ? anyEqual() : wanted.some((w) => normalizeText(value).includes(normalizeText(w.trim())));

  switch (c.op) {
    case "empty":
      return empty;
    case "not-empty":
      return !empty;
    case "checked":
      return fieldBoolean(value, field) === true;
    case "not-checked":
      return fieldBoolean(value, field) !== true;
    default:
      break;
  }
  // A condition without a value is not finished yet: it does not hide anything.
  if (wanted.length === 0) return true;
  switch (c.op) {
    case "is":
    case "any-of":
      return anyEqual();
    case "is-not":
      return !anyEqual();
    case "contains":
      return anyContains();
    case "not-contains":
      return !anyContains();
    default:
      return true;
  }
}

/**
 * Whether a rule holds. `valueOf` gives the stored value of a field.
 * Conditions on unknown fields are ignored, so a broken rule never hides a
 * section.
 */
export function ruleHolds(
  rule: SectionRule | undefined,
  fields: FieldSchema[],
  valueOf: (key: string) => string,
): boolean {
  if (!rule || !Array.isArray(rule.conditions)) return true;
  const results: boolean[] = [];
  for (const c of rule.conditions) {
    const field = fields.find((f) => f.key === c.field);
    if (!field || !CONDITION_OPS.includes(c.op)) continue;
    results.push(conditionHolds(c, field, valueOf(c.field)));
  }
  if (results.length === 0) return true;
  return rule.match === "any" ? results.some(Boolean) : results.every(Boolean);
}

export function sectionVisible(
  section: LayoutSection,
  schema: DatabaseSchema,
  valueOf: (key: string) => string,
): boolean {
  return ruleHolds(section.showWhen, schema.fields, valueOf);
}

/** Keys of the fields in sections that are hidden for this record. */
export function hiddenFieldKeys(
  schema: DatabaseSchema,
  valueOf: (key: string) => string,
): Set<string> {
  const out = new Set<string>();
  for (const s of schema.layout.sections) {
    if (!sectionVisible(s, schema, valueOf)) s.items.forEach((it) => out.add(it.key));
  }
  return out;
}

/** "Status is Lent out", "Format is any of Hardcover or Paperback and Signed is checked". */
export function describeRule(rule: SectionRule, fields: FieldSchema[]): string {
  const parts = rule.conditions.map((c) => {
    const field = fields.find((f) => f.key === c.field);
    const name = field ? fieldLabel(field) : c.field;
    const op = OP_LABELS[c.op] ?? c.op;
    if (VALUELESS_OPS.includes(c.op)) return `${name} ${op}`;
    const values = (c.values ?? []).filter((v) => v.trim() !== "");
    if (values.length === 0) return `${name} ${op} …`;
    const last = values[values.length - 1];
    const shown = values.length > 1 ? `${values.slice(0, -1).join(", ")} or ${last}` : last;
    return `${name} ${op} ${shown}`;
  });
  return parts.join(rule.match === "any" ? " or " : " and ");
}

/**
 * Drops conditions whose field is gone or that are malformed. Returns the
 * cleaned rule (undefined when nothing is left) and whether it changed.
 */
export function cleanRule(
  rule: SectionRule | undefined,
  keys: Set<string>,
): { rule: SectionRule | undefined; changed: boolean } {
  if (rule === undefined) return { rule: undefined, changed: false };
  // The rule comes from the file and may have been edited by hand.
  const raw: unknown = rule;
  const list: unknown = (raw as { conditions?: unknown } | null)?.conditions;
  if (!Array.isArray(list)) return { rule: undefined, changed: true };
  const items: unknown[] = list;
  const conditions = items.filter((x): x is SectionCondition => {
    const c = x as Partial<SectionCondition> | null;
    return (
      !!c &&
      typeof c.field === "string" &&
      keys.has(c.field) &&
      CONDITION_OPS.includes(c.op as ConditionOp) &&
      (c.values === undefined ||
        (Array.isArray(c.values) && c.values.every((v) => typeof v === "string")))
    );
  });
  if (conditions.length === 0) return { rule: undefined, changed: true };
  const changed = conditions.length !== items.length;
  return { rule: changed ? { ...rule, conditions } : rule, changed };
}

/** Follows a renamed field in every section rule. */
export function renameInRules(sections: LayoutSection[], from: string, to: string): void {
  for (const s of sections) {
    for (const c of s.showWhen?.conditions ?? []) if (c.field === from) c.field = to;
  }
}
