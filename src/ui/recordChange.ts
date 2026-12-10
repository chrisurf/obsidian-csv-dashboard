/**
 * Changes one value of a record outside its database view — linking from a
 * card, dragging a card on a board — and saves that database's file. The
 * change goes into the database's undo history, and a notice offers to
 * undo it right away.
 */

import { Notice, TFile } from "obsidian";
import type { Database } from "../data/database";
import { applyStep, conflicts, Step } from "../data/history";
import type CsvDashboardPlugin from "../plugin";

export async function changeValue(
  plugin: CsvDashboardPlugin,
  file: TFile,
  db: Database,
  row: number,
  key: string,
  value: string,
  label: string,
): Promise<boolean> {
  const before = db.get(row, key);
  if (before === value) return true;
  db.set(row, key, value);
  try {
    await plugin.store.save(file, db);
  } catch (e) {
    db.set(row, key, before);
    new Notice(`Could not save to ${file.basename}: ${e instanceof Error ? e.message : String(e)}`);
    return false;
  }
  const id = db.schema.idField ? db.idOf(row) : "";
  const step: Step = {
    label,
    detail: label,
    time: Date.now(),
    changes: [{ kind: "set", row, id, key, before, after: value }],
  };
  plugin.store.history(file.path).record(step);
  const frag = createFragment();
  const wrap = frag.createDiv({ cls: "csvd-undo-notice" });
  wrap.createSpan({ cls: "csvd-undo-notice-text", text: label });
  const undo = wrap.createEl("button", { cls: "csvd-undo-notice-btn", text: "Undo" });
  const notice = new Notice(frag, 5000);
  undo.addEventListener("click", (e) => {
    e.stopPropagation();
    notice.hide();
    void undoChange(plugin, file, db, step);
  });
  return true;
}

/** The notice's Undo: the change back, unless the record changed since. */
async function undoChange(
  plugin: CsvDashboardPlugin,
  file: TFile,
  db: Database,
  step: Step,
): Promise<void> {
  const history = plugin.store.history(file.path);
  if (history.next("undo") !== step) return;
  if (conflicts(db, step, "undo").length > 0) {
    new Notice("Not undone: the record changed since.");
    return;
  }
  applyStep(db, step, "undo");
  history.moved("undo");
  await plugin.store.save(file, db);
}
