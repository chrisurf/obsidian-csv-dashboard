/**
 * Read-only rendering of a value: chips, links, stars, media, related
 * records. Used by the table (compact) and the card view.
 */

import { MarkdownRenderer, setIcon } from "obsidian";
import { lookupProblemText } from "../data/lookup";
import {
  displayValue,
  fieldBoolean,
  fieldNumber,
  hasInlineMarkdown,
  isUrl,
  splitList,
} from "../schema/format";
import { FieldSchema, MEDIA_TYPES } from "../schema/types";
import { ViewContext } from "../views/context";
import { renderMedia } from "./media";

export interface DisplayOptions {
  /** Table cell rendering: one line, thumbnails. */
  compact?: boolean;
}

export function choiceColor(field: FieldSchema, value: string): string | undefined {
  return field.options?.find((o) => o.value === value)?.color;
}

export function renderChip(parent: HTMLElement, text: string, color?: string): HTMLElement {
  const chip = parent.createSpan({ cls: "csvd-chip", text });
  if (color) chip.dataset.color = color;
  return chip;
}

function renderStars(parent: HTMLElement, value: number, max: number): void {
  const el = parent.createSpan({ cls: "csvd-stars", attr: { "aria-label": `${value} of ${max}` } });
  for (let i = 1; i <= max; i++) {
    const s = el.createSpan({ cls: i <= value ? "csvd-star is-on" : "csvd-star" });
    setIcon(s, "star");
  }
}

/** Renders the value of `field` into `parent`. Returns false when empty. */
export function renderValue(
  ctx: ViewContext,
  parent: HTMLElement,
  field: FieldSchema,
  raw: string,
  opts: DisplayOptions = {},
): boolean {
  const value = raw ?? "";
  if (value.trim() === "" && field.type !== "boolean") return false;

  switch (field.type) {
    case "select":
      renderChip(parent, value.trim(), choiceColor(field, value.trim()));
      return true;
    case "multiselect": {
      const wrap = parent.createSpan({ cls: "csvd-chips" });
      for (const v of splitList(value)) renderChip(wrap, v, choiceColor(field, v));
      return true;
    }
    case "boolean": {
      const b = fieldBoolean(value, field);
      if (b === null) {
        parent.createSpan({ text: value });
        return true;
      }
      const el = parent.createSpan({ cls: `csvd-bool ${b ? "is-true" : "is-false"}` });
      setIcon(el, b ? "check" : "minus");
      if (!opts.compact) el.createSpan({ text: b ? "Yes" : "No" });
      return true;
    }
    case "rating": {
      const n = Math.round(fieldNumber(value, field) ?? 0);
      renderStars(parent, n, field.max ?? 5);
      return true;
    }
    case "email":
      parent.createEl("a", { cls: "csvd-link", text: value, href: `mailto:${value.trim()}` });
      return true;
    case "phone":
      parent.createEl("a", {
        cls: "csvd-link",
        text: value,
        href: `tel:${value.replace(/[^\d+]/g, "")}`,
      });
      return true;
    case "url": {
      const href = isUrl(value) ? value.trim() : `https://${value.trim()}`;
      const text = opts.compact
        ? value.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")
        : value;
      parent.createEl("a", {
        cls: "csvd-link external-link",
        text,
        href,
        attr: { target: "_blank", rel: "noopener" },
      });
      return true;
    }
    case "relation":
      return renderRelation(ctx, parent, field, value);
    case "lookup":
      // Computed per record: see `renderLookup`.
      return false;
    case "longtext":
      if (opts.compact) {
        const line = value.replace(/\s*\n\s*/g, " ");
        if (hasInlineMarkdown(line)) renderInlineMarkdown(ctx, parent, line, true);
        else parent.createSpan({ cls: "csvd-clamp", text: line });
      } else {
        const md = parent.createDiv({ cls: "csvd-markdown markdown-rendered" });
        void MarkdownRenderer.render(ctx.app, value, md, ctx.file.path, ctx.component);
      }
      return true;
    case "text":
      // Links and other Markdown in a text field: rendered and clickable.
      if (hasInlineMarkdown(value)) {
        renderInlineMarkdown(ctx, parent, value, !!opts.compact);
        return true;
      }
      parent.createSpan({ text: displayValue(value, field, ctx.fmt) });
      return true;
    case "currency":
    case "number":
    case "decimal":
    case "percent":
      parent.createSpan({ cls: "csvd-num", text: displayValue(value, field, ctx.fmt) });
      return true;
    default:
      if (MEDIA_TYPES.includes(field.type)) {
        const kind = field.type as "image" | "audio" | "video" | "file";
        renderMedia(ctx.app, parent, value, ctx.file.path, kind, {
          compact: opts.compact,
          cls: opts.compact ? "csvd-thumb" : "csvd-media",
        });
        return true;
      }
      parent.createSpan({ text: displayValue(value, field, ctx.fmt) });
      return true;
  }
}

