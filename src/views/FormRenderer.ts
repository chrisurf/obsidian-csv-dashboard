/**
 * The form view: one record laid out in sections on a responsive 12-column
 * grid. In layout mode fields are dragged between positions and sections,
 * resized, hidden into a tray and brought back.
 */

import { Menu, setIcon } from "obsidian";
import Sortable from "sortablejs";
import { sectionVisible } from "../schema/conditions";
import { newSectionId } from "../schema/detect";
import {
  FieldSchema,
  fieldLabel,
  LayoutSection,
  TYPE_INFO,
  WIDTH_LABELS,
  WIDTHS,
} from "../schema/types";
import { renderLookup } from "../ui/display";
import { createFieldInput, FieldInput } from "../ui/fieldInput";
import { conditionBadge, editSectionCondition } from "../ui/SectionConditionModal";
import { ViewContext } from "./context";

export interface FormHost {
  /** Values of the shown record (draft or saved), in header order. */
  values(): string[];
  /** Row of the shown record; null for a new record. */
  row: number | null;
  /** Errors to show from the last save attempt. */
  errors: Record<string, string>;
  /** Called when the user finished a value. Returns an error or null. */
  edit(key: string, value: string): string | null;
  /** Validation while typing (nothing is saved). */
  check(key: string, value: string): string | null;
  /** Layout mode is on. */
  layoutMode: boolean;
  /** The layout or visibility changed (save the schema). */
  layoutChanged(): void;
  /** A field set by the group form: shown read-only with a lock until unlocked. */
  locked?(key: string): boolean;
  /** Unlocks a field of the group form. */
  unlock?(key: string): void;
}

export class FormRenderer {
  private inputs = new Map<string, FieldInput>();
  private errorEls = new Map<string, HTMLElement>();
  private lookups = new Map<FieldSchema, HTMLElement>();
  private sortables: Sortable[] = [];
  /** Values as shown (including what is being typed), for section conditions. */
  private live: string[] = [];
  private conditional: { section: LayoutSection; el: HTMLElement }[] = [];

  constructor(
    private ctx: ViewContext,
    private host: FormHost,
  ) {}

  destroy(): void {
    this.sortables.forEach((s) => s.destroy());
    this.sortables = [];
  }

  render(parent: HTMLElement): void {
    this.destroy();
    this.inputs.clear();
    this.errorEls.clear();
    this.conditional = [];
    this.lookups.clear();
    const form = parent.createDiv({ cls: "csvd-form" });
    form.toggleClass("is-layout-mode", this.host.layoutMode);
    const { db } = this.ctx;
    const values = this.host.values();
    this.live = values.slice();

    if (this.host.layoutMode) {
      const hint = form.createDiv({ cls: "csvd-layout-hint" });
      setIcon(hint.createSpan(), "move");
      hint.createSpan({
        text: "Drag fields by their handle, change widths, hide fields or add sections.",
      });
    }

    const sectionsEl = form.createDiv({ cls: "csvd-form-sections" });
    for (const section of db.schema.layout.sections) {
      const items = section.items.filter((it) => {
        const f = db.field(it.key);
        return f && (f.visible.form || false);
      });
      if (!this.host.layoutMode && items.length === 0) continue;
      const sec = sectionsEl.createDiv({ cls: "csvd-form-section" });
      sec.dataset.section = section.id;
      if (section.showWhen && !this.host.layoutMode) this.conditional.push({ section, el: sec });
      this.renderSectionHead(sec, section);
      const grid = sec.createDiv({ cls: "csvd-grid csvd-form-grid" });
      grid.dataset.section = section.id;
      for (const it of items) {
        const field = db.field(it.key);
        if (!field) continue;
        this.renderField(grid, field, it.width, values[db.col(field.key)] ?? "");
      }
      if (this.host.layoutMode && items.length === 0) {
        grid.createDiv({ cls: "csvd-grid-empty", text: "Drop fields here" });
      }
    }

    if (this.host.layoutMode) {
      const add = form.createEl("button", { cls: "csvd-add-section", attr: { type: "button" } });
      setIcon(add.createSpan(), "plus");
      add.createSpan({ text: "Add section" });
      add.addEventListener("click", () => {
        db.schema.layout.sections.push({ id: newSectionId(), title: "New section", items: [] });
        this.host.layoutChanged();
      });
      this.renderTray(form);
      this.enableDragging(form, sectionsEl);
    }
    this.updateConditions();
  }

