/**
 * Switching a dashboard note between the dashboard view and Obsidian's
 * Markdown view, and remembering when the user chose the note.
 */

import { App, TAbstractFile, TFile, WorkspaceLeaf } from "obsidian";
import { DASHBOARD_KEY, VIEW_TYPE_DASHBOARD, isDashboardValue } from "../settings/settings";

/** Files the user chose to see as a note, per leaf. */
const noteChoice = new WeakMap<WorkspaceLeaf, Set<string>>();

/** True for Markdown notes with `csv-dashboard: true` in the frontmatter. */
export function isDashboardFile(app: App, file: TAbstractFile | null | undefined): file is TFile {
  if (!(file instanceof TFile) || file.extension.toLowerCase() !== "md") return false;
  const value: unknown = app.metadataCache.getFileCache(file)?.frontmatter?.[DASHBOARD_KEY];
  const values = Array.isArray(value) ? (value as unknown[]) : [value];
  return values.some(isDashboardValue);
}

export function choseNote(leaf: WorkspaceLeaf, path: string): boolean {
  return noteChoice.get(leaf)?.has(path) ?? false;
}

function setNoteChoice(leaf: WorkspaceLeaf, path: string, note: boolean): void {
  const set = noteChoice.get(leaf) ?? new Set<string>();
  if (note) set.add(path);
  else set.delete(path);
  noteChoice.set(leaf, set);
}

/**
 * Shows the file of `leaf` as a Markdown note (and keeps it that way in this
 * leaf); `edit` opens it in the editor instead of the user's default mode.
 */
export async function showAsNote(leaf: WorkspaceLeaf, file: TFile, edit = false): Promise<void> {
  setNoteChoice(leaf, file.path, true);
  const state: Record<string, unknown> = { file: file.path };
  if (edit) state.mode = "source";
  await leaf.setViewState({ type: "markdown", state, active: true });
}

/** Shows the file of `leaf` as a dashboard. */
export async function showAsDashboard(leaf: WorkspaceLeaf, file: TFile): Promise<void> {
  setNoteChoice(leaf, file.path, false);
  await leaf.setViewState({ type: VIEW_TYPE_DASHBOARD, state: { file: file.path }, active: true });
}
