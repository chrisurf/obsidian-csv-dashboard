/**
 * Small, dependency-free date formatting with moment-style tokens:
 *
 *   YYYY YY  MMMM MMM MM M  DD D  dddd ddd  HH H hh h  mm  ss  A
 *
 * Text in square brackets is kept literally: `[Week] W` → "Week W".
 * Parsing understands the numeric tokens only (what a file stores).
 */

export interface DateParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
  /**
   * A date without a year (`--12-24`): a day that comes back every year, such
   * as a birthday. `year` is then 2000, a leap year, so 29 February is valid.
   */
  noYear?: boolean;
}

const TOKEN_RE = /\[([^\]]*)]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|hh|h|mm|ss|A/g;

const pad = (n: number, len = 2) => String(n).padStart(len, "0");

export const STORAGE_DATE_FORMATS = [
  "YYYY-MM-DD",
  "DD.MM.YYYY",
  "D.M.YYYY",
  "MM/DD/YYYY",
  "DD/MM/YYYY",
  "YYYY/MM/DD",
];

export const STORAGE_DATETIME_FORMATS = [
  "YYYY-MM-DD HH:mm",
  "YYYY-MM-DDTHH:mm",
  "YYYY-MM-DD HH:mm:ss",
  "YYYY-MM-DDTHH:mm:ss",
  "DD.MM.YYYY HH:mm",
  "MM/DD/YYYY HH:mm",
  "DD/MM/YYYY HH:mm",
];

export const DISPLAY_DATE_FORMATS = [
  "D MMM YYYY",
  "MMM D, YYYY",
  "dddd, D MMMM YYYY",
  "DD.MM.YYYY",
  "MM/DD/YYYY",
  "YYYY-MM-DD",
];

export function monthName(month: number, locale: string, style: "long" | "short"): string {
  return new Intl.DateTimeFormat(locale, { month: style, timeZone: "UTC" }).format(
    Date.UTC(2020, month - 1, 1),
  );
}

function weekdayName(p: DateParts, locale: string, style: "long" | "short"): string {
  return new Intl.DateTimeFormat(locale, { weekday: style, timeZone: "UTC" }).format(
    Date.UTC(p.year, p.month - 1, p.day),
  );
}

