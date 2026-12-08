/**
 * The field configurator (schema editor).
 */
import { Notice, TFile } from "obsidian";
import type CsvDashboardPlugin from "../plugin";
import { SchemaEditorModal } from "./SchemaEditorModal";

/** Opens the field configurator for a database file. */
export async function openSchemaEditor(plugin: CsvDashboardPlugin, file: TFile): Promise<void> {
  try {
    const db = await plugin.store.load(file);
    new SchemaEditorModal(plugin, file, db).open();
  } catch (e) {
    new Notice(`Could not open ${file.name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
