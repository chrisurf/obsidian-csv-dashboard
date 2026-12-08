import type { App, Component, TFile } from "obsidian";
import type { Database } from "../data/database";
import type CsvDashboardPlugin from "../plugin";
import type { FormatContext } from "../schema/format";
import type { FieldSchema, ViewMode } from "../schema/types";

/** A database related to the open one (relation target or source). */
export interface RelatedDatabase {
  file: TFile;
  db: Database;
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
  /** A related database by file name ("Customers.csv"), if loaded. */
  related(target: string): RelatedDatabase | null;
  /** Databases in the folder with relations to this one. */
  backlinks(): Backlink[];
  /** Opens a record of any database (this one or a related one). */
  openRecord(file: TFile, id: string, mode?: ViewMode): void;
  /** Starts a new record in another database, with some values filled in. */
  newLinkedRecord(file: TFile, prefill: Record<string, string>): void;
}
