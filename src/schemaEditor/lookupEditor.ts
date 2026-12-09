/**
 * Settings of a lookup field: the relation it reads through and the field of
 * the linked record it shows.
 */

import { Setting } from "obsidian";
import { lookupChoices } from "../data/lookup";
import { fieldLabel, TYPE_INFO } from "../schema/types";
import { notice } from "./controls";
import { DraftField, draftRelations } from "./draft";
import { EditorHost } from "./host";

export function renderLookupEditor(host: EditorHost, el: HTMLElement, df: DraftField): void {
  const lookup = df.field.lookup ?? (df.field.lookup = { relation: "", field: "" });
  const relations = draftRelations(host.draft);

  el.createDiv({
    cls: "csvd-se-hint",
    text: "A lookup shows a value of the linked record, for example the country of a book's author. It is computed when shown and never written into the file, so the value is kept in one place.",
  });

  if (relations.length === 0) {
    notice(
      el,
      "warning",
      "This database has no relation field yet. Add a relation first; a lookup reads through it.",
    );
    return;
  }

  new Setting(el)
    .setName("Relation")
    .setDesc("The relation field whose linked record the value comes from.")
    .addDropdown((d) => {
      d.addOption("", "Choose a relation…");
      for (const r of relations) d.addOption(r.field.key, fieldLabel(r.field));
      if (lookup.relation && !relations.some((r) => r.field.key === lookup.relation))
        d.addOption(lookup.relation, `${lookup.relation} (not found)`);
      d.setValue(lookup.relation);
      d.onChange((v) => {
        lookup.relation = v;
        lookup.field = "";
        host.changed(true);
        void renderTarget();
      });
    });

  const targetEl = el.createDiv("csvd-se-lookup-target");
  let token = 0;

  const renderTarget = async (): Promise<void> => {
    const mine = ++token;
    targetEl.empty();
    const rel = relations.find((r) => r.field.key === lookup.relation)?.field.relation;
    if (!rel?.target) {
      if (lookup.relation)
        notice(targetEl, "info", "Choose the linked database of this relation first.");
      return;
    }
    const file = host.plugin.store.resolveRelation(host.file, rel.target);
    if (!file) {
      notice(targetEl, "error", `“${rel.target}” is not found.`);
      return;
    }
    let target;
    try {
      target = file.path === host.file.path ? host.db : await host.plugin.store.load(file);
    } catch {
      if (mine === token) notice(targetEl, "error", `“${file.name}” could not be read.`);
      return;
    }
    if (mine !== token) return;
    const choices = lookupChoices(target);
    new Setting(targetEl)
      .setName("Field to show")
      .setDesc(`A field of ${target.schema.name ?? file.basename}. Its type and format are used.`)
      .addDropdown((d) => {
        d.addOption("", "Choose a field…");
        for (const f of choices)
          d.addOption(f.key, `${fieldLabel(f)} (${TYPE_INFO[f.type].label.toLowerCase()})`);
        if (lookup.field && !choices.some((f) => f.key === lookup.field))
          d.addOption(lookup.field, `${lookup.field} (not found)`);
        d.setValue(lookup.field);
        d.onChange((v) => {
          lookup.field = v;
          host.changed(true);
        });
      });
  };

  void renderTarget();
}
