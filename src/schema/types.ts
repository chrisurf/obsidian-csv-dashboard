/**
 * The schema of a database: what every column is, how it is validated and
 * shown, and how the form is laid out. Stored inside the CSV file (see
 * `header.ts`).
 */

export const FIELD_TYPES = [
  "text",
  "longtext",
  "number",
  "decimal",
  "currency",
  "percent",
  "boolean",
  "date",
  "datetime",
  "time",
  "email",
  "phone",
  "url",
  "select",
  "multiselect",
  "rating",
  "image",
  "audio",
  "video",
  "file",
  "relation",
  "id",
  "lookup",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export type ViewMode = "table" | "form" | "card";
export const VIEW_MODES: ViewMode[] = ["card", "table", "form"];

export interface FieldVisibility {
  table: boolean;
  form: boolean;
  card: boolean;
}

export interface ChoiceOption {
  value: string;
  /** One of the theme palette names (see CHOICE_COLORS). */
  color?: string;
}

export interface RelationOptions {
  /**
   * The target CSV: its file name when it is in the same folder
   * ("Customers.csv"), else its vault path ("CRM/Customers.csv"). See
   * `relations.ts`.
   */
  target: string;
  /** Field of the target shown for a linked record; its title field if unset. */
  displayField?: string;
  /** Link to several records (IDs separated by ", "). */
  multiple?: boolean;
  /**
   * Name of the other direction, the heading on the linked record's card
   * (“Required by” for a field “Requires”).
   */
  inverse?: string;
}

export interface FieldSchema {
  /** The column name in the CSV header. Identifies the field. */
  key: string;
  type: FieldType;
  /** Display name; the column name when unset. */
  label?: string;
  description?: string;
  placeholder?: string;
  /** Value of the field for a new record. */
  default?: string;
  required?: boolean;
  unique?: boolean;
  readonly?: boolean;
  visible: FieldVisibility;

  /** Minimum/maximum value (numbers, rating) or length (text). */
  min?: number;
  max?: number;
  /** Regular expression the value must match, and the message if not. */
  pattern?: string;
  patternMessage?: string;

  /** Number of decimals shown (decimal, currency, percent). */
  decimals?: number;
  /** Decimal separator used in the file. */
  decimalSeparator?: "." | ",";
  /** ISO 4217 code for currency fields, e.g. "EUR". */
  currency?: string;
  /** Locale for display, e.g. "de-DE"; the plugin default when unset. */
  locale?: string;
  /** How dates are written in the file, e.g. "YYYY-MM-DD". */
  dateFormat?: string;
  /** How dates are shown in table and card, e.g. "D MMM YYYY". */
  displayFormat?: string;

  /** Stored values of a yes/no field. */
  trueValue?: string;
  falseValue?: string;

  /** Choices of a select or multiselect field. */
  options?: ChoiceOption[];
  /** Allow adding values that are not in the list yet. */
  allowNew?: boolean;

  relation?: RelationOptions;
  lookup?: LookupOptions;
}

// --- Lookup fields -------------------------------------------------------------
// A lookup shows a value of the record linked through a relation field. It is
// virtual: it lives only in the schema, never in the CSV header or rows.

export interface LookupOptions {
  /** Key of the relation field of this database. */
  relation: string;
  /** Key of the field of the linked database whose value is shown. */
  field: string;
}

/** Fields without a column in the file (lookups). */
export function isVirtualField(field: Pick<FieldSchema, "type">): boolean {
  return field.type === "lookup";
}

export interface LayoutItem {
  key: string;
  /** Columns of the 12-column grid: 3, 4, 6, 8, 9 or 12. */
  width: number;
}

export interface LayoutSection {
  id: string;
  title: string;
  items: LayoutItem[];
  /** Show the section only when this holds (see `conditions.ts`). */
  showWhen?: SectionRule;
}

// --- Conditional sections ---------------------------------------------------

export const CONDITION_OPS = [
  "is",
  "is-not",
  "any-of",
  "contains",
  "not-contains",
  "empty",
  "not-empty",
  "checked",
  "not-checked",
] as const;

export type ConditionOp = (typeof CONDITION_OPS)[number];

/** One test on a field of the record, e.g. Status is "Lent out". */
export interface SectionCondition {
  /** Key of the field that is tested. */
  field: string;
  op: ConditionOp;
  /** Values to compare with (one for "is", several for "any-of"). */
  values?: string[];
}

export interface SectionRule {
  /** All conditions must hold ("all", the default) or one is enough ("any"). */
  match?: "all" | "any";
  conditions: SectionCondition[];
}

export interface TableSettings {
  sort?: { key: string; dir: "asc" | "desc" };
  widths?: Record<string, number>;
}

export interface TableSort {
  key: string;
  dir: "asc" | "desc";
}

/**
 * A saved table view (see `data/tableViews.ts`): its own columns, filter and
 * sort. The built-in “All fields” view is not stored.
 */
export interface TableView {
  id: string;
  name: string;
  /** Field keys shown as columns, in order (lookups included). */
  columns: string[];
  /** The active filter while the view is selected. */
  filter?: RecordFilter;
  /** The first sort level (what older versions read). */
  sort?: TableSort;
  /** Further sort levels, after `sort`: “Chapter, then Nr”. */
  thenBy?: TableSort[];
  /** Shows the table as a board, its columns by this field. */
  board?: string;
  /**
   * Values a new record of this view starts with, by column key — on top of
   * what the filter says (see `prefillFromView`).
   */
  defaults?: Record<string, string>;
  /** Lucide icon of the segment (tiles, overview). */
  icon?: string;
  /** One of `CHOICE_COLORS`, for the segment's tile. */
  color?: string;
  /** One sentence about the segment. */
  description?: string;
  /** Shown first in the overview and on dashboards. */
  pinned?: boolean;
}

export interface DatabaseSchema {
  version: 1;
  /** Display name of the database ("Customers"). */
  name?: string;
  /** Name of one record ("Customer"). */
  recordName?: string;
  /** Lucide icon name. */
  icon?: string;
  idField?: string;
  titleField?: string;
  subtitleField?: string;
  imageField?: string;
  fields: FieldSchema[];
  layout: { sections: LayoutSection[] };
  table?: TableSettings;
  /** Filter kept with the database (“Pin filter”); see `RecordFilter`. */
  filter?: RecordFilter;
  /** Saved table views. */
  views?: TableView[];
  /** Id of the view a database opens with; “All fields” when unset. */
  defaultView?: string;
}

// --- Record filters (see `data/filter.ts`) -----------------------------------

/**
 * `=` `!=` `>` `<` `>=` `<=` compare typed values; `any of` / `all of` /
 * `none of` match against a list of values; `in` / `not in` / `anniversary in`
 * take a period such as "this month" or "next 7 days".
 */
export type FilterOp =
  | "="
  | "!="
  | ">"
  | "<"
  | ">="
  | "<="
  | "contains"
  | "not contains"
  | "empty"
  | "not empty"
  | "any of"
  | "all of"
  | "none of"
  | "in"
  | "not in"
  | "anniversary in";

/** One condition on one column. */
export interface FilterCondition {
  key: string;
  op: FilterOp;
  value?: string;
  /** Values of `any of`, `all of` and `none of`; "" stands for an empty cell. */
  values?: string[];
}

/** Conditions (or nested groups) joined by `and` or `or`. */
export interface RecordFilter {
  join: "and" | "or";
  items: FilterNode[];
}

export type FilterNode = FilterCondition | RecordFilter;

export const WIDTHS = [3, 4, 6, 8, 9, 12] as const;

export const WIDTH_LABELS: Record<number, string> = {
  3: "¼",
  4: "⅓",
  6: "½",
  8: "⅔",
  9: "¾",
  12: "Full",
};

/** Theme-aware chip colors (mapped to Obsidian's --color-* variables). */
export const CHOICE_COLORS = [
  "blue",
  "green",
  "orange",
  "purple",
  "red",
  "yellow",
  "cyan",
  "pink",
  "gray",
] as const;

export interface TypeInfo {
  label: string;
  /** Lucide icon. */
  icon: string;
  /** Default width in the form grid. */
  width: number;
}

export const TYPE_INFO: Record<FieldType, TypeInfo> = {
  text: { label: "Text", icon: "type", width: 6 },
  longtext: { label: "Long text", icon: "align-left", width: 12 },
  number: { label: "Number", icon: "hash", width: 4 },
  decimal: { label: "Decimal", icon: "sigma", width: 4 },
  currency: { label: "Currency", icon: "banknote", width: 4 },
  percent: { label: "Percent", icon: "percent", width: 4 },
  boolean: { label: "Yes / no", icon: "toggle-right", width: 4 },
  date: { label: "Date", icon: "calendar", width: 4 },
  datetime: { label: "Date & time", icon: "calendar-clock", width: 6 },
  time: { label: "Time", icon: "clock", width: 4 },
  email: { label: "Email", icon: "mail", width: 6 },
  phone: { label: "Phone", icon: "phone", width: 6 },
  url: { label: "URL", icon: "link", width: 6 },
  select: { label: "Choice", icon: "circle-chevron-down", width: 6 },
  multiselect: { label: "Multiple choice", icon: "tags", width: 6 },
  rating: { label: "Rating", icon: "star", width: 4 },
  image: { label: "Image", icon: "image", width: 12 },
  audio: { label: "Audio", icon: "music", width: 12 },
  video: { label: "Video", icon: "video", width: 12 },
  file: { label: "File", icon: "paperclip", width: 6 },
  relation: { label: "Relation", icon: "link-2", width: 6 },
  id: { label: "ID", icon: "key-round", width: 4 },
  lookup: { label: "Lookup", icon: "scan-search", width: 6 },
};

export const MEDIA_TYPES: FieldType[] = ["image", "audio", "video", "file"];
export const NUMERIC_TYPES: FieldType[] = ["number", "decimal", "currency", "percent", "rating"];
export const DATE_TYPES: FieldType[] = ["date", "datetime", "time"];

export const ALL_VISIBLE: FieldVisibility = {
  table: true,
  form: true,
  card: true,
};

export function fieldLabel(field: FieldSchema): string {
  return field.label?.trim() || field.key;
}
