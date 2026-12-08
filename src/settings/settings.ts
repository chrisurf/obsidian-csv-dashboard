import { ViewMode } from "../schema/types";

export interface CsvDashboardSettings {
  /** View a database opens in. */
  defaultView: ViewMode;
  /** Write valid changes immediately; off shows Save / Discard in the form. */
  autoSave: boolean;
  /** Write the schema line into a CSV whenever CSV Dashboard saves it. */
  storeSchemaOnSave: boolean;
  /** Write the detected schema into every CSV of the vault on start. */
  autoStoreSchemaInAllFiles: boolean;
  /** Open notes with `csv-dashboard: true` as dashboards. */
  openDashboards: boolean;
  /** Locale for numbers and dates; empty = Obsidian's language. */
  locale: string;
  /** Currency for new currency fields. */
  currency: string;
  /** Display format of dates when a field has none. */
  dateDisplay: string;
}

export const DEFAULT_SETTINGS: CsvDashboardSettings = {
  defaultView: "card",
  autoSave: true,
  storeSchemaOnSave: true,
  autoStoreSchemaInAllFiles: false,
  openDashboards: true,
  locale: "",
  currency: "EUR",
  dateDisplay: "D MMM YYYY",
};

/** Frontmatter property that marks a note as a dashboard. */
export const DASHBOARD_KEY = "csv-dashboard";
/** True when a frontmatter value turns the dashboard on (`true`, also as text). */
export function isDashboardValue(v: unknown): boolean {
  if (v === true) return true;
  return typeof v === "string" && ["true", "yes", "dashboard"].includes(v.trim().toLowerCase());
}

export const VIEW_TYPE_DATABASE = "csv-dashboard-database";
export const VIEW_TYPE_DASHBOARD = "csv-dashboard-note";
