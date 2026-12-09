/**
 * "Show only when…": sets, edits or removes the condition of a form section.
 * Works on a copy; nothing changes until Save.
 */

import { App, Modal, setIcon } from "obsidian";
import type { Database } from "../data/database";
import {
  describeRule,
  MULTI_VALUE_OPS,
  OP_LABELS,
  operatorsFor,
  VALUELESS_OPS,
} from "../schema/conditions";
import { splitList } from "../schema/format";
import {
  ConditionOp,
  FieldSchema,
  fieldLabel,
  isVirtualField,
  LayoutSection,
  SectionCondition,
  SectionRule,
} from "../schema/types";

/** Opens the editor; `onDone` gets the new rule (undefined = always shown). */
export function editSectionCondition(
  app: App,
  db: Database,
  section: LayoutSection,
  onDone: (rule: SectionRule | undefined) => void,
): void {
  new SectionConditionModal(app, db, section, onDone).open();
}

class SectionConditionModal extends Modal {
  private rule: SectionRule;
  private readonly existing: boolean;

  constructor(
    app: App,
    private db: Database,
    private section: LayoutSection,
    private onDone: (rule: SectionRule | undefined) => void,
  ) {
    super(app);
    this.existing = !!section.showWhen?.conditions?.length;
    this.rule = section.showWhen
      ? (JSON.parse(JSON.stringify(section.showWhen)) as SectionRule)
      : { conditions: [] };
    if (this.rule.conditions.length === 0) {
      const first = this.candidates()[0];
      if (first) this.rule.conditions.push(this.newCondition(first));
    }
  }

