/**
 * Settings of a relation field: target database, shown field, to-many, and
 * a fix for targets without an ID field.
 */

import { Notice, Setting } from "obsidian";
import { fieldLabel } from "../schema/types";
import { notice } from "./controls";
import { DraftField } from "./draft";
import { EditorHost } from "./host";

export function renderRelationEditor(host: EditorHost, el: HTMLElement, df: DraftField): void {
  const rel = df.field.relation ?? (df.field.relation = { target: "" });
  const siblings = host.plugin.store.siblingFiles(host.file);
  const names = siblings.map((f) => f.name);

  if (siblings.length === 0) {
    notice(
      el,
      "warning",
      "There are no other CSV files in this folder. A relation links to a database in the same folder.",
    );
  }

  new Setting(el)
    .setName("Linked database")
    .setDesc("The CSV file in this folder whose records this field links to.")
    .addDropdown((d) => {
      d.addOption("", "Choose a file…");
      for (const n of names) d.addOption(n, n.replace(/\.csv$/i, ""));
      if (rel.target && !names.includes(rel.target))
        d.addOption(rel.target, `${rel.target} (not found)`);
      d.setValue(rel.target);
      d.onChange((v) => {
        rel.target = v;
        delete rel.displayField;
        host.changed(true);
        void renderTarget();
      });
    });

  new Setting(el)
    .setName("Link to several records")
    .setDesc("Stores several linked records, separated by commas.")
    .addToggle((t) =>
      t.setValue(rel.multiple === true).onChange((v) => {
        if (v) rel.multiple = true;
        else delete rel.multiple;
        host.changed();
      }),
    );

  const targetEl = el.createDiv("csvd-se-relation-target");
  let token = 0;

  const renderTarget = async (): Promise<void> => {
    const mine = ++token;
    targetEl.empty();
    if (!rel.target) return;
    const file = siblings.find((f) => f.name === rel.target);
    if (!file) {
      notice(targetEl, "error", `“${rel.target}” is not in this folder.`);
      return;
    }
    let target;
    try {
      target = await host.plugin.store.load(file);
    } catch {
      if (mine === token) notice(targetEl, "error", `“${file.name}” could not be read.`);
      return;
    }
    if (mine !== token) return;

    const titleKey = target.schema.titleField;
    const titleField = titleKey ? target.field(titleKey) : undefined;
    new Setting(targetEl)
      .setName("Shown field")
      .setDesc("What the picker and the card show for a linked record.")
      .addDropdown((d) => {
        d.addOption("", titleField ? `Title field (${fieldLabel(titleField)})` : "Title field");
        for (const f of target.schema.fields) d.addOption(f.key, fieldLabel(f));
        d.setValue(rel.displayField && target.field(rel.displayField) ? rel.displayField : "");
        d.onChange((v) => {
          if (v) rel.displayField = v;
          else delete rel.displayField;
          host.changed();
        });
      });

    if (!target.schema.idField) {
      const box = notice(
        targetEl,
        "warning",
        `${file.basename} has no ID field. A relation stores the ID of the linked record, so the target needs one.`,
      );
      new Setting(box).addButton((b) =>
        b
          .setButtonText(`Add ID column to ${file.basename}`)
          .setCta()
          .onClick(async () => {
            b.setDisabled(true);
            try {
              target.addIdColumn();
              await host.plugin.store.save(file, target);
              new Notice(`Added an ID column to ${file.basename}.`);
            } catch (e) {
              new Notice(
                `Could not change ${file.basename}: ${e instanceof Error ? e.message : String(e)}`,
              );
            }
            await renderTarget();
          }),
      );
    }
  };

  void renderTarget();
}