/**
 * Markdown of a text value as Obsidian renders it — wikilinks, links, tags,
 * emphasis — on one line in the table (`compact`). Internal links are
 * opened by the view (see DatabaseView), like in a note.
 */
export function renderInlineMarkdown(
  ctx: ViewContext,
  parent: HTMLElement,
  value: string,
  compact: boolean,
): void {
  const md = parent.createDiv({
    cls: `csvd-markdown csvd-inline-md markdown-rendered${compact ? " csvd-clamp" : ""}`,
  });
  void MarkdownRenderer.render(ctx.app, value, md, ctx.file.path, ctx.component);
}

/**
 * A lookup field of one record (`values` in header order): the linked
 * records' values, formatted like the field they come from. Several linked
 * records show several values. Returns false when there is nothing to show.
 */
export function renderLookup(
  ctx: ViewContext,
  parent: HTMLElement,
  field: FieldSchema,
  values: string[],
  opts: DisplayOptions = {},
): boolean {
  const res = ctx.lookup(field, values);
  if (res.problem) {
    if (opts.compact) return false;
    parent.createSpan({ cls: "csvd-muted", text: lookupProblemText(field, res) });
    return true;
  }
  const source = res.field;
  if (!source || res.values.length === 0) return false;
  // Media paths are relative to the linked database's file.
  const from: ViewContext = res.file ? { ...ctx, file: res.file } : ctx;
  const wrap = parent.createSpan({ cls: "csvd-lookup" });
  wrap.toggleClass("is-several", res.values.length > 1);
  for (const v of res.values) {
    const item = wrap.createSpan({ cls: "csvd-lookup-item" });
    renderValue(from, item, source, v, opts);
  }
  return true;
}

/** Whether a lookup has a value (or a problem worth showing) for a record. */
export function hasLookupValue(ctx: ViewContext, field: FieldSchema, values: string[]): boolean {
  const res = ctx.lookup(field, values);
  return !!res.problem || res.values.length > 0;
}

/** Linked records as clickable chips with their titles. */
export function renderRelation(
  ctx: ViewContext,
  parent: HTMLElement,
  field: FieldSchema,
  value: string,
): boolean {
  const ids = splitList(value);
  if (ids.length === 0) return false;
  const target = field.relation?.target ? ctx.related(field.relation.target) : null;
  const wrap = parent.createSpan({ cls: "csvd-chips" });
  for (const id of ids) {
    const chip = wrap.createEl("a", { cls: "csvd-chip csvd-chip-link" });
    setIcon(chip.createSpan({ cls: "csvd-chip-icon" }), target?.db.schema.icon ?? "link-2");
    if (!target) {
      chip.createSpan({ text: id });
      chip.addClass("is-unresolved");
      continue;
    }
    const row = target.db.rowById(id);
    if (row < 0) {
      chip.createSpan({ text: `${id} (not found)` });
      chip.addClass("is-unresolved");
      continue;
    }
    chip.createSpan({ text: target.db.title(row, ctx.fmt, field.relation?.displayField) });
    chip.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.openRecord(target.file, id, "card");
    });
  }
  return true;
}
