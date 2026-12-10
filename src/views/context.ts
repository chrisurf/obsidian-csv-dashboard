import type { App, Component, TFile } from "obsidian";
import type { Database } from "../data/database";
import {
  lookupFilterField,
  LookupResult,
  lookupRelation,
  lookupSortValue,
  lookupValues,
} from "../data/lookup";
import { sortValue, splitList } from "../schema/format";
import type CsvDashboardPlugin from "../plugin";
import type { FormatContext } from "../schema/format";
import type { FieldSchema, ViewMode } from "../schema/types";

/** A database related to the open one (relation target or source). */
export interface RelatedDatabase {
  file: TFile;
  db: Database;
}

/** A computed lookup, with the file its values come from (for media paths). */
export interface ShownLookup extends LookupResult {
  file?: TFile;
}

/** Computes a lookup of `db` through the related databases `related` resolves. */
export function resolveLookup(
  db: Database,
  related: (target: string) => RelatedDatabase | null,
  field: FieldSchema,
  values: string[],
): ShownLookup {
  const relation = lookupRelation(db, field);
  const target = relation?.relation?.target ? related(relation.relation.target) : null;
  return { ...lookupValues(db, values, field, target?.db ?? null), file: target?.file };
}

/**
 * The field a filter treats a column as: the field itself, or for a lookup
 * the linked database's field under the lookup's key and label (so a lookup
 * of a date offers date conditions, of a choice its choices).
 */
export function filterFieldOf(ctx: ViewContext, field: FieldSchema): FieldSchema {
  if (field.type !== "lookup") return field;
  const relation = lookupRelation(ctx.db, field);
  const target = relation?.relation?.target ? ctx.related(relation.relation.target) : null;
  return lookupFilterField(field, relation, target?.db.field(field.lookup?.field ?? ""));
}

/** Records of another database that link to this one. */
export interface Backlink {
  file: TFile;
  db: Database;
  /** The relation field in `db` pointing to this database. */
  field: FieldSchema;
}

/** What renderers and inputs need from the open database view. */
export interface ViewContext {
  app: App;
  plugin: CsvDashboardPlugin;
  /** Owner of rendered Markdown and event handlers. */
  component: Component;
  file: TFile;
  db: Database;
  fmt: FormatContext;
  /**
   * A related database by relation target — a file name in this folder
   * ("Customers.csv") or a vault path ("CRM/Customers.csv") — if loaded.
   */
  related(target: string): RelatedDatabase | null;
  /** Databases with relations to this one (this folder, and others that target it). */
  backlinks(): Backlink[];
  /** Every database loaded next to this one (its folder, its targets, those linking here). */
  relatedAll(): RelatedDatabase[];
  /** Values of a lookup field for a record (`values` in header order). */
  lookup(field: FieldSchema, values: string[]): ShownLookup;
  /**
   * Asks for a new record of a related database (a form in a modal, its title
   * prefilled), saves it there and resolves with its ID; null when cancelled.
   */
  createLinkedRecord(target: RelatedDatabase, title: string): Promise<string | null>;
  /** Opens a record of any database (this one or a related one). */
  openRecord(file: TFile, id: string, mode?: ViewMode): void;
  /** Starts a new record in another database, with some values filled in. */
  newLinkedRecord(file: TFile, prefill: Record<string, string>): void;
}

/**
 * What a record's field sorts by in a view: a lookup by its first value, a
 * relation by the name of its first linked record (so "Lesson 2" comes
 * before "Lesson 10"), anything else by its value.
 */
export function recordSortValue(ctx: ViewContext, row: number, key: string): number | string {
  const { db } = ctx;
  const field = db.field(key);
  if (!field) return "";
  if (field.type === "lookup") return lookupSortValue(ctx.lookup(field, db.rows[row] ?? []));
  const raw = db.get(row, key);
  if (field.type === "relation") {
    const first = splitList(raw)[0];
    if (!first) return "";
    const target = field.relation?.target ? ctx.related(field.relation.target) : null;
    const r = target ? target.db.rowById(first) : -1;
    if (!target || r < 0) return first.toLowerCase();
    return target.db.title(r, ctx.fmt, field.relation?.displayField).toLowerCase();
  }
  return sortValue(raw, field);
}
