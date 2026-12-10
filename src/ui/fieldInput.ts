/**
 * Editors for every field type, used by the form and inline in the table.
 *
 * Every editor reports two things: `onInput` on each keystroke (to show
 * validation while typing) and `onCommit` when the user is done with a value
 * (blur, Enter, a pick). The caller validates and decides whether to save.
 */

import { ToggleComponent, TFile, setIcon } from "obsidian";
import { DateParts, fromInputValue, toInputValue } from "../schema/dates";
import {
  fieldBoolean,
  fieldDate,
  fieldNumber,
  isUrl,
  joinList,
  splitList,
  storeBoolean,
  storeDate,
  storeNumber,
} from "../schema/format";
import { FieldSchema, MEDIA_TYPES } from "../schema/types";
import { ViewContext } from "../views/context";
import { renderChip, choiceColor } from "./display";
import { renderMedia, MediaKind } from "./media";
import { ChoiceSuggest, FilePickModal, RecordPickerModal } from "./suggest";

export interface FieldInputOptions {
  ctx: ViewContext;
  field: FieldSchema;
  value: string;
  /** Row being edited (null for a new record). */
  row: number | null;
  /** Inline table editor: smaller, no extras. */
  compact?: boolean;
  onInput?: (value: string) => void;
  onCommit: (value: string) => void;
}

export interface FieldInput {
  el: HTMLElement;
  focus(): void;
  /** Shows a value coming from elsewhere (e.g. after a reload). */
  setValue(value: string): void;
}

export function createFieldInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field } = opts;
  if (field.readonly || field.type === "id" || field.type === "lookup")
    return readonlyInput(parent, opts);
  switch (field.type) {
    case "longtext":
      return textareaInput(parent, opts);
    case "number":
    case "decimal":
    case "currency":
    case "percent":
      return numberInput(parent, opts);
    case "boolean":
      return booleanInput(parent, opts);
    case "date":
    case "datetime":
    case "time":
      return dateInput(parent, opts);
    case "select":
      return selectInput(parent, opts);
    case "multiselect":
      return multiselectInput(parent, opts);
    case "rating":
      return ratingInput(parent, opts);
    case "relation":
      return relationInput(parent, opts);
    default:
      if (MEDIA_TYPES.includes(field.type)) return mediaInput(parent, opts);
      return textInput(parent, opts);
  }
}

// --- Simple text -------------------------------------------------------------

const INPUT_TYPES: Record<string, { type: string; mode?: string; icon?: string }> = {
  email: { type: "email", mode: "email", icon: "mail" },
  phone: { type: "tel", mode: "tel", icon: "phone" },
  url: { type: "url", mode: "url", icon: "external-link" },
};

function textInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field } = opts;
  const kind = INPUT_TYPES[field.type];
  const wrap = parent.createDiv({ cls: "csvd-input-wrap" });
  const input = wrap.createEl("input", {
    cls: "csvd-input",
    type: kind?.type ?? "text",
    value: opts.value,
    attr: {
      placeholder: field.placeholder ?? "",
      inputmode: kind?.mode ?? "text",
      spellcheck: field.type === "text" ? "true" : "false",
    },
  });
  if (field.type === "text") input.setAttr("autocapitalize", "sentences");
  input.addEventListener("input", () => opts.onInput?.(input.value));
  input.addEventListener("change", () => opts.onCommit(input.value));
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") input.blur();
  });

  if (kind?.icon && !opts.compact) {
    const action = wrap.createEl("a", {
      cls: "csvd-input-action clickable-icon",
      attr: { "aria-label": "Open" },
    });
    setIcon(action, kind.icon);
    action.addEventListener("click", (e) => {
      const v = input.value.trim();
      if (!v) return e.preventDefault();
      if (field.type === "email") action.href = `mailto:${v}`;
      else if (field.type === "phone") action.href = `tel:${v.replace(/[^\d+]/g, "")}`;
      else {
        action.href = isUrl(v) ? v : `https://${v}`;
        action.target = "_blank";
      }
    });
  }
  return { el: wrap, focus: () => input.focus(), setValue: (v) => (input.value = v) };
}

function readonlyInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const el = parent.createDiv({ cls: "csvd-input csvd-readonly", text: opts.value || "—" });
  if (opts.field.type === "id") setIcon(el.createSpan({ cls: "csvd-readonly-icon" }), "lock");
  return { el, focus: () => undefined, setValue: (v) => el.setText(v || "—") };
}

function textareaInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const ta = parent.createEl("textarea", {
    cls: "csvd-input csvd-textarea",
    text: opts.value,
    attr: { placeholder: opts.field.placeholder ?? "", rows: opts.compact ? "2" : "3" },
  });
  // Measure at natural height (class), then fit the content (CSS variable).
  const grow = () => {
    ta.addClass("is-measuring");
    const height = Math.min(ta.scrollHeight + 2, 480);
    ta.removeClass("is-measuring");
    ta.setCssProps({ "--csvd-textarea-height": `${height}px` });
  };
  ta.addEventListener("input", () => {
    grow();
    opts.onInput?.(ta.value);
  });
  ta.addEventListener("change", () => opts.onCommit(ta.value));
  window.setTimeout(grow, 0);
  return {
    el: ta,
    focus: () => ta.focus(),
    setValue: (v) => {
      ta.value = v;
      grow();
    },
  };
}

// --- Numbers -----------------------------------------------------------------

function currencySymbol(field: FieldSchema, ctx: ViewContext): string {
  try {
    const parts = new Intl.NumberFormat(field.locale || ctx.fmt.locale, {
      style: "currency",
      currency: field.currency || ctx.fmt.currency,
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? "";
  } catch {
    return field.currency ?? "";
  }
}

function numberInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field, ctx } = opts;
  const wrap = parent.createDiv({ cls: "csvd-input-wrap csvd-number" });
  if (field.type === "currency")
    wrap.createSpan({ cls: "csvd-affix", text: currencySymbol(field, ctx) });
  const integer = field.type === "number";
  const input = wrap.createEl("input", {
    cls: "csvd-input",
    type: "text",
    value: opts.value,
    attr: { inputmode: integer ? "numeric" : "decimal", placeholder: field.placeholder ?? "" },
  });
  if (field.type === "percent") wrap.createSpan({ cls: "csvd-affix", text: "%" });

  const normalize = (v: string): string => {
    const n =
      fieldNumber(v, field) ??
      fieldNumber(v, { ...field, decimalSeparator: field.decimalSeparator === "," ? "." : "," });
    return n === null ? v : storeNumber(n, field);
  };
  input.addEventListener("input", () => opts.onInput?.(input.value));
  input.addEventListener("change", () => {
    const v = input.value.trim() === "" ? "" : normalize(input.value);
    input.value = v;
    opts.onCommit(v);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") input.blur();
  });
  return { el: wrap, focus: () => input.focus(), setValue: (v) => (input.value = v) };
}

function ratingInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field } = opts;
  const max = field.max ?? 5;
  const el = parent.createDiv({ cls: "csvd-rating-input", attr: { role: "radiogroup" } });
  let current = Math.round(fieldNumber(opts.value, field) ?? 0);
  const stars: HTMLElement[] = [];
  const paint = () => stars.forEach((s, i) => s.toggleClass("is-on", i < current));
  for (let i = 1; i <= max; i++) {
    const b = el.createEl("button", {
      cls: "csvd-star clickable-icon",
      attr: { "aria-label": `${i} of ${max}`, type: "button" },
    });
    setIcon(b, "star");
    b.addEventListener("click", () => {
      current = current === i ? 0 : i;
      paint();
      opts.onCommit(current === 0 ? "" : String(current));
    });
    stars.push(b);
  }
  paint();
  return {
    el,
    focus: () => stars[0]?.focus(),
    setValue: (v) => {
      current = Math.round(fieldNumber(v, field) ?? 0);
      paint();
    },
  };
}

// --- Yes / no ----------------------------------------------------------------

function booleanInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field } = opts;
  const el = parent.createDiv({ cls: "csvd-bool-input" });
  const toggle = new ToggleComponent(el);
  const label = el.createSpan({ cls: "csvd-bool-label" });
  const show = (v: string) => {
    const b = fieldBoolean(v, field) ?? false;
    toggle.setValue(b);
    label.setText(b ? "Yes" : "No");
  };
  show(opts.value);
  toggle.onChange((b) => {
    label.setText(b ? "Yes" : "No");
    opts.onCommit(storeBoolean(b, field));
  });
  return { el, focus: () => toggle.toggleEl.focus(), setValue: show };
}

