/**
 * The note written by "Create dashboard": a database table and a starter
 * set of widgets. Pure, so the output is unit tested.
 */

import { Database } from "../data/database";
import { DATE_TYPES, fieldLabel, ViewMode } from "../schema/types";
import { DASHBOARD_KEY } from "../settings/settings";

export interface TemplateEntry {
  /** Link text of the CSV file, e.g. "Customers.csv". */
  link: string;
  /** Display name, e.g. "Customers". */
  name: string;
  openAs: ViewMode;
  icon: string;
  /** The parsed database (for fields to chart and sort by). */
  db: Database;
}

/** A Lucide icon that suits a database by its name. */
export function guessIcon(name: string, db?: Database): string {
  if (db?.schema.icon) return db.schema.icon;
  const n = name.toLowerCase();
  const table: [RegExp, string][] = [
    [/customer|client|contact|people|person|member|kunde|kontakt/, "users"],
    [/brand|partner|sponsor|marke/, "store"],
    [/product|item|inventory|stock|package|offer|artikel|produkt|angebot/, "package"],
    [/collab|deal|booking|buchung|kooperation/, "handshake"],
    [/message|request|inbox|mail|nachricht/, "mail"],
    [/order|sale|purchase|invoice|bestell|auftrag|rechnung/, "shopping-cart"],
    [/support|ticket|issue|bug|case|anfrage/, "life-buoy"],
    [/task|todo|aufgabe/, "list-checks"],
    [/project|projekt/, "folder-kanban"],
    [/event|meeting|appointment|termin/, "calendar"],
    [/book|reading|buch/, "book-open"],
    [/expense|budget|payment|finance|ausgabe/, "wallet"],
    [/compan|organi|firm|unternehmen/, "building-2"],
  ];
  return table.find(([re]) => re.test(n))?.[1] ?? "table-2";
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ").trim();
}

/** The Markdown of a new dashboard note. */
export function buildDashboardMarkdown(title: string, entries: TemplateEntry[]): string {
  const out: string[] = ["---", `${DASHBOARD_KEY}: true`, "---", "", `# ${title}`, ""];

  out.push("## Databases", "");
  out.push("| Database | File | Open as | Icon |", "| --- | --- | --- | --- |");
  for (const e of entries) {
    out.push(`| ${cell(e.name)} | [[${cell(e.link)}]] | ${e.openAs} | ${e.icon} |`);
  }
  out.push("");

  out.push("## Overview", "");
  const widget = (type: string, title: string, props: [string, string][]) => {
    out.push(`> [!${type}] ${title}`);
    for (const [k, v] of props) out.push(`> - ${k}: ${v}`);
    out.push("");
  };

  for (const e of entries) {
    widget("metric", e.name, [
      ["source", `[[${e.link}]]`],
      ["value", "count"],
    ]);
  }

  for (const e of entries) {
    const select = e.db.schema.fields.find((f) => f.type === "select");
    if (!select) continue;
    widget("chart", `${e.name} by ${fieldLabel(select).toLowerCase()}`, [
      ["source", `[[${e.link}]]`],
      ["type", "donut"],
      ["group", fieldLabel(select)],
    ]);
  }

  const dated = entries.find((e) =>
    e.db.schema.fields.some((f) => f.type === "date" || f.type === "datetime"),
  );
  if (dated) {
    const date = dated.db.schema.fields.find(
      (f) => DATE_TYPES.includes(f.type) && f.type !== "time",
    );
    if (date) {
      widget("list", `Latest ${dated.name.toLowerCase()}`, [
        ["source", `[[${dated.link}]]`],
        ["sort", `${fieldLabel(date)} desc`],
        ["limit", "5"],
      ]);
    }
  }

  return out.join("\n").trimEnd() + "\n";
}