  /** Shows or hides conditional sections for the values on screen. */
  private updateConditions(): void {
    if (this.conditional.length === 0) return;
    const { db } = this.ctx;
    const valueOf = (key: string) => this.live[db.col(key)] ?? "";
    for (const { section, el } of this.conditional) {
      el.toggleClass("is-condition-hidden", !sectionVisible(section, db.schema, valueOf));
    }
  }

  /** A value on screen changed: follow it with the conditional sections. */
  private liveValue(key: string, value: string): void {
    const c = this.ctx.db.col(key);
    if (c < 0 || this.live[c] === value) return;
    this.live[c] = value;
    this.updateConditions();
  }

  private renderSectionHead(sec: HTMLElement, section: LayoutSection): void {
    const { db } = this.ctx;
    if (!this.host.layoutMode) {
      if (section.title && db.schema.layout.sections.length > 1) {
        sec.createDiv({ cls: "csvd-section-title", text: section.title });
      }
      return;
    }
    const head = sec.createDiv({ cls: "csvd-section-head" });
    setIcon(
      head.createSpan({ cls: "csvd-section-handle", attr: { "aria-label": "Drag section" } }),
      "grip-vertical",
    );
    const title = head.createEl("input", {
      cls: "csvd-section-input",
      type: "text",
      value: section.title,
      attr: { "aria-label": "Section title" },
    });
    title.addEventListener("change", () => {
      section.title = title.value.trim();
      this.host.layoutChanged();
    });
    const cond = head.createEl("button", {
      cls: "clickable-icon csvd-section-condition-btn",
      attr: { "aria-label": "Show only when…", type: "button" },
    });
    setIcon(cond, "eye");
    cond.toggleClass("is-active", !!section.showWhen);
    const editCondition = () =>
      editSectionCondition(this.ctx.app, db, section, (rule) => {
        if (rule) section.showWhen = rule;
        else delete section.showWhen;
        this.host.layoutChanged();
      });
    cond.addEventListener("click", editCondition);
    if (db.schema.layout.sections.length > 1) {
      const del = head.createEl("button", {
        cls: "clickable-icon",
        attr: { "aria-label": "Remove section (keeps its fields)", type: "button" },
      });
      setIcon(del, "trash-2");
      del.addEventListener("click", () => {
        const sections = db.schema.layout.sections;
        const i = sections.indexOf(section);
        const target = sections[i === 0 ? 1 : i - 1];
        target.items.push(...section.items);
        sections.splice(i, 1);
        this.host.layoutChanged();
      });
    }
    if (section.showWhen) {
      const badge = sec.createEl("button", {
        cls: "csvd-section-condition",
        attr: { type: "button", "aria-label": "Edit condition" },
      });
      setIcon(badge.createSpan({ cls: "csvd-section-condition-icon" }), "eye");
      badge.createSpan({ text: conditionBadge(db, section.showWhen) });
      badge.addEventListener("click", editCondition);
    }
  }

