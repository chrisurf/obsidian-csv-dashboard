/**
 * The bar above the table that picks a saved table view: “All fields” or a
 * named view with its own columns, filter and sort. A dot marks a view whose
 * columns, filter or sort were changed since it was saved; the menu saves,
 * updates, renames and deletes views and chooses the columns.
 */

import { Menu, setIcon } from "obsidian";
import { ALL_FIELDS } from "../data/tableViews";
import { FieldSchema, fieldLabel, TableView } from "../schema/types";

export interface TableViewBarHost {
  views: TableView[];
  /** The selected view; null for “All fields”. */
  active: TableView | null;
  /** Id of the view the database opens with; undefined for “All fields”. */
  defaultView: string | undefined;
  modified: boolean;
  /** Number of columns shown, of all fields. */
  shown: number;
  total: number;
  select(id: string | null): void;
  saveAsNew(): void;
  update(): void;
  revert(): void;
  chooseColumns(): void;
  /** Number of sort levels now (0: unsorted). */
  sortLevels: number;
  chooseSort(): void;
  /** The field the table is shown as a board by; null for rows. */
  board: FieldSchema | null;
  /** Fields a board can group by. */
  boardFields: FieldSchema[];
  setBoard(key: string | null): void;
  rename(): void;
  remove(): void;
  setDefault(id: string | null): void;
  /** Edits the values new records of the selected view start with. */
  editDefaults(): void;
}

export function renderTableViewBar(parent: HTMLElement, h: TableViewBarHost): void {
  const bar = parent.createDiv({ cls: "csvd-viewbar" });
  const name = h.active?.name ?? ALL_FIELDS;
  const picker = bar.createEl("button", {
    cls: "csvd-viewbar-picker",
    attr: {
      type: "button",
      "aria-label": `Segment: ${name}${h.modified ? " (changed)" : ""}`,
      "aria-haspopup": "menu",
    },
  });
  setIcon(picker.createSpan({ cls: "csvd-viewbar-icon" }), "layers");
  picker.createSpan({ cls: "csvd-viewbar-name", text: name });
  if (h.modified) picker.createSpan({ cls: "csvd-viewbar-dot" });
  setIcon(picker.createSpan({ cls: "csvd-viewbar-chevron" }), "chevron-down");
  picker.addEventListener("click", () => viewMenu(picker, h));

  if (h.modified) {
    const save = bar.createEl("button", {
      cls: "csvd-viewbar-save",
      text: h.active ? "Update segment" : "Save as segment",
      attr: { type: "button" },
    });
    save.addEventListener("click", () => (h.active ? h.update() : h.saveAsNew()));
  }

  const cols = bar.createEl("button", {
    cls: "csvd-viewbar-columns clickable-icon",
    attr: { type: "button", "aria-label": "Choose columns" },
  });
  setIcon(cols.createSpan({ cls: "csvd-viewbar-icon" }), "columns-3");
  cols.createSpan({ cls: "csvd-viewbar-colcount", text: `${h.shown} / ${h.total}` });
  cols.addEventListener("click", () => h.chooseColumns());

  const sort = bar.createEl("button", {
    cls: "csvd-viewbar-sort clickable-icon",
    attr: { type: "button", "aria-label": "Sort by several fields" },
  });
  setIcon(sort.createSpan({ cls: "csvd-viewbar-icon" }), "arrow-up-down");
  if (h.sortLevels > 0)
    sort.createSpan({ cls: "csvd-viewbar-colcount", text: String(h.sortLevels) });
  sort.toggleClass("is-active", h.sortLevels > 0);
  sort.addEventListener("click", () => h.chooseSort());

  const board = bar.createEl("button", {
    cls: "csvd-viewbar-sort csvd-viewbar-board clickable-icon",
    attr: {
      type: "button",
      "aria-label": h.board ? `Board by ${fieldLabel(h.board)}` : "Show as board",
      "aria-haspopup": "menu",
    },
  });
  setIcon(board.createSpan({ cls: "csvd-viewbar-icon" }), "kanban");
  if (h.board) board.createSpan({ cls: "csvd-viewbar-colcount", text: fieldLabel(h.board) });
  board.toggleClass("is-active", !!h.board);
  board.addEventListener("click", () => boardMenu(board, h));
}

/** Rows or a board, and the field the board's columns come from. */
function boardMenu(anchor: HTMLElement, h: TableViewBarHost): void {
  const menu = new Menu();
  menu.addItem((i) =>
    i
      .setTitle("Rows")
      .setIcon("table")
      .setChecked(!h.board)
      .onClick(() => h.setBoard(null)),
  );
  menu.addSeparator();
  if (h.boardFields.length === 0)
    menu.addItem((i) => i.setTitle("No field to group by").setDisabled(true));
  for (const f of h.boardFields)
    menu.addItem((i) =>
      i
        .setTitle(`Board by ${fieldLabel(f)}`)
        .setIcon("kanban")
        .setChecked(h.board?.key === f.key)
        .onClick(() => h.setBoard(f.key)),
    );
  const r = anchor.getBoundingClientRect();
  menu.showAtPosition({ x: r.left, y: r.bottom });
}

function viewMenu(anchor: HTMLElement, h: TableViewBarHost): void {
  const menu = new Menu();
  const label = (id: string | undefined, name: string) =>
    id === h.defaultView ? `${name} (default)` : name;
  menu.addItem((i) =>
    i
      .setTitle(label(undefined, ALL_FIELDS))
      .setIcon("table")
      .setChecked(!h.active)
      .onClick(() => h.select(null)),
  );
  for (const v of h.views) {
    menu.addItem((i) =>
      i
        .setTitle(label(v.id, v.name))
        .setIcon("layers")
        .setChecked(h.active?.id === v.id)
        .onClick(() => h.select(v.id)),
    );
  }
  menu.addSeparator();
  menu.addItem((i) =>
    i
      .setTitle("Save as new segment…")
      .setIcon("plus")
      .onClick(() => h.saveAsNew()),
  );
  if (h.active && h.modified) {
    menu.addItem((i) =>
      i
        .setTitle("Update this segment")
        .setIcon("save")
        .onClick(() => h.update()),
    );
  }
  if (h.modified) {
    menu.addItem((i) =>
      i
        .setTitle("Discard changes")
        .setIcon("undo-2")
        .onClick(() => h.revert()),
    );
  }
  menu.addItem((i) =>
    i
      .setTitle("Choose columns…")
      .setIcon("columns-3")
      .onClick(() => h.chooseColumns()),
  );
  menu.addItem((i) =>
    i
      .setTitle("Sort…")
      .setIcon("arrow-up-down")
      .onClick(() => h.chooseSort()),
  );
  const activeId = h.active?.id;
  if (activeId !== h.defaultView) {
    menu.addItem((i) =>
      i
        .setTitle("Open with this segment")
        .setIcon("star")
        .onClick(() => h.setDefault(activeId ?? null)),
    );
  }
  if (h.active) {
    menu.addSeparator();
    menu.addItem((i) =>
      i
        .setTitle("Defaults for new records…")
        .setIcon("list-plus")
        .onClick(() => h.editDefaults()),
    );
    menu.addItem((i) =>
      i
        .setTitle("Rename segment…")
        .setIcon("pencil")
        .onClick(() => h.rename()),
    );
    menu.addItem((i) => {
      i.setTitle("Delete segment…")
        .setIcon("trash-2")
        .onClick(() => h.remove());
      i.setWarning(true);
    });
  }
  const r = anchor.getBoundingClientRect();
  menu.showAtPosition({ x: r.left, y: r.bottom });
}
