/**
 * “Choose columns”: tick the fields to show in the table and drag them into
 * order (SortableJS, also on touch). Resolves with the column keys in order.
 */

import { App, Modal, setIcon } from "obsidian";
import Sortable from "sortablejs";
import { FieldSchema, fieldLabel, TYPE_INFO } from "../schema/types";

interface Row {
  field: FieldSchema;
  on: boolean;
}

export function chooseColumns(
  app: App,
  fields: FieldSchema[],
  columns: string[],
): Promise<string[] | null> {
  return new Promise((resolve) => {
    let answered = false;
    const byKey = new Map(fields.map((f) => [f.key, f]));
    const rows: Row[] = [
      ...columns.flatMap((k) => {
        const field = byKey.get(k);
        return field ? [{ field, on: true }] : [];
      }),
      ...fields.filter((f) => !columns.includes(f.key)).map((field) => ({ field, on: false })),
    ];

    const modal = new (class extends Modal {
      private sortable: Sortable | null = null;

      onOpen() {
        this.setTitle("Choose columns");
        this.modalEl.addClass("csvd-modal", "csvd-colpick-modal");
        this.contentEl.createDiv({
          cls: "setting-item-description",
          text: "Tick the fields to show and drag them into the order you want.",
        });
        const tools = this.contentEl.createDiv({ cls: "csvd-colpick-tools" });
        const all = tools.createEl("button", { text: "Show all", attr: { type: "button" } });
        const none = tools.createEl("button", { text: "Hide all", attr: { type: "button" } });
        const count = tools.createSpan({ cls: "csvd-colpick-count" });
        const list = this.contentEl.createDiv({ cls: "csvd-colpick-list" });

        const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
        const cancel = buttons.createEl("button", { text: "Cancel" });
        cancel.addEventListener("click", () => this.close());
        const apply = buttons.createEl("button", { cls: "mod-cta", text: "Apply" });

        const update = () => {
          const n = rows.filter((r) => r.on).length;
          count.setText(`${n} of ${rows.length} shown`);
          apply.toggleAttribute("disabled", n === 0);
        };

        const render = () => {
          list.empty();
          for (const r of rows) {
            const item = list.createDiv({ cls: "csvd-colpick-row" });
            item.toggleClass("is-off", !r.on);
            const handle = item.createSpan({
              cls: "csvd-colpick-handle",
              attr: { "aria-label": "Drag to reorder" },
            });
            setIcon(handle, "grip-vertical");
            const label = item.createEl("label", { cls: "csvd-colpick-label" });
            const box = label.createEl("input", { type: "checkbox" });
            box.checked = r.on;
            setIcon(label.createSpan({ cls: "csvd-colpick-icon" }), TYPE_INFO[r.field.type].icon);
            label.createSpan({ cls: "csvd-colpick-name", text: fieldLabel(r.field) });
            box.addEventListener("change", () => {
              r.on = box.checked;
              item.toggleClass("is-off", !r.on);
              update();
            });
          }
          update();
        };

        all.addEventListener("click", () => {
          rows.forEach((r) => (r.on = true));
          render();
        });
        none.addEventListener("click", () => {
          rows.forEach((r) => (r.on = false));
          render();
        });
        apply.addEventListener("click", () => {
          const keys = rows.filter((r) => r.on).map((r) => r.field.key);
          if (!keys.length) return;
          answered = true;
          resolve(keys);
          this.close();
        });

        render();
        this.sortable = Sortable.create(list, {
          handle: ".csvd-colpick-handle",
          draggable: ".csvd-colpick-row",
          animation: 150,
          onEnd: (evt) => {
            const from = evt.oldIndex ?? -1;
            const to = evt.newIndex ?? -1;
            if (from < 0 || to < 0 || from === to) return;
            const [moved] = rows.splice(from, 1);
            rows.splice(to, 0, moved);
            render();
          },
        });
      }

      onClose() {
        this.sortable?.destroy();
        this.contentEl.empty();
        if (!answered) resolve(null);
      }
    })(app);
    modal.open();
  });
}