  private renderField(grid: HTMLElement, field: FieldSchema, width: number, value: string): void {
    const cell = grid.createDiv({ cls: "csvd-cell csvd-form-field" });
    cell.dataset.key = field.key;
    cell.dataset.span = String(width);
    cell.setCssProps({ "--csvd-span": String(width) });

    if (this.host.layoutMode) this.renderFieldTools(cell, field, width);

    const labelRow = cell.createDiv({ cls: "csvd-label-row" });
    const label = labelRow.createEl("label", { cls: "csvd-label", text: fieldLabel(field) });
    if (field.required)
      label.createSpan({ cls: "csvd-required", text: " *", attr: { "aria-label": "required" } });
    if (field.description) {
      const help = labelRow.createSpan({
        cls: "csvd-help",
        attr: { "aria-label": field.description },
      });
      setIcon(help, "info");
    }

    if (field.type === "lookup") {
      // Computed from the linked record: shown, never edited.
      const box = cell.createDiv({ cls: "csvd-input csvd-readonly csvd-lookup-input" });
      this.lookups.set(field, box);
      this.paintLookup(field, box);
      if (field.description && !this.host.layoutMode)
        cell.createDiv({ cls: "csvd-description", text: field.description });
      return;
    }

    // Set by the group form: read-only until the lock is opened, so a record
    // doesn't leave its group by accident.
    const locked = !this.host.layoutMode && !!this.host.locked?.(field.key);
    if (locked) {
      cell.addClass("is-group-locked");
      const lock = labelRow.createEl("button", {
        cls: "clickable-icon csvd-group-lock",
        attr: {
          type: "button",
          "aria-label": "Set by the group — select to change",
        },
      });
      setIcon(lock, "lock");
      lock.addEventListener("click", () => this.host.unlock?.(field.key));
      createFieldInput(cell, {
        ctx: this.ctx,
        field: { ...field, readonly: true },
        value,
        row: this.host.row,
        onCommit: () => undefined,
      });
      cell.createDiv({ cls: "csvd-description csvd-group-note", text: "Set by the group" });
      return;
    }

    const error = cell.createDiv({ cls: "csvd-error" });
    const showError = (msg: string | null) => {
      error.setText(msg ?? "");
      cell.toggleClass("has-error", !!msg);
    };
    this.errorEls.set(field.key, error);

    const input = createFieldInput(cell, {
      ctx: this.ctx,
      field,
      value,
      row: this.host.row,
      onInput: (v) => {
        this.liveValue(field.key, v);
        // Show problems while typing only once there was one (less noise).
        if (cell.hasClass("has-error")) showError(this.host.check(field.key, v));
      },
      onCommit: (v) => {
        showError(this.host.edit(field.key, v));
        this.liveValue(field.key, v);
        if (field.type === "relation") this.refreshLookups();
      },
    });
    cell.appendChild(error);
    if (field.description && !this.host.layoutMode)
      cell.createDiv({ cls: "csvd-description", text: field.description });
    showError(this.host.errors[field.key] ?? null);
    this.inputs.set(field.key, input);
  }

  private paintLookup(field: FieldSchema, box: HTMLElement): void {
    box.empty();
    if (!renderLookup(this.ctx, box, field, this.host.values()))
      box.createSpan({ cls: "csvd-muted", text: "—" });
  }

  /** Lookups follow a changed relation (draft or saved). */
  private refreshLookups(): void {
    for (const [field, box] of this.lookups) this.paintLookup(field, box);
  }

  private renderFieldTools(cell: HTMLElement, field: FieldSchema, width: number): void {
    const tools = cell.createDiv({ cls: "csvd-field-tools" });
    setIcon(
      tools.createSpan({ cls: "csvd-field-handle", attr: { "aria-label": "Drag to move" } }),
      "grip-vertical",
    );
    setIcon(
      tools.createSpan({
        cls: "csvd-field-type",
        attr: { "aria-label": TYPE_INFO[field.type].label },
      }),
      TYPE_INFO[field.type].icon,
    );
    tools.createDiv({ cls: "csvd-field-tools-spacer" });
    const w = tools.createEl("button", {
      cls: "csvd-width-btn",
      text: WIDTH_LABELS[width] ?? String(width),
      attr: { "aria-label": "Width", type: "button" },
    });
    w.addEventListener("click", (e) => {
      const menu = new Menu();
      for (const opt of WIDTHS) {
        menu.addItem((i) =>
          i
            .setTitle(`${WIDTH_LABELS[opt]} width`)
            .setChecked(opt === width)
            .onClick(() => this.setWidth(field.key, opt)),
        );
      }
      menu.showAtMouseEvent(e);
    });
    const hide = tools.createEl("button", {
      cls: "clickable-icon",
      attr: { "aria-label": "Hide in form", type: "button" },
    });
    setIcon(hide, "eye-off");
    hide.addEventListener("click", () => {
      field.visible.form = false;
      this.host.layoutChanged();
    });
  }

  private setWidth(key: string, width: number): void {
    for (const s of this.ctx.db.schema.layout.sections) {
      for (const it of s.items) if (it.key === key) it.width = width;
    }
    this.host.layoutChanged();
  }

