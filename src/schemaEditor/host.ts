import type { App, TFile } from "obsidian";
import type { Database } from "../data/database";
import type WidgetBasePlugin from "../plugin";
import type { SchemaDraft } from "./draft";

/** What the detail panes need from the editor modal. */
export interface EditorHost {
  app: App;
  plugin: WidgetBasePlugin;
  file: TFile;
  /** The database as loaded (read-only here: values, columns). */
  db: Database;
  draft: SchemaDraft;
  /**
   * Tells the editor the draft changed. With `list`, the field list is drawn
   * again (labels, badges, order); the detail pane is left alone so inputs
   * keep their focus.
   */
  changed(list?: boolean): void;
  /** Draws the detail pane again (after structural changes). */
  refreshDetails(): void;
  /** Shows a field (by uid) or the database settings. */
  select(target: number | "db"): void;
}
