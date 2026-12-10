/**
 * “Sort”: up to three levels, each a field and a direction — “Chapter, then
 * Nr”. The same as Shift-clicking column headers, and the way to do it on a
 * phone. Resolves with the levels, or null when cancelled.
 */

import { App, Modal, setIcon } from "obsidian";
import { MAX_SORT_LEVELS, SortDir, SortLevel } from "../data/sort";
import { FieldSchema, fieldLabel } from "../schema/types";

export function chooseSort(
  app: App,
  fields: FieldSchema[],
  levels: SortLevel[],
): Promise<SortLevel[] | null> {
  return new Promise((resolve) => {
    let answered = false;
    let rows: SortLevel[] = levels.filter((l) => fields.some((f) => f.key === l.key));

    const modal = new (class extends Modal {
      onOpen() {
        this.setTitle("Sort");
        this.modalEl.addClass("csvd-modal", "csvd-sort-modal");
        this.contentEl.createDiv({
          cls: "setting-item-description",
          text: "Records are sorted by the first field, then by the next where it's equal. Empty values come last.",
        });
        const list = this.contentEl.createDiv({ cls: "csvd-sort-list" });
        const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
        const clear = buttons.createEl("button", { text: "No sort" });
        clear.addEventListener("click", () => {
          answered = true;
          resolve([]);
          this.close();
        });
        const cancel = buttons.createEl("button", { text: "Cancel" });
        cancel.addEventListener("click", () => this.close());
        const apply = buttons.createEl("button", { cls: "mod-cta", text: "Apply" });
        apply.addEventListener("click", () => {
          answered = true;
          resolve(rows);
          this.close();
        });

        const render = () => {
          list.empty();
          rows.forEach((level, i) => {
            const row = list.createDiv({ cls: "csvd-sort-row" });
            row.createSpan({ cls: "csvd-sort-rank", text: i === 0 ? "Sort by" : "then by" });
            const field = row.createEl("select", { cls: "dropdown csvd-sort-field" });
            for (const f of fields) {
              const taken = rows.some((r, j) => j !== i && r.key === f.key);
              if (taken) continue;
              field.createEl("option", { value: f.key, text: fieldLabel(f) });
            }
            field.value = level.key;
            field.addEventListener("change", () => {
              rows = rows.map((r, j) => (j === i ? { ...r, key: field.value } : r));
              render();
            });
            const dir = row.createEl("select", { cls: "dropdown csvd-sort-dir" });
            dir.createEl("option", { value: "asc", text: "Ascending" });
            dir.createEl("option", { value: "desc", text: "Descending" });
            dir.value = level.dir;
            dir.addEventListener("change", () => {
              rows = rows.map((r, j) => (j === i ? { ...r, dir: dir.value as SortDir } : r));
            });
            const remove = row.createEl("button", {
              cls: "clickable-icon csvd-sort-remove",
              attr: { type: "button", "aria-label": "Remove this level" },
            });
            setIcon(remove, "x");
            remove.addEventListener("click", () => {
              rows = rows.filter((_, j) => j !== i);
              render();
            });
          });
          const free = fields.filter((f) => !rows.some((r) => r.key === f.key));
          if (rows.length < MAX_SORT_LEVELS && free.length > 0) {
            const add = list.createEl("button", {
              cls: "csvd-sort-add",
              attr: { type: "button" },
            });
            setIcon(add.createSpan(), "plus");
            add.createSpan({ text: rows.length === 0 ? "Add a field to sort by" : "Then by…" });
            add.addEventListener("click", () => {
              rows = [...rows, { key: free[0].key, dir: "asc" }];
              render();
            });
          }
        };
        render();
      }

      onClose() {
        this.contentEl.empty();
        if (!answered) resolve(null);
      }
    })(app);
    modal.open();
  });
}
