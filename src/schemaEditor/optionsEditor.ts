/**
 * Editor for the choices of a choice / multiple choice field: add, rename,
 * delete, color and reorder (drag, also on touch).
 */

import { setIcon, Setting } from "obsidian";
import Sortable from "sortablejs";
import { CHOICE_COLORS, ChoiceOption } from "../schema/types";
import { DraftField, valuesInData } from "./draft";
import { EditorHost } from "./host";

export function renderOptionsEditor(host: EditorHost, el: HTMLElement, df: DraftField): () => void {
  const field = df.field;
  if (!field.options) field.options = [];
  const options = field.options;
  const wrap = el.createDiv("csvd-se-options");
  const listEl = wrap.createDiv("csvd-se-options-list");
  let sortable: Sortable | undefined;

  const nextColor = () => CHOICE_COLORS[options.length % CHOICE_COLORS.length];

  const markDuplicates = () => {
    const counts = new Map<string, number>();
    options.forEach((o) => counts.set(o.value, (counts.get(o.value) ?? 0) + 1));
    listEl.querySelectorAll<HTMLInputElement>("input.csvd-se-option-input").forEach((input, i) => {
      const v = options[i]?.value ?? "";
      input.toggleClass("is-invalid", !v.trim() || (counts.get(v) ?? 0) > 1);
    });
  };

  const renderList = () => {
    sortable?.destroy();
    listEl.empty();
    if (options.length === 0) {
      listEl.createDiv({ cls: "csvd-se-empty", text: "No choices yet." });
      return;
    }
    options.forEach((opt, index) => renderOption(opt, index));
    markDuplicates();
    sortable = Sortable.create(listEl, {
      handle: ".csvd-se-handle",
      animation: 150,
      draggable: ".csvd-se-option",
      onEnd: (evt) => {
        const from = evt.oldIndex ?? -1;
        const to = evt.newIndex ?? -1;
        if (from < 0 || to < 0 || from === to) return;
        const [moved] = options.splice(from, 1);
        options.splice(to, 0, moved);
        renderList();
        host.changed();
      },
    });
  };

  const renderOption = (opt: ChoiceOption, index: number) => {
    const item = listEl.createDiv("csvd-se-option");
    const row = item.createDiv("csvd-se-option-row");
    const handle = row.createSpan({
      cls: "csvd-se-handle",
      attr: { "aria-label": "Drag to reorder" },
    });
    setIcon(handle, "grip-vertical");

    const swatch = row.createEl("button", {
      cls: "csvd-se-swatch clickable-icon",
      attr: { "aria-label": "Color", "data-csvd-color": opt.color ?? "none" },
    });
    const input = row.createEl("input", {
      cls: "csvd-se-option-input",
      attr: { type: "text", "aria-label": "Choice", placeholder: "Choice" },
    });
    input.value = opt.value;
    input.addEventListener("input", () => {
      opt.value = input.value;
      markDuplicates();
      host.changed();
    });

    const remove = row.createEl("button", {
      cls: "clickable-icon csvd-se-option-remove",
      attr: { "aria-label": "Delete choice" },
    });
    setIcon(remove, "x");
    remove.addEventListener("click", () => {
      options.splice(index, 1);
      renderList();
      host.changed();
    });

    const palette = item.createDiv("csvd-se-palette csvd-se-hidden");
    const colors: (string | undefined)[] = [...CHOICE_COLORS, undefined];
    for (const color of colors) {
      const b = palette.createEl("button", {
        cls: "csvd-se-swatch clickable-icon",
        attr: { "aria-label": color ?? "No color", "data-csvd-color": color ?? "none" },
      });
      if ((opt.color ?? undefined) === color) b.addClass("is-active");
      b.addEventListener("click", () => {
        if (color) opt.color = color;
        else delete opt.color;
        swatch.setAttr("data-csvd-color", color ?? "none");
        palette.querySelectorAll(".csvd-se-swatch").forEach((s) => s.removeClass("is-active"));
        b.addClass("is-active");
        palette.addClass("csvd-se-hidden");
        host.changed();
      });
    }
    swatch.addEventListener("click", () =>
      palette.toggleClass("csvd-se-hidden", !palette.hasClass("csvd-se-hidden")),
    );
  };

  // Adding a choice.
  const add = new Setting(wrap).setClass("csvd-se-option-add");
  let addInput!: HTMLInputElement;
  const addValue = () => {
    const v = addInput.value.trim();
    if (!v || options.some((o) => o.value === v)) {
      addInput.addClass("is-invalid");
      return;
    }
    options.push({ value: v, color: nextColor() });
    addInput.value = "";
    addInput.removeClass("is-invalid");
    renderList();
    host.changed();
    addInput.focus();
  };
  add.addText((t) => {
    addInput = t.inputEl;
    t.setPlaceholder("New choice");
    t.inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addValue();
      }
    });
    t.onChange(() => addInput.removeClass("is-invalid"));
  });
  add.addButton((b) => b.setButtonText("Add").onClick(addValue));

  // Values already in the data.
  const found = new Setting(wrap)
    .setName("Values in the data")
    .setDesc(
      df.origKey === null
        ? "This field is new and has no values yet."
        : "Adds every value of this column that is not a choice yet.",
    );
  if (df.origKey !== null) {
    const key = df.origKey;
    found.addButton((b) =>
      b.setButtonText("Add values found in the data").onClick(() => {
        const sameType = host.db.field(key)?.type === field.type;
        const values = sameType
          ? host.db.choiceValues(key)
          : valuesInData(host.db.column(key), field.type === "multiselect");
        const known = new Set(options.map((o) => o.value));
        let added = 0;
        for (const v of values) {
          if (known.has(v)) continue;
          options.push({ value: v, color: nextColor() });
          known.add(v);
          added++;
        }
        found.setDesc(
          added === 0
            ? "Every value is already a choice."
            : `Added ${added} value${added === 1 ? "" : "s"}.`,
        );
        renderList();
        host.changed();
      }),
    );
  }

  renderList();
  return () => sortable?.destroy();
}
