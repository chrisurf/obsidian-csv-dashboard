/**
 * Field validation. Returns a short, human message or null when the value is
 * fine. Empty values only fail when the field is required.
 */

import { looksYearless } from "./dates";
import { fieldBoolean, fieldDate, fieldNumber, splitList } from "./format";
import { FieldSchema, fieldLabel } from "./types";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const URL_RE = /^(https?:\/\/|www\.)[^\s]+$/i;
/** Lenient: optional +, digits and common separators, 5–20 digits in total. */
export const PHONE_RE = /^\+?[\d\s()\-/.]+$/;

export interface UniqueContext {
  /** All values of this column. */
  column: string[];
  /** Row of the value being checked (excluded from the uniqueness check). */
  row: number;
}

export function validateValue(
  raw: string,
  field: FieldSchema,
  unique?: UniqueContext,
): string | null {
  const value = raw ?? "";
  const empty = value.trim() === "";
  if (empty) {
    return field.required ? `${fieldLabel(field)} is required.` : null;
  }

  const typeError = validateType(value, field);
  if (typeError) return typeError;

  const rangeError = validateRange(value, field);
  if (rangeError) return rangeError;

  if (field.pattern) {
    try {
      if (!new RegExp(field.pattern).test(value)) {
        return field.patternMessage || `Doesn't match the expected format.`;
      }
    } catch {
      // An invalid pattern is reported in the field editor, not here.
    }
  }

  if ((field.unique || field.type === "id") && unique) {
    const needle = value.trim();
    const clash = unique.column.some((v, i) => i !== unique.row && (v ?? "").trim() === needle);
    if (clash) return `“${needle}” is already used by another record.`;
  }
  return null;
}

function validateType(value: string, field: FieldSchema): string | null {
  switch (field.type) {
    case "number":
    case "rating": {
      const n = fieldNumber(value, field);
      if (n === null || !Number.isInteger(n)) return "Enter a whole number.";
      return null;
    }
    case "decimal":
    case "percent":
      return fieldNumber(value, field) === null ? "Enter a number." : null;
    case "currency":
      return fieldNumber(value, field) === null ? "Enter an amount, e.g. 1250.00." : null;
    case "date":
    case "datetime":
    case "time":
      if (fieldDate(value, field)) return null;
      if (field.type === "date" && looksYearless(value))
        return "Enter a valid day and month, e.g. --12-24 for 24 December.";
      return `Enter a valid ${field.type === "time" ? "time" : "date"}.`;
    case "email":
      return EMAIL_RE.test(value.trim())
        ? null
        : "Enter a valid email address, e.g. name@example.com.";
    case "url":
      return URL_RE.test(value.trim()) ? null : "Enter a web address starting with https://.";
    case "phone": {
      const digits = value.replace(/\D/g, "").length;
      if (!PHONE_RE.test(value.trim()) || digits < 5 || digits > 20) {
        return "Enter a valid phone number, e.g. +1 555 0100.";
      }
      return null;
    }
    case "boolean":
      return fieldBoolean(value, field) === null ? "Choose yes or no." : null;
    case "select":
      return choiceError([value.trim()], field);
    case "multiselect":
      return choiceError(splitList(value), field);
    default:
      return null;
  }
}

function choiceError(values: string[], field: FieldSchema): string | null {
  if (field.allowNew !== false || !field.options?.length) return null;
  const allowed = new Set(field.options.map((o) => o.value));
  const bad = values.find((v) => !allowed.has(v));
  return bad ? `“${bad}” is not one of the choices.` : null;
}

function validateRange(value: string, field: FieldSchema): string | null {
  const { min, max } = field;
  if (min === undefined && max === undefined) return null;
  if (["number", "decimal", "currency", "percent", "rating"].includes(field.type)) {
    const n = fieldNumber(value, field);
    if (n === null) return null;
    if (min !== undefined && n < min) return `Must be at least ${min}.`;
    if (max !== undefined && n > max) return `Must be at most ${max}.`;
    return null;
  }
  if (["text", "longtext", "email", "url", "phone"].includes(field.type)) {
    const len = value.length;
    if (min !== undefined && len < min) return `Use at least ${min} characters.`;
    if (max !== undefined && len > max) return `Use at most ${max} characters.`;
  }
  return null;
}

/** Checks a regular expression typed into the field editor. */
export function patternError(pattern: string): string | null {
  try {
    new RegExp(pattern);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Invalid pattern.";
  }
}
