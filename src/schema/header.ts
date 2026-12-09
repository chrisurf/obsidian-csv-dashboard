/**
 * The schema line: the first line of a CSV holding the database schema.
 *
 *   #csv-dashboard:v1:<base64url of the schema as JSON>
 *
 * Base64 has no comma, semicolon, tab or quote, so spreadsheet apps keep the
 * line in a single cell and comment-aware readers (`#`) skip it entirely.
 */

import { DatabaseSchema } from "./types";

export const SCHEMA_PREFIX = "#csv-dashboard:";
const VERSION_TAG = "v1";

export function isSchemaLine(line: string): boolean {
  return line.replace(/^\ufeff/, "").startsWith(SCHEMA_PREFIX);
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(data: string): string {
  const b64 = data.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeSchemaLine(schema: DatabaseSchema): string {
  return `${SCHEMA_PREFIX}${VERSION_TAG}:${toBase64Url(JSON.stringify(compactSchema(schema)))}`;
}

/** Reads a schema line; null when it is missing, foreign or damaged. */
export function decodeSchemaLine(line: string): DatabaseSchema | null {
  const clean = line.replace(/^\ufeff/, "").trim();
  if (!clean.startsWith(SCHEMA_PREFIX)) return null;
  const rest = clean.slice(SCHEMA_PREFIX.length);
  const sep = rest.indexOf(":");
  if (sep < 0) return null;
  const version = rest.slice(0, sep);
  if (version !== VERSION_TAG) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(rest.slice(sep + 1))) as Partial<DatabaseSchema>;
    if (!parsed || !Array.isArray(parsed.fields)) return null;
    return expandSchema(parsed);
  } catch {
    return null;
  }
}

/** The schema stored in a file's text, or null when it has no schema line. */
export function readSchemaLine(text: string): DatabaseSchema | null {
  const clean = text.replace(/^\ufeff/, "");
  const end = clean.indexOf("\n");
  const first = (end < 0 ? clean : clean.slice(0, end)).replace(/\r$/, "");
  return isSchemaLine(first) ? decodeSchemaLine(first) : null;
}

/**
 * Replaces the schema line of a file's text and leaves every other byte as
 * it is (BOM, line endings, records). Null when the text has no schema line.
 */
export function replaceSchemaLine(text: string, schema: DatabaseSchema): string | null {
  const bom = text.startsWith("\ufeff") ? "\ufeff" : "";
  const clean = text.slice(bom.length);
  const end = clean.indexOf("\n");
  const first = end < 0 ? clean : clean.slice(0, end);
  if (!isSchemaLine(first)) return null;
  const cr = first.endsWith("\r") ? "\r" : "";
  return bom + encodeSchemaLine(schema) + cr + (end < 0 ? "" : clean.slice(end));
}

/** Drops values equal to the defaults so the line stays short. */
export function compactSchema(schema: DatabaseSchema): unknown {
  return {
    ...schema,
    fields: schema.fields.map((f) => {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(f)) {
        if (v === undefined || v === "" || v === false) continue;
        if (k === "visible") {
          const vis = v as FieldSchema["visible"];
          if (vis.table && vis.form && vis.card) continue;
        }
        if (Array.isArray(v) && v.length === 0) continue;
        out[k] = v;
      }
      return out;
    }),
  };
}

type FieldSchema = DatabaseSchema["fields"][number];

/** Fills in the defaults dropped by `compactSchema`. */
export function expandSchema(raw: Partial<DatabaseSchema>): DatabaseSchema {
  const fields = (raw.fields ?? [])
    .filter((f): f is FieldSchema => !!f && typeof f.key === "string")
    .map((f) => ({
      ...f,
      type: f.type ?? "text",
      visible: {
        table: f.visible?.table ?? true,
        form: f.visible?.form ?? true,
        card: f.visible?.card ?? true,
      },
    }));
  return {
    ...raw,
    version: 1,
    fields,
    layout: { sections: raw.layout?.sections ?? [] },
  };
}