export function formatDate(p: DateParts, format: string, locale = "en-US"): string {
  return format.replace(TOKEN_RE, (token: string, literal?: string) => {
    if (literal !== undefined) return literal;
    switch (token) {
      case "YYYY":
        return pad(p.year, 4);
      case "YY":
        return pad(p.year % 100);
      case "MMMM":
        return monthName(p.month, locale, "long");
      case "MMM":
        return monthName(p.month, locale, "short");
      case "MM":
        return pad(p.month);
      case "M":
        return String(p.month);
      case "DD":
        return pad(p.day);
      case "D":
        return String(p.day);
      case "dddd":
        return weekdayName(p, locale, "long");
      case "ddd":
        return weekdayName(p, locale, "short");
      case "HH":
        return pad(p.hour);
      case "H":
        return String(p.hour);
      case "hh":
        return pad(((p.hour + 11) % 12) + 1);
      case "h":
        return String(((p.hour + 11) % 12) + 1);
      case "mm":
        return pad(p.minute);
      case "ss":
        return pad(p.second);
      case "A":
        return p.hour < 12 ? "AM" : "PM";
      default:
        return token;
    }
  });
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Reads a date written in `format`; null when it does not match or is invalid. */
export function parseDate(value: string, format: string): DateParts | null {
  const keys: string[] = [];
  let re = "";
  let last = 0;
  format.replace(TOKEN_RE, (token: string, literal: string | undefined, offset: number) => {
    re += escapeRe(format.slice(last, offset));
    last = offset + token.length;
    if (literal !== undefined) {
      re += escapeRe(literal);
      return token;
    }
    const numeric: Record<string, string> = {
      YYYY: "(\\d{4})",
      YY: "(\\d{2})",
      MM: "(\\d{2})",
      M: "(\\d{1,2})",
      DD: "(\\d{2})",
      D: "(\\d{1,2})",
      HH: "(\\d{2})",
      H: "(\\d{1,2})",
      mm: "(\\d{2})",
      ss: "(\\d{2})",
    };
    if (numeric[token]) {
      re += numeric[token];
      keys.push(token);
    } else {
      re += "(.+?)";
      keys.push("_");
    }
    return token;
  });
  re += escapeRe(format.slice(last));
  const m = new RegExp(`^${re}$`).exec(value.trim());
  if (!m) return null;
  const p: DateParts = { year: 1970, month: 1, day: 1, hour: 0, minute: 0, second: 0 };
  keys.forEach((k, i) => {
    const n = Number(m[i + 1]);
    if (k === "YYYY") p.year = n;
    else if (k === "YY") p.year = 2000 + n;
    else if (k === "MM" || k === "M") p.month = n;
    else if (k === "DD" || k === "D") p.day = n;
    else if (k === "HH" || k === "H") p.hour = n;
    else if (k === "mm") p.minute = n;
    else if (k === "ss") p.second = n;
  });
  return isValidDate(p) ? p : null;
}

export function isValidDate(p: DateParts): boolean {
  if (p.month < 1 || p.month > 12 || p.day < 1) return false;
  if (p.hour > 23 || p.minute > 59 || p.second > 59) return false;
  const days = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  return p.day <= days;
}

/** Value for `<input type="date|datetime-local|time">`. */
export function toInputValue(p: DateParts, kind: "date" | "datetime" | "time"): string {
  const date = `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
  const time = `${pad(p.hour)}:${pad(p.minute)}`;
  if (kind === "date") return date;
  if (kind === "time") return time;
  return `${date}T${time}`;
}

export function fromInputValue(
  value: string,
  kind: "date" | "datetime" | "time",
): DateParts | null {
  if (!value) return null;
  if (kind === "date") return parseDate(value, "YYYY-MM-DD");
  if (kind === "time") return parseDate(value.slice(0, 5), "HH:mm");
  return parseDate(value.slice(0, 16), "YYYY-MM-DDTHH:mm");
}

export function today(): DateParts {
  const d = new Date();
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
    second: 0,
  };
}

/** Days without a year sort before every dated value, by month and day. */
const NO_YEAR_BASE = -1e15;

/** Sortable number for a date (for sorting and comparisons). */
export function dateSortKey(p: DateParts): number {
  if (p.noYear) return NO_YEAR_BASE + ((p.month - 1) * 31 + (p.day - 1)) * 86400000;
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

// --- Dates without a year ------------------------------------------------------

/** The year a date without a year is checked against: a leap year. */
const NO_YEAR_REFERENCE = 2000;

const NO_YEAR_RE = /^--(\d{2})-(\d{2})$/;

/** True when the text is written like a date without a year (`--MM-DD`), valid or not. */
export function looksYearless(value: string): boolean {
  return NO_YEAR_RE.test(value.trim());
}

/**
 * Reads a date without a year, written `--MM-DD` (ISO 8601 style: `--12-24`
 * is 24 December). 29 February is valid; null for anything else.
 */
export function parseYearless(value: string): DateParts | null {
  const m = NO_YEAR_RE.exec(value.trim());
  if (!m) return null;
  const p: DateParts = {
    year: NO_YEAR_REFERENCE,
    month: Number(m[1]),
    day: Number(m[2]),
    hour: 0,
    minute: 0,
    second: 0,
    noYear: true,
  };
  return isValidDate(p) ? p : null;
}

/** Writes the day and month of a date as `--MM-DD`. */
export function formatYearless(p: Pick<DateParts, "month" | "day">): string {
  return `--${pad(p.month)}-${pad(p.day)}`;
}

/**
 * A display format without its year and weekday, for dates without a year:
 * "D MMM YYYY" → "D MMM", "MMM D, YYYY" → "MMM D", "DD.MM.YYYY" → "DD.MM",
 * "YYYY-MM-DD" → "MM-DD", "dddd, D MMMM YYYY" → "D MMMM".
 */
export function withoutYear(format: string): string {
  const parts: string[] = [];
  let last = 0;
  // Split into tokens and the text between them (literals kept as tokens).
  format.replace(TOKEN_RE, (token: string, _literal: string | undefined, offset: number) => {
    if (offset > last) parts.push(format.slice(last, offset));
    parts.push(token);
    last = offset + token.length;
    return token;
  });
  if (last < format.length) parts.push(format.slice(last));
  const isToken = (s: string) => new RegExp(`^(?:${TOKEN_RE.source})$`).test(s);
  const drop = (s: string) => /^(YYYY|YY|dddd|ddd)$/.test(s);
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!drop(part)) {
      out.push(part);
      continue;
    }
    // Remove the separator before the token, or after it when it leads.
    if (out.length && !isToken(out[out.length - 1])) out.pop();
    else if (i + 1 < parts.length && !isToken(parts[i + 1])) i++;
  }
  const result = out.join("").trim();
  return result || "D MMM";
}