  onOpen(): void {
    const name = this.section.title.trim() || "this section";
    this.setTitle(`Show “${name}” only when…`);
    this.modalEl.addClass("csvd-modal", "csvd-cond-modal");
    this.renderBody();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  /** Fields a condition can test: every field with a column, outside this section. */
  private candidates(): FieldSchema[] {
    const own = new Set(this.section.items.map((it) => it.key));
    return this.db.schema.fields.filter((f) => !own.has(f.key) && !isVirtualField(f));
  }

  private newCondition(field: FieldSchema): SectionCondition {
    const op = operatorsFor(field)[0];
    const values = VALUELESS_OPS.includes(op) ? undefined : this.choices(field).slice(0, 1);
    return { field: field.key, op, values };
  }

  /** Values offered for a field: its choices and what the column holds. */
  private choices(field: FieldSchema): string[] {
    if (field.type === "select" || field.type === "multiselect") {
      return this.db.choiceValues(field.key);
    }
    return [];
  }

  private renderBody(): void {
    const el = this.contentEl;
    el.empty();
    const fields = this.candidates();
    if (fields.length === 0) {
      el.createEl("p", { text: "There are no fields outside this section to test." });
      this.renderButtons(el);
      return;
    }
    el.createEl("p", {
      cls: "csvd-cond-intro",
      text: "The section is hidden while the condition does not hold. Values in its fields are kept.",
    });

    if (this.rule.conditions.length > 1) {
      const matchRow = el.createDiv({ cls: "csvd-cond-match" });
      matchRow.createSpan({ text: "Show when" });
      const match = matchRow.createEl("select", { cls: "dropdown" });
      match.createEl("option", { value: "all", text: "all conditions hold" });
      match.createEl("option", { value: "any", text: "any condition holds" });
      match.value = this.rule.match ?? "all";
      match.addEventListener("change", () => {
        this.rule.match = match.value === "any" ? "any" : undefined;
      });
    }

    const list = el.createDiv({ cls: "csvd-cond-list" });
    this.rule.conditions.forEach((c, i) => this.renderCondition(list, c, i, fields));

    const add = el.createEl("button", { cls: "csvd-cond-add", attr: { type: "button" } });
    setIcon(add.createSpan(), "plus");
    add.createSpan({ text: "Add condition" });
    add.addEventListener("click", () => {
      this.rule.conditions.push(this.newCondition(fields[0]));
      this.renderBody();
    });

    this.renderButtons(el);
  }

  private renderCondition(
    parent: HTMLElement,
    c: SectionCondition,
    index: number,
    fields: FieldSchema[],
  ): void {
    const row = parent.createDiv({ cls: "csvd-cond-row" });
    const field = fields.find((f) => f.key === c.field) ?? fields[0];

    const fieldSel = row.createEl("select", {
      cls: "dropdown csvd-cond-field",
      attr: { "aria-label": "Field" },
    });
    for (const f of fields) fieldSel.createEl("option", { value: f.key, text: fieldLabel(f) });
    fieldSel.value = field.key;
    fieldSel.addEventListener("change", () => {
      const next = fields.find((f) => f.key === fieldSel.value);
      if (next) this.rule.conditions[index] = this.newCondition(next);
      this.renderBody();
    });

    const ops = operatorsFor(field);
    if (!ops.includes(c.op)) c.op = ops[0];
    const opSel = row.createEl("select", {
      cls: "dropdown csvd-cond-op",
      attr: { "aria-label": "Operator" },
    });
    for (const op of ops) opSel.createEl("option", { value: op, text: OP_LABELS[op] });
    opSel.value = c.op;
    opSel.addEventListener("change", () => {
      c.op = opSel.value as ConditionOp;
      if (VALUELESS_OPS.includes(c.op)) c.values = undefined;
      else if (!MULTI_VALUE_OPS.includes(c.op)) c.values = (c.values ?? []).slice(0, 1);
      this.renderBody();
    });

    const remove = row.createEl("button", {
      cls: "clickable-icon csvd-cond-remove",
      attr: { "aria-label": "Remove condition", type: "button" },
    });
    setIcon(remove, "x");
    remove.addEventListener("click", () => {
      this.rule.conditions.splice(index, 1);
      this.renderBody();
    });

    if (!VALUELESS_OPS.includes(c.op)) this.renderValue(row, c, field);
  }

  private renderValue(row: HTMLElement, c: SectionCondition, field: FieldSchema): void {
    const wrap = row.createDiv({ cls: "csvd-cond-value" });
    const choices = this.choices(field);
    const many = MULTI_VALUE_OPS.includes(c.op);
    const current = c.values ?? [];

    if (choices.length > 0 && many) {
      // Several values: tap the choices to include them.
      const chips = wrap.createDiv({ cls: "csvd-cond-choices" });
      for (const v of choices) {
        const chip = chips.createEl("button", {
          cls: "csvd-cond-choice",
          text: v,
          attr: { type: "button", "aria-pressed": String(current.includes(v)) },
        });
        chip.toggleClass("is-active", current.includes(v));
        chip.addEventListener("click", () => {
          const set = new Set(c.values ?? []);
          if (set.has(v)) set.delete(v);
          else set.add(v);
          c.values = choices.filter((x) => set.has(x));
          chip.toggleClass("is-active", set.has(v));
          chip.setAttr("aria-pressed", String(set.has(v)));
        });
      }
      return;
    }
    if (choices.length > 0) {
      const sel = wrap.createEl("select", {
        cls: "dropdown",
        attr: { "aria-label": "Value" },
      });
      const list = current[0] && !choices.includes(current[0]) ? [current[0], ...choices] : choices;
      for (const v of list) sel.createEl("option", { value: v, text: v });
      sel.value = current[0] ?? choices[0];
      c.values = [sel.value];
      sel.addEventListener("change", () => (c.values = [sel.value]));
      return;
    }
    const input = wrap.createEl("input", {
      type: "text",
      value: current.join(", "),
      attr: {
        "aria-label": "Value",
        placeholder: many ? "Values, separated by commas" : "Value",
      },
    });
    input.addEventListener("input", () => {
      c.values = many ? splitList(input.value) : [input.value];
    });
  }

  private renderButtons(el: HTMLElement): void {
    const bar = el.createDiv({ cls: "modal-button-container" });
    if (this.existing) {
      const off = bar.createEl("button", { cls: "mod-warning", text: "Always show" });
      off.addEventListener("click", () => {
        this.onDone(undefined);
        this.close();
      });
    }
    const cancel = bar.createEl("button", { text: "Cancel" });
    cancel.addEventListener("click", () => this.close());
    const save = bar.createEl("button", { cls: "mod-cta", text: "Save" });
    save.addEventListener("click", () => {
      const conditions = this.rule.conditions.filter(
        (c) => VALUELESS_OPS.includes(c.op) || (c.values ?? []).some((v) => v.trim() !== ""),
      );
      const rule: SectionRule | undefined =
        conditions.length > 0 ? { ...this.rule, conditions } : undefined;
      if (rule && rule.match !== "any") delete rule.match;
      this.onDone(rule);
      this.close();
    });
  }
}

/** Badge text for the layout editor, e.g. "Only when Status is Lent out". */
export function conditionBadge(db: Database, rule: SectionRule): string {
  return `Only when ${describeRule(rule, db.schema.fields)}`;
}