  /** Fields hidden in the form: drag them back or tap “Show”. */
  private renderTray(form: HTMLElement): void {
    const hidden = this.ctx.db.schema.fields.filter((f) => !f.visible.form);
    const tray = form.createDiv({ cls: "csvd-tray" });
    const head = tray.createDiv({ cls: "csvd-tray-head" });
    setIcon(head.createSpan(), "eye-off");
    head.createSpan({ text: `Hidden in form (${hidden.length})` });
    const list = tray.createDiv({ cls: "csvd-tray-list" });
    list.dataset.section = "__hidden";
    if (hidden.length === 0)
      list.createDiv({ cls: "csvd-grid-empty", text: "Drag a field here to hide it" });
    for (const f of hidden) {
      const item = list.createDiv({ cls: "csvd-tray-item" });
      item.dataset.key = f.key;
      setIcon(item.createSpan({ cls: "csvd-field-handle" }), "grip-vertical");
      setIcon(item.createSpan({ cls: "csvd-field-type" }), TYPE_INFO[f.type].icon);
      item.createSpan({ cls: "csvd-tray-label", text: fieldLabel(f) });
      const show = item.createEl("button", {
        cls: "csvd-tray-show",
        text: "Show",
        attr: { type: "button" },
      });
      show.addEventListener("click", () => {
        f.visible.form = true;
        this.host.layoutChanged();
      });
    }
  }

  private enableDragging(form: HTMLElement, sectionsEl: HTMLElement): void {
    const common: Sortable.Options = {
      animation: 160,
      handle: ".csvd-field-handle",
      ghostClass: "csvd-drag-ghost",
      chosenClass: "csvd-drag-chosen",
      delay: 120,
      delayOnTouchOnly: true,
      group: "csvd-fields",
      filter: ".csvd-grid-empty",
      onEnd: () => this.readLayoutFromDom(form),
    };
    form.querySelectorAll<HTMLElement>(".csvd-form-grid, .csvd-tray-list").forEach((el) => {
      this.sortables.push(Sortable.create(el, common));
    });
    this.sortables.push(
      Sortable.create(sectionsEl, {
        animation: 160,
        handle: ".csvd-section-handle",
        ghostClass: "csvd-drag-ghost",
        delay: 120,
        delayOnTouchOnly: true,
        onEnd: () => this.readLayoutFromDom(form),
      }),
    );
  }

  /** Rebuilds the layout from the order of the elements after a drag. */
  private readLayoutFromDom(form: HTMLElement): void {
    const { schema } = this.ctx.db;
    const byId = new Map(schema.layout.sections.map((s) => [s.id, s]));
    const widths = new Map(
      schema.layout.sections.flatMap((s) => s.items.map((i) => [i.key, i.width] as const)),
    );
    const keysIn = (el: Element) =>
      Array.from(el.querySelectorAll<HTMLElement>("[data-key]")).map((x) => x.dataset.key ?? "");
    const grids = Array.from(form.querySelectorAll<HTMLElement>(".csvd-form-grid"));
    const gridKeys = new Set(grids.flatMap(keysIn));
    const tray = form.querySelector(".csvd-tray-list");
    const trayKeys = new Set(tray ? keysIn(tray) : []);
    const isHidden = (key: string) =>
      trayKeys.has(key) || !schema.fields.find((f) => f.key === key)?.visible.form;

    const placed = new Set<string>();
    const sections: LayoutSection[] = [];
    for (const grid of grids) {
      const old = byId.get(grid.dataset.section ?? "");
      if (!old) continue;
      const items = keysIn(grid).map((key) => ({ key, width: widths.get(key) ?? 6 }));
      // Hidden fields keep their place in their section.
      for (const it of old.items) if (!gridKeys.has(it.key) && isHidden(it.key)) items.push(it);
      items.forEach((i) => placed.add(i.key));
      sections.push({ ...old, items });
    }
    for (const s of schema.layout.sections) {
      for (const it of s.items)
        if (!placed.has(it.key)) sections[sections.length - 1]?.items.push(it);
    }
    for (const f of schema.fields) {
      if (trayKeys.has(f.key)) f.visible.form = false;
      if (gridKeys.has(f.key)) f.visible.form = true;
    }
    schema.layout.sections = sections;
    this.host.layoutChanged();
  }

  /** Updates input values without re-rendering (e.g. after an external change). */
  setValues(values: string[]): void {
    const { db } = this.ctx;
    for (const [key, input] of this.inputs) input.setValue(values[db.col(key)] ?? "");
    this.live = values.slice();
    this.updateConditions();
    this.refreshLookups();
  }

  /** Shows errors from a failed save. */
  showErrors(errors: Record<string, string>): void {
    for (const [key, el] of this.errorEls) {
      const msg = errors[key] ?? "";
      el.setText(msg);
      el.parentElement?.toggleClass("has-error", !!msg);
    }
    const first = Object.keys(errors)[0];
    if (first) this.inputs.get(first)?.focus();
  }
}
