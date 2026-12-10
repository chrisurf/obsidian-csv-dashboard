/**
 * A board: groups of records as columns side by side, each record a small
 * card. Used by the dashboard's `[!board]` widget and the table shown as a
 * board. Dragging a card to another column changes the grouped field, when
 * the caller allows it (SortableJS — mouse and touch).
 */

import { setIcon } from "obsidian";
import Sortable from "sortablejs";
import type { RecordGroup } from "../data/groups";

export interface BoardOptions {
  groups: RecordGroup[];
  /** Cards per column before "+ 4 more"; Infinity for all. */
  limit: number;
  /** Whether a column shows all its cards ("+ 4 more" was clicked). */
  expanded(key: string): boolean;
  onMore(key: string): void;
  /** Whether a column is folded to its heading. */
  collapsed(key: string): boolean;
  onToggle(key: string): void;
  /** Fills a card with the record's title and fields. */
  card(row: number, el: HTMLElement): void;
  /** Name of a record, for the card's label. */
  name(row: number): string;
  open(row: number, evt: MouseEvent | KeyboardEvent): void;
  /** Moves a record from one group to another; unset: cards can't be dragged. */
  move?: (row: number, from: string, to: string) => void;
}

/** Renders the board into `parent`; returns a function that ends dragging. */
export function renderBoard(parent: HTMLElement, o: BoardOptions): () => void {
  const board = parent.createDiv({ cls: "csvd-board" });
  const sortables: Sortable[] = [];
  if (o.groups.length === 0) {
    board.createDiv({ cls: "csvd-widget-caption", text: "No records" });
    return () => undefined;
  }
  for (const g of o.groups) {
    const folded = o.collapsed(g.key);
    const col = board.createDiv({ cls: "csvd-board-column" });
    col.toggleClass("is-collapsed", folded);
    col.toggleClass("is-empty-group", g.key === "");
    if (g.color) col.dataset.color = g.color;
    const head = col.createEl("button", {
      cls: "csvd-board-head",
      attr: { type: "button", "aria-expanded": String(!folded) },
    });
    setIcon(
      head.createSpan({ cls: "csvd-board-chevron" }),
      folded ? "chevron-right" : "chevron-down",
    );
    head.createSpan({ cls: "csvd-board-dot" });
    head.createSpan({ cls: "csvd-board-title", text: g.label });
    head.createSpan({ cls: "csvd-count", text: String(g.rows.length) });
    head.addEventListener("click", () => o.onToggle(g.key));
    if (folded) continue;

    const list = col.createDiv({ cls: "csvd-board-cards" });
    list.dataset.group = g.key;
    const all = o.expanded(g.key);
    const shown = all ? g.rows : g.rows.slice(0, o.limit);
    for (const row of shown) {
      const card = list.createDiv({
        cls: "csvd-board-card",
        attr: { tabindex: "0", role: "button", "aria-label": `Open ${o.name(row)}` },
      });
      card.dataset.row = String(row);
      o.card(row, card);
      card.addEventListener("click", (evt) => o.open(row, evt));
      card.addEventListener("keydown", (evt) => {
        if (evt.key === "Enter" || evt.key === " ") {
          evt.preventDefault();
          o.open(row, evt);
        }
      });
    }
    const hidden = g.rows.length - shown.length;
    if (hidden > 0) {
      const more = col.createEl("button", {
        cls: "csvd-board-more",
        text: `+ ${hidden} more`,
        attr: { type: "button" },
      });
      more.addEventListener("click", () => o.onMore(g.key));
    }
    if (o.move) {
      const move = o.move;
      sortables.push(
        Sortable.create(list, {
          group: "csvd-board",
          animation: 150,
          // On touch a card moves after a short hold; a swipe scrolls the board.
          delay: 200,
          delayOnTouchOnly: true,
          ghostClass: "is-ghost",
          chosenClass: "is-chosen",
          onEnd: (evt) => {
            const from = evt.from.dataset.group ?? "";
            const to = evt.to.dataset.group ?? "";
            const row = Number(evt.item.dataset.row);
            if (from === to || !Number.isInteger(row)) return;
            move(row, from, to);
          },
        }),
      );
    }
  }
  return () => sortables.forEach((s) => s.destroy());
}
