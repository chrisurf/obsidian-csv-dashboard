/**
 * The bar at the bottom of the form and card views:
 * first · previous · “3 of 12” (tap to type a number) · next · last.
 */

import { setIcon } from "obsidian";

export interface NavigatorOptions {
  /** Index of the shown record (−1 for a new, unsaved record). */
  index: number;
  total: number;
  /** All records of the database, when a filter limits `total`. */
  filteredFrom?: number;
  onGo: (index: number) => void;
}

export function renderNavigator(parent: HTMLElement, opts: NavigatorOptions): HTMLElement {
  const nav = parent.createDiv({
    cls: "csvd-nav",
    attr: { role: "navigation", "aria-label": "Records" },
  });
  const { index, total } = opts;
  const btn = (icon: string, label: string, target: number, disabled: boolean) => {
    const b = nav.createEl("button", {
      cls: "csvd-nav-btn clickable-icon",
      attr: { "aria-label": label, type: "button" },
    });
    setIcon(b, icon);
    b.toggleClass("is-disabled", disabled);
    if (disabled) b.setAttr("disabled", "true");
    else b.addEventListener("click", () => opts.onGo(target));
    return b;
  };
  const isNew = index < 0;
  btn("chevrons-left", "First record", 0, total === 0 || index === 0);
  btn("chevron-left", "Previous record", isNew ? total - 1 : index - 1, total === 0 || index === 0);

  const pos = nav.createDiv({ cls: "csvd-nav-pos" });
  const label = pos.createEl("button", {
    cls: "csvd-nav-label",
    attr: { type: "button", "aria-label": "Go to record number" },
  });
  if (isNew) label.setText(total ? `New · ${total} saved` : "New record");
  else if (total === 0) label.setText("No records");
  else {
    label.createSpan({ cls: "csvd-nav-current", text: String(index + 1) });
    label.createSpan({ cls: "csvd-nav-of", text: ` of ${total}` });
  }
  if (opts.filteredFrom !== undefined) {
    pos.addClass("is-filtered");
    const tip = `Filtered: ${total} of ${opts.filteredFrom} records`;
    setIcon(label.createSpan({ cls: "csvd-nav-filtered", attr: { "aria-label": tip } }), "filter");
    label.setAttr("aria-label", `Go to record number (${tip.toLowerCase()})`);
  }
  label.addEventListener("click", () => {
    if (total === 0) return;
    label.addClass("csvd-hidden");
    const input = pos.createEl("input", {
      cls: "csvd-nav-input",
      type: "number",
      value: String(Math.max(1, index + 1)),
      attr: { min: "1", max: String(total), inputmode: "numeric", "aria-label": "Record number" },
    });
    input.focus();
    input.select();
    const done = (go: boolean) => {
      const n = Number(input.value);
      input.remove();
      label.removeClass("csvd-hidden");
      if (go && Number.isFinite(n)) opts.onGo(Math.max(0, Math.min(total - 1, Math.round(n) - 1)));
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") done(true);
      if (e.key === "Escape") done(false);
    });
    input.addEventListener("blur", () => done(true));
  });
  const slider = pos.createDiv({ cls: "csvd-nav-progress" });
  slider.createDiv({ cls: "csvd-nav-progress-bar" }).setCssProps({
    width: total > 0 && !isNew ? `${((index + 1) / total) * 100}%` : "0%",
  });

  btn("chevron-right", "Next record", index + 1, isNew || index >= total - 1);
  btn("chevrons-right", "Last record", total - 1, total === 0 || index === total - 1);
  return nav;
}
