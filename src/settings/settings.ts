import { ViewMode } from "../schema/types";

export interface WidgetBaseSettings {
  /** View a database opens in. */
  defaultView: ViewMode;
  /** Write valid changes immediately; off shows Save / Discard in the form. */
  autoSave: boolean;
  /** Write the schema line into a CSV whenever WidgetBase saves it. */
  storeSchemaOnSave: boolean;
  /** Write the detected schema into every CSV of the vault on start. */
  autoStoreSchemaInAllFiles: boolean;
  /** Open notes with `widgetbase: dashboard` as dashboards. */
  openDashboards: boolean;
  /** Locale for numbers and dates; empty = Obsidian's language. */
  locale: string;
  /** Currency for new currency fields. */
  currency: string;
  /** Display format of dates when a field has none. */
  dateDisplay: string;
}

export const DEFAULT_SETTINGS: WidgetBaseSettings = {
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
export const DASHBOARD_KEY = "widgetbase";
export const DASHBOARD_VALUE = "dashboard";

export const VIEW_TYPE_DATABASE = "widgetbase-database";
export const VIEW_TYPE_DASHBOARD = "widgetbase-dashboard";
