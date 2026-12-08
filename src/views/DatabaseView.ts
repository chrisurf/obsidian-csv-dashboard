import { TextFileView, WorkspaceLeaf } from "obsidian";
import { Database } from "../data/database";
import type WidgetBasePlugin from "../plugin";
import { ViewMode } from "../schema/types";
import { VIEW_TYPE_DATABASE } from "../settings/settings";

/** The view of a CSV database (placeholder, replaced by the real view). */
export class DatabaseView extends TextFileView {
  db: Database | null = null;
  mode: ViewMode = "card";

  constructor(
    leaf: WorkspaceLeaf,
    private plugin: WidgetBasePlugin,
  ) {
    super(leaf);
  }
  getViewType(): string {
    return VIEW_TYPE_DATABASE;
  }
  getViewData(): string {
    return this.db?.serialize(true) ?? this.data;
  }
  setViewData(data: string): void {
    this.data = data;
    this.db = Database.parse(data);
    this.render();
  }
  clear(): void {
    this.db = null;
  }
  render(): void {
    this.contentEl.empty();
    this.contentEl.setText(`${this.db?.size ?? 0} records`);
  }
  setMode(mode: ViewMode): void {
    this.mode = mode;
    this.render();
  }
  newRecord(): void {}
  openSearch(): void {}
  editLayout(): void {}
  replaceDatabase(db: Database): void {
    this.db = db;
    this.requestSave();
    this.render();
  }
}
