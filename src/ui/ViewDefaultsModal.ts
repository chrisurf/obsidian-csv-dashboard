/**
 * "Defaults for new records…": the values a new record of a saved view (its
 * group) starts with, on top of what the view's filter says. Rows of field +
 * value; choice fields offer their options.
 */

import { App, DropdownComponent, Modal, setIcon, TextComponent } from "obsidian";
import { DatabaseSchema, FieldSchema, fieldLabel, isVirtualField } from "../schema/types";

/** Fields a default can be set for: stored, editable, not the ID. */
export function defaultableFields(schema: DatabaseSchema): FieldSchema[] {
  return schema.fields.filter((f) => !isVirtualField(f) && !f.readonly && f.type !== "id");
}

/** Asks for the defaults; resolves with them, or null when cancelled. */
export function askViewDefaults(
  app: App,
  schema: DatabaseSchema,
  viewName: string,
  current: Record<string, string>,
): Promise<Record<string, string> | null> {
  return new Promise((resolve) => {
    let answered = false;
    const fields = defaultableFields(schema);
    const rows: { key: string; value: string }[] = Object.entries(current).map(([key, value]) => ({
      key,
      value,
    }));

    const modal = new (class extends Modal {
      onOpen() {
        this.setTitle(`Defaults for new records in “${viewName}”`);
        this.modalEl.addClass("csvd-modal", "csvd-defaults-modal");
        this.contentEl.createDiv({
          cls: "csvd-muted",
          text: "A new record of this segment starts with these values. They come before what the segment's filter fills in.",
        });
        const list = this.contentEl.createDiv({ cls: "csvd-defaults-list" });
        const draw = () => {
          list.empty();
          if (rows.length === 0) list.createDiv({ cls: "csvd-muted", text: "No defaults yet." });
          rows.forEach((row, i) => {
            const line = list.createDiv({ cls: "csvd-defaults-row" });
            const pick = new DropdownComponent(line);
            pick.addOption("", "Field…");
            for (const f of fields) pick.addOption(f.key, fieldLabel(f));
            pick.setValue(row.key);
            pick.selectEl.setAttr("aria-label", "Field");
            pick.onChange((key) => {
              row.key = key;
              draw();
            });
            const field = fields.find((f) => f.key === row.key);
            if (field?.type === "select" && field.options?.length) {
              const value = new DropdownComponent(line);
              value.addOption("", "Value…");
              for (const o of field.options) value.addOption(o.value, o.value);
              value.setValue(row.value);
              value.selectEl.setAttr("aria-label", "Value");
              value.onChange((v) => (row.value = v));
            } else {
              const value = new TextComponent(line).setValue(row.value).setPlaceholder("Value");
              value.inputEl.setAttr("aria-label", "Value");
              value.onChange((v) => (row.value = v));
            }
            const remove = line.createEl("button", {
              cls: "clickable-icon",
              attr: { type: "button", "aria-label": "Remove this default" },
            });
            setIcon(remove, "trash-2");
            remove.addEventListener("click", () => {
              rows.splice(i, 1);
              draw();
            });
          });
        };
        draw();
        const add = this.contentEl.createEl("button", {
          cls: "csvd-defaults-add",
          text: "Add a default",
        });
        add.addEventListener("click", () => {
          rows.push({ key: "", value: "" });
          draw();
        });

        const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
        buttons
          .createEl("button", { text: "Cancel" })
          .addEventListener("click", () => this.close());
        const save = buttons.createEl("button", { cls: "mod-cta", text: "Save defaults" });
        save.addEventListener("click", () => {
          const out: Record<string, string> = {};
          for (const r of rows) if (r.key && r.value.trim() !== "") out[r.key] = r.value.trim();
          answered = true;
          resolve(out);
          this.close();
        });
      }
      onClose() {
        this.contentEl.empty();
        if (!answered) resolve(null);
      }
    })(app);
    modal.open();
  });
}
