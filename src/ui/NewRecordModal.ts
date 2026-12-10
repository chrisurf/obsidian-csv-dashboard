/**
 * "New brand" from a relation input: a small form for a record of the linked
 * database in a modal. The record is saved into that database and its ID is
 * handed back, so the open record (and its unsaved draft) stays where it is.
 */

import { Component, Modal, Notice, TFile } from "obsidian";
import type { Database } from "../data/database";
import { newRecordFields, prefilledRecord } from "../data/newRecord";
import type CsvDashboardPlugin from "../plugin";
import { FieldSchema, fieldLabel } from "../schema/types";
import { standaloneContext } from "../views/standaloneContext";
import { createFieldInput, FieldInput } from "./fieldInput";

/** Opens the modal; resolves with the new record's ID, or null when cancelled. */
export async function createRecordInModal(
  plugin: CsvDashboardPlugin,
  file: TFile,
  db: Database,
  title: string,
  prefill: Record<string, string> = {},
): Promise<string | null> {
  if (!db.schema.idField) {
    new Notice(`${file.basename} has no ID field, so its records can't be linked.`);
    return null;
  }
  const component = new Component();
  component.load();
  try {
    const ctx = await standaloneContext(plugin, component, file, db);
    return await new Promise<string | null>((resolve) => {
      new NewRecordModal(plugin, file, db, title, resolve, ctx, prefill).open();
    });
  } finally {
    component.unload();
  }
}

class NewRecordModal extends Modal {
  private values: string[];
  private done = false;
  private inputs = new Map<string, FieldInput>();
  private errorEls = new Map<string, HTMLElement>();
  private saving = false;

  constructor(
    private plugin: CsvDashboardPlugin,
    private file: TFile,
    private db: Database,
    title: string,
    private resolve: (id: string | null) => void,
    private ctx: Awaited<ReturnType<typeof standaloneContext>>,
    prefill: Record<string, string>,
  ) {
    super(plugin.app);
    this.values = prefilledRecord(db, title);
    for (const [key, value] of Object.entries(prefill)) {
      const c = db.col(key);
      if (c >= 0) this.values[c] = value;
    }
  }

  private get recordName(): string {
    return this.db.schema.recordName?.toLowerCase() ?? "record";
  }

  onOpen(): void {
    this.setTitle(`New ${this.recordName}`);
    this.modalEl.addClass("csvd-modal", "csvd-new-record");
    const { contentEl } = this;
    contentEl.createDiv({
      cls: "csvd-new-record-hint",
      text: `Saved in ${this.db.schema.name ?? this.file.basename} and linked here.`,
    });
    const form = contentEl.createDiv({ cls: "csvd-new-record-form" });
    const fields = newRecordFields(this.db);
    if (fields.length === 0)
      form.createDiv({ cls: "csvd-muted", text: "This database has no fields to fill in." });
    for (const f of fields) this.renderField(form, f);

    const buttons = contentEl.createDiv({ cls: "modal-button-container" });
    buttons
      .createEl("button", { text: "Cancel", attr: { type: "button" } })
      .addEventListener("click", () => this.close());
    const create = buttons.createEl("button", {
      cls: "mod-cta",
      text: `Create ${this.recordName}`,
      attr: { type: "button" },
    });
    create.addEventListener("click", () => {
      // Let a text input finish (blur → change) before saving.
      window.setTimeout(() => void this.save(), 0);
    });
    const first = fields.find((f) => !this.values[this.db.col(f.key)]) ?? fields[0];
    if (first) window.setTimeout(() => this.inputs.get(first.key)?.focus(), 30);
  }

  private renderField(form: HTMLElement, field: FieldSchema): void {
    const cell = form.createDiv({ cls: "csvd-new-record-field" });
    const label = cell.createEl("label", { cls: "csvd-label", text: fieldLabel(field) });
    if (field.required) label.createSpan({ cls: "csvd-required", text: " *" });
    const c = this.db.col(field.key);
    const error = createDiv({ cls: "csvd-error" });
    const show = (msg: string | null) => {
      error.setText(msg ?? "");
      cell.toggleClass("has-error", !!msg);
    };
    const input = createFieldInput(cell, {
      ctx: this.ctx,
      field,
      value: this.values[c] ?? "",
      row: null,
      onInput: (v) => {
        if (cell.hasClass("has-error")) show(this.db.validate(-1, field.key, v));
      },
      onCommit: (v) => {
        this.values[c] = v;
        show(this.db.validate(-1, field.key, v));
      },
    });
    cell.appendChild(error);
    if (field.description) cell.createDiv({ cls: "csvd-description", text: field.description });
    this.inputs.set(field.key, input);
    this.errorEls.set(field.key, error);
  }

  private async save(): Promise<void> {
    if (this.saving) return;
    const errors = this.db.validateRecord(-1, this.values);
    for (const [key, el] of this.errorEls) {
      el.setText(errors[key] ?? "");
      el.parentElement?.toggleClass("has-error", !!errors[key]);
    }
    const keys = Object.keys(errors);
    if (keys.length > 0) {
      this.inputs.get(keys[0])?.focus();
      new Notice(
        `Please fix ${keys.length === 1 ? "1 field" : `${keys.length} fields`} before saving.`,
      );
      return;
    }
    this.saving = true;
    const row = this.db.addRow(this.values.slice());
    const id = this.db.idOf(row);
    try {
      await this.plugin.store.save(this.file, this.db);
    } catch (e) {
      this.db.deleteRow(row);
      this.saving = false;
      new Notice(
        `Could not save to ${this.file.basename}: ${e instanceof Error ? e.message : String(e)}`,
      );
      return;
    }
    this.done = true;
    this.resolve(id);
    this.close();
  }

  onClose(): void {
    this.contentEl.empty();
    if (!this.done) this.resolve(null);
  }
}
