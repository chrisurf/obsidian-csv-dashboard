import { ViewMode } from "../schema/types";

export interface CsvDashboardSettings {
  /** View a database opens in. */
  defaultView: ViewMode;
  /** Write valid changes immediately; off shows Save / Discard in the form. */
  autoSave: boolean;
  /**
   * With `autoSave` off: changes to a record are kept while it is open and
   * saved when the user leaves it (another record, mode or file, or closing).
   */
  saveOnLeave: boolean;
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
  /** Paths of databases marked as favorites (shown first in the overview). */
  favoriteDatabases: string[];
  /** Paths of dashboard notes marked as favorites. */
  favoriteDashboards: string[];
  /** Segments marked as favorites, as `path#segmentId` (see `segmentKey`). */
  favoriteSegments: string[];
  /** Last version whose "What's new" note was shown. */
  lastWhatsNewVersion: string;
}

export const DEFAULT_SETTINGS: CsvDashboardSettings = {
  defaultView: "card",
  autoSave: true,
  saveOnLeave: false,
  storeSchemaOnSave: true,
  autoStoreSchemaInAllFiles: false,
  openDashboards: true,
  locale: "",
  currency: "EUR",
  dateDisplay: "D MMM YYYY",
  favoriteDatabases: [],
  favoriteDashboards: [],
  favoriteSegments: [],
  lastWhatsNewVersion: "",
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
/** Overview of all databases in the vault (ribbon "Databases"). */
export const VIEW_TYPE_DATABASES = "csv-dashboard-databases";
/** Overview of all dashboard notes in the vault (ribbon "Dashboards"). */
export const VIEW_TYPE_DASHBOARDS = "csv-dashboard-dashboards";
/** Overview of all segments of all databases (ribbon "Segments"). */
export const VIEW_TYPE_SEGMENTS = "csv-dashboard-segments";