// --- Dates -------------------------------------------------------------------

function dateInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field } = opts;
  const kind = field.type === "datetime" ? "datetime" : field.type === "time" ? "time" : "date";
  const wrap = parent.createDiv({ cls: "csvd-input-wrap csvd-date" });
  const input = wrap.createEl("input", {
    cls: "csvd-input",
    type: kind === "datetime" ? "datetime-local" : kind,
  });
  const note = wrap.createDiv({ cls: "csvd-date-note" });
  /** A date field may store day and month only (`--12-24`), e.g. birthdays. */
  let noYear = false;
  let yearBtn: HTMLElement | null = null;
  const store = (p: DateParts) => storeDate(noYear ? { ...p, noYear: true } : p, field);
  const show = (v: string) => {
    const p = fieldDate(v, field);
    noYear = !!p?.noYear;
    // The picker needs a year; a date without one shows in this year.
    input.value = p
      ? toInputValue(p.noYear ? { ...p, year: new Date().getFullYear() } : p, kind)
      : "";
    const text = noYear ? "Every year — no year stored" : v.trim() && !p ? `Stored as “${v}”` : "";
    note.setText(text);
    note.toggleClass("csvd-hidden", !text);
    yearBtn?.toggleClass("is-active", noYear);
    yearBtn?.setAttr("aria-pressed", String(noYear));
  };
  input.addEventListener("change", () => {
    const p = fromInputValue(input.value, kind);
    const v = p ? store(p) : "";
    note.toggleClass("csvd-hidden", !noYear);
    opts.onInput?.(v);
    opts.onCommit(v);
  });
  if (!opts.compact) {
    const today = wrap.createEl("button", {
      cls: "csvd-input-action clickable-icon",
      attr: { "aria-label": kind === "time" ? "Now" : "Today", type: "button" },
    });
    setIcon(today, kind === "time" ? "clock" : "calendar-check");
    today.addEventListener("click", () => {
      const d = new Date();
      const p = {
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        day: d.getDate(),
        hour: d.getHours(),
        minute: d.getMinutes(),
        second: 0,
      };
      const v = store(p);
      show(v);
      opts.onCommit(v);
    });
    if (kind === "date") {
      const btn = (yearBtn = wrap.createEl("button", {
        cls: "csvd-input-action clickable-icon",
        attr: { "aria-label": "Every year (no year)", type: "button" },
      }));
      setIcon(btn, "repeat");
      btn.addEventListener("click", () => {
        noYear = !noYear;
        const p = fromInputValue(input.value, kind);
        if (!p) {
          btn.toggleClass("is-active", noYear);
          btn.setAttr("aria-pressed", String(noYear));
          return;
        }
        const v = store(p);
        show(v);
        opts.onInput?.(v);
        opts.onCommit(v);
      });
    }
  }
  show(opts.value);
  return { el: wrap, focus: () => input.focus(), setValue: show };
}

// --- Choices -----------------------------------------------------------------

function choiceOptions(opts: FieldInputOptions) {
  const { field, ctx } = opts;
  return () => {
    const known = new Map((field.options ?? []).map((o) => [o.value, o]));
    for (const v of ctx.db.choiceValues(field.key)) if (!known.has(v)) known.set(v, { value: v });
    return [...known.values()];
  };
}

function selectInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field, ctx } = opts;
  const wrap = parent.createDiv({ cls: "csvd-input-wrap csvd-select" });
  const dot = wrap.createSpan({ cls: "csvd-select-dot" });
  const input = wrap.createEl("input", {
    cls: "csvd-input",
    type: "text",
    value: opts.value,
    attr: { placeholder: field.placeholder ?? "Choose…", autocomplete: "off" },
  });
  const caret = wrap.createSpan({ cls: "csvd-select-caret" });
  setIcon(caret, "chevron-down");
  const paintDot = () => {
    const c = choiceColor(field, input.value.trim());
    dot.toggleClass("csvd-hidden", !input.value.trim());
    if (c) dot.dataset.color = c;
    else delete dot.dataset.color;
  };
  paintDot();
  let committed = opts.value;
  const commit = (v: string) => {
    input.value = v;
    paintDot();
    if (v !== committed) {
      committed = v;
      opts.onCommit(v);
    }
  };
  const suggest = new ChoiceSuggest(
    ctx.app,
    input,
    choiceOptions(opts),
    field.allowNew !== false,
    commit,
  );
  input.addEventListener("focus", () => {
    input.select();
    suggest.open();
  });
  input.addEventListener("input", () => opts.onInput?.(input.value));
  input.addEventListener("blur", () => {
    // Let a click on a suggestion land first.
    window.setTimeout(() => {
      const v = input.value.trim();
      const known = choiceOptions(opts)().some((o) => o.value === v);
      if (v === "" || known || field.allowNew !== false) commit(v);
      else {
        input.value = committed;
        paintDot();
      }
    }, 150);
  });
  caret.addEventListener("click", () => input.focus());
  return {
    el: wrap,
    focus: () => input.focus(),
    setValue: (v) => {
      committed = v;
      input.value = v;
      paintDot();
    },
  };
}

function multiselectInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field, ctx } = opts;
  const wrap = parent.createDiv({ cls: "csvd-input csvd-multi" });
  const chips = wrap.createDiv({ cls: "csvd-chips" });
  const input = wrap.createEl("input", {
    cls: "csvd-multi-input",
    type: "text",
    attr: { placeholder: "Add…", autocomplete: "off" },
  });
  let values = splitList(opts.value);

  const paint = () => {
    chips.empty();
    for (const v of values) {
      const chip = renderChip(chips, v, choiceColor(field, v));
      const x = chip.createSpan({ cls: "csvd-chip-remove", attr: { "aria-label": `Remove ${v}` } });
      setIcon(x, "x");
      x.addEventListener("click", (e) => {
        e.stopPropagation();
        values = values.filter((y) => y !== v);
        paint();
        opts.onCommit(joinList(values));
      });
    }
  };
  const add = (v: string) => {
    const t = v.trim();
    if (!t || values.includes(t)) return;
    values.push(t);
    input.value = "";
    paint();
    opts.onCommit(joinList(values));
  };
  const suggest = new ChoiceSuggest(
    ctx.app,
    input,
    choiceOptions(opts),
    field.allowNew !== false,
    add,
    () => values,
  );
  input.addEventListener("focus", () => suggest.open());
  input.addEventListener("keydown", (e) => {
    if (e.key === "Backspace" && input.value === "" && values.length > 0) {
      values.pop();
      paint();
      opts.onCommit(joinList(values));
    }
    if ((e.key === "Enter" || e.key === ",") && input.value.trim() && field.allowNew !== false) {
      e.preventDefault();
      add(input.value);
    }
  });
  wrap.addEventListener("click", () => input.focus());
  paint();
  return {
    el: wrap,
    focus: () => input.focus(),
    setValue: (v) => {
      values = splitList(v);
      paint();
    },
  };
}

// --- Relations ---------------------------------------------------------------

function relationInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field, ctx } = opts;
  const wrap = parent.createDiv({ cls: "csvd-input csvd-relation" });
  const chips = wrap.createDiv({ cls: "csvd-chips" });
  const actions = wrap.createDiv({ cls: "csvd-relation-actions" });
  const add = actions.createEl("button", { cls: "csvd-relation-add", attr: { type: "button" } });
  const create = actions.createEl("button", {
    cls: "csvd-relation-add csvd-relation-new",
    attr: { type: "button" },
  });
  let ids = splitList(opts.value);
  const multiple = !!field.relation?.multiple;
  const related = () => (field.relation?.target ? ctx.related(field.relation.target) : null);
  /** New records can be linked only when the target has IDs. */
  const canCreate = () => !opts.compact && !!related()?.db.schema.idField;

  const link = (id: string) => {
    ids = multiple ? [...ids.filter((x) => x !== id), id] : [id];
    paint();
    opts.onCommit(joinList(ids));
  };
  const createRecord = async (title: string) => {
    const target = related();
    if (!target) return;
    const id = await ctx.createLinkedRecord(target, title);
    if (id) link(id);
  };

  const paint = () => {
    chips.empty();
    const target = related();
    const name = target?.db.schema.recordName?.toLowerCase() ?? "record";
    add.empty();
    setIcon(add.createSpan(), ids.length && !multiple ? "arrow-left-right" : "link-2");
    add.createSpan({ text: ids.length && !multiple ? "Change" : `Link ${name}` });
    create.empty();
    setIcon(create.createSpan(), "plus");
    create.createSpan({ text: `New ${name}` });
    create.toggleClass("csvd-hidden", !canCreate());
    if (!field.relation?.target) {
      chips.createSpan({
        cls: "csvd-muted",
        text: "Choose the linked database in “Configure fields”.",
      });
      add.addClass("csvd-hidden");
      return;
    }
    if (!target) {
      chips.createSpan({
        cls: "csvd-muted",
        text: `${field.relation.target} not found.`,
      });
      return;
    }
    for (const id of ids) {
      const row = target.db.rowById(id);
      const chip = chips.createSpan({ cls: "csvd-chip csvd-chip-link" });
      setIcon(chip.createSpan({ cls: "csvd-chip-icon" }), target.db.schema.icon ?? "link-2");
      const label = chip.createSpan({
        text:
          row < 0
            ? `${id} (not found)`
            : target.db.title(row, ctx.fmt, field.relation.displayField),
      });
      if (row >= 0) label.addEventListener("click", () => ctx.openRecord(target.file, id, "card"));
      const x = chip.createSpan({ cls: "csvd-chip-remove", attr: { "aria-label": "Unlink" } });
      setIcon(x, "x");
      x.addEventListener("click", (e) => {
        e.stopPropagation();
        ids = ids.filter((y) => y !== id);
        paint();
        opts.onCommit(joinList(ids));
      });
    }
  };
  add.addEventListener("click", () => {
    const target = related();
    if (!target) return;
    new RecordPickerModal(ctx.app, {
      db: target.db,
      fmt: ctx.fmt,
      displayField: field.relation?.displayField,
      // A record never links to itself (a relation within the same database).
      hide: (row) =>
        (multiple && ids.includes(target.db.idOf(row))) ||
        (target.file.path === ctx.file.path && row === opts.row),
      onPick: (row) => link(target.db.idOf(row)),
      onCreate: canCreate() ? (query) => void createRecord(query) : undefined,
      several: multiple,
    }).open();
  });
  create.addEventListener("click", () => void createRecord(""));
  paint();
  return {
    el: wrap,
    focus: () => add.focus(),
    setValue: (v) => {
      ids = splitList(v);
      paint();
    },
  };
}

// --- Media -------------------------------------------------------------------

/** Path to store for a picked file: relative to the CSV's folder when inside it. */
export function mediaPathFor(file: TFile, csv: TFile): string {
  const folder = csv.parent?.path ?? "";
  if (folder && folder !== "/" && file.path.startsWith(`${folder}/`))
    return file.path.slice(folder.length + 1);
  return file.path;
}

function mediaInput(parent: HTMLElement, opts: FieldInputOptions): FieldInput {
  const { field, ctx } = opts;
  const kind = field.type as MediaKind;
  const wrap = parent.createDiv({ cls: "csvd-media-input" });
  const preview = wrap.createDiv({ cls: "csvd-media-preview" });
  const row = wrap.createDiv({ cls: "csvd-input-wrap" });
  const input = row.createEl("input", {
    cls: "csvd-input",
    type: "text",
    value: opts.value,
    attr: { placeholder: field.placeholder ?? "Path, [[link]] or https://…", spellcheck: "false" },
  });
  const pick = row.createEl("button", {
    cls: "csvd-input-action clickable-icon",
    attr: { "aria-label": "Choose from vault", type: "button" },
  });
  setIcon(pick, "folder-open");

  const paint = (v: string) => {
    preview.empty();
    if (opts.compact) return;
    const title = opts.row !== null ? ctx.db.title(opts.row, ctx.fmt) : "";
    renderMedia(ctx.app, preview, v, ctx.file.path, kind, {
      cls: "csvd-media",
      avatar: kind === "image",
      fallbackName: title,
    });
  };
  paint(opts.value);
  input.addEventListener("input", () => opts.onInput?.(input.value));
  input.addEventListener("change", () => {
    paint(input.value);
    opts.onCommit(input.value.trim());
  });
  pick.addEventListener("click", () => {
    new FilePickModal(ctx.app, kind, (file) => {
      const v = mediaPathFor(file, ctx.file);
      input.value = v;
      paint(v);
      opts.onCommit(v);
    }).open();
  });
  return {
    el: wrap,
    focus: () => input.focus(),
    setValue: (v) => {
      input.value = v;
      paint(v);
    },
  };
}
