/**
 * Dashboards: Markdown notes with `widgetbase: dashboard` in the frontmatter,
 * rendered as database tiles and widgets. (Placeholder — implemented in
 * feature work; the plugin calls these two entry points.)
 */
import { TFolder } from "obsidian";
import type WidgetBasePlugin from "../plugin";

/** Registers the dashboard view and the switch between note and dashboard. */
export function registerDashboards(plugin: WidgetBasePlugin): void {
  void plugin;
}

/** Asks which CSV files of `folder` to include and writes a dashboard note. */
export async function createDashboardFor(plugin: WidgetBasePlugin, folder: TFolder): Promise<void> {
  void plugin;
  void folder;
}
