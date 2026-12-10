/**
 * Settings of a relation field: target database, shown field, to-many, and
 * a fix for targets without an ID field.
 */

import { Notice, Setting } from "obsidian";
import { fieldLabel } from "../schema/types";
import { notice } from "./controls";
import { DraftField } from "./draft";
import { relationTargetFor } from "../schema/relations";
import { EditorHost } from "./host";

export function renderRelationEditor(host: EditorHost, el: HTMLElement, df: DraftField): void {
  const rel = df.field.relation ?? (df.field.relation = { target: "" });
  const store = host.plugin.store;
  const here = host.file;
  // Same folder first, then the rest of the vault with its folder shown.
  const siblings = store.siblingFiles(here);
  const others = store
    .allCsvFiles()
    .filter((f) => f.path !== here.path && f.parent?.path !== here.parent?.path);
  // The database itself first: records that point to records of the same
  // list (a lesson that requires another lesson).
  const options = [
    { file: here, label: `This database (${here.basename})` },
    ...siblings.map((f) => ({ file: f, label: f.basename })),
    ...others.map((f) => ({ file: f, label: `${f.basename} — ${f.parent?.path || "/"}` })),
  ].map((o) => ({ ...o, value: relationTargetFor(here.path, o.file.path) }));
  const current = rel.target ? store.resolveRelation(here, rel.target) : null;

  new Setting(el)
    .setName("Linked database")
    .setDesc(
      "The database whose records this field links to: this one, a file in this folder, or one elsewhere (shown with its folder).",
    )
    .addDropdown((d) => {
      d.addOption("", "Choose a file…");
      for (const o of options) d.addOption(o.value, o.label);
      const match = current ? options.find((o) => o.file.path === current.path) : undefined;
      if (rel.target && !match) d.addOption(rel.target, `${rel.target} (not found)`);
      d.setValue(match ? match.value : rel.target);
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

  new Setting(el)
    .setName("Name of the other direction")
    .setDesc(
      "The heading on the linked record's card, e.g. “Required by” for a field “Requires”. Empty: the database's name, or for links within this database “Linked here as …”.",
    )
    .addText((t) =>
      t
        .setPlaceholder("Required by")
        .setValue(rel.inverse ?? "")
        .onChange((v) => {
          if (v.trim()) rel.inverse = v.trim();
          else delete rel.inverse;
          host.changed();
        }),
    );

  const targetEl = el.createDiv("csvd-se-relation-target");
  let token = 0;

  const renderTarget = async (): Promise<void> => {
    const mine = ++token;
    targetEl.empty();
    if (!rel.target) return;
    const file = store.resolveRelation(here, rel.target);
    if (!file) {
      notice(targetEl, "error", `“${rel.target}” is not found.`);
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
