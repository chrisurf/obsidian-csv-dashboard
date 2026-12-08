/**
 * Small building blocks for the field configurator's settings rows.
 */

import { Setting, TextComponent } from "obsidian";

export const CUSTOM = "__custom__";

export interface Choice {
  value: string;
  label: string;
}

/**
 * A dropdown with a "Custom" entry that reveals a text input. `current`
 * outside of the choices selects "Custom". An empty text means unset.
 */
export function dropdownWithCustom(
  setting: Setting,
  choices: Choice[],
  current: string | undefined,
  onChange: (value: string | undefined) => void,
  customPlaceholder = "",
): void {
  const value = current ?? "";
  const known = choices.some((c) => c.value === value);
  let text: TextComponent | undefined;
  setting.addDropdown((d) => {
    for (const c of choices) d.addOption(c.value, c.label);
    d.addOption(CUSTOM, "Custom…");
    d.setValue(known ? value : CUSTOM);
    d.onChange((v) => {
      const custom = v === CUSTOM;
      text?.inputEl.toggleClass("csvd-se-hidden", !custom);
      if (custom) {
        text?.inputEl.focus();
        onChange(text?.getValue().trim() || undefined);
      } else {
        onChange(v || undefined);
      }
    });
  });
  setting.addText((t) => {
    text = t;
    t.setPlaceholder(customPlaceholder);
    t.setValue(known ? "" : value);
    t.inputEl.addClass("csvd-se-custom-input");
    t.inputEl.toggleClass("csvd-se-hidden", known);
    t.onChange((v) => onChange(v.trim() || undefined));
  });
}

/** A number input; empty means unset. */
export function numberInput(
  setting: Setting,
  current: number | undefined,
  onChange: (value: number | undefined) => void,
  placeholder = "",
  opts: { min?: number; max?: number; step?: string } = {},
): void {
  setting.addText((t) => {
    t.inputEl.type = "number";
    t.inputEl.addClass("csvd-se-number");
    if (opts.min !== undefined) t.inputEl.min = String(opts.min);
    if (opts.max !== undefined) t.inputEl.max = String(opts.max);
    t.inputEl.step = opts.step ?? "any";
    t.setPlaceholder(placeholder);
    t.setValue(current === undefined ? "" : String(current));
    t.onChange((v) => {
      const n = v.trim() === "" ? undefined : Number(v);
      onChange(n === undefined || Number.isFinite(n) ? n : undefined);
    });
  });
}

/** A text input bound to an optional string property. */
export function textInput(
  setting: Setting,
  current: string | undefined,
  onChange: (value: string | undefined) => void,
  placeholder = "",
): TextComponent {
  let out!: TextComponent;
  setting.addText((t) => {
    out = t;
    t.setPlaceholder(placeholder);
    t.setValue(current ?? "");
    t.onChange((v) => onChange(v === "" ? undefined : v));
  });
  return out;
}

/** A callout-like message box. */
export function notice(
  el: HTMLElement,
  kind: "info" | "warning" | "error",
  text: string,
): HTMLElement {
  return el.createDiv({ cls: `csvd-se-message is-${kind}`, text });
}
