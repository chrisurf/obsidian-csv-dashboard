import type { App, Component, TFile } from "obsidian";
import type { Database } from "../data/database";
import { LookupResult, lookupRelation, lookupValues } from "../data/lookup";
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
