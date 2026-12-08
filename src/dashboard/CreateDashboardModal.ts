/**
 * "Create dashboard": pick the CSV files of a folder, name them and choose
 * how each opens; writes a dashboard note and opens it.
 */

import {
  App,
  ButtonComponent,
  DropdownComponent,
  Modal,
  Setting,
  TextComponent,
  TFile,
} from "obsidian";
import { Database } from "../data/database";
import { ViewMode, VIEW_MODES } from "../schema/types";
import { TemplateEntry } from "./template";

export interface DashboardCandidate {
  file: TFile;
  db: Database;
  name: string;
  icon: string;
}

export interface DashboardChoice {
  noteName: string;
  entries: (Omit<TemplateEntry, "link"> & { file: TFile })[];
}

const MODE_LABELS: Record<ViewMode, string> = { card: "Cards", table: "Table", form: "Form" };

export class CreateDashboardModal extends Modal {
  constructor(
    app: App,
    private folderName: string,
    private candidates: DashboardCandidate[],
    private defaultView: ViewMode,
    private onSubmit: (choice: DashboardChoice) => Promise<void>,
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    this.modalEl.addClass("csvd-create-dashboard-modal");
    this.setTitle(`Create dashboard for ${this.folderName}`);

    const rows = this.candidates.map((c) => ({ ...c, include: true, openAs: this.defaultView }));

    contentEl.createDiv({
      cls: "setting-item-description",
      text: "Choose the databases to show and how a click opens them.",
    });
    const list = contentEl.createDiv({ cls: "csvd-create-dashboard-list" });
    const head = list.createDiv({ cls: "csvd-create-dashboard-row csvd-create-dashboard-head" });
    head.createSpan();
    head.createSpan({ text: "Name" });
    head.createSpan({ text: "Open as" });

    let submit: ButtonComponent | null = null;
    const update = () => submit?.setDisabled(!rows.some((r) => r.include));

    for (const r of rows) {
      const row = list.createDiv({ cls: "csvd-create-dashboard-row" });
      const check = row.createEl("input", {
        type: "checkbox",
        attr: { "aria-label": `Include ${r.file.name}` },
      });
      check.checked = true;
      const nameCell = row.createDiv({ cls: "csvd-create-dashboard-name" });
      const text = new TextComponent(nameCell).setValue(r.name).onChange((v) => (r.name = v));
      text.inputEl.setAttr("aria-label", `Name of ${r.file.name}`);
      nameCell.createDiv({ cls: "csvd-create-dashboard-file", text: r.file.name });
      const dd = new DropdownComponent(row);
      for (const m of VIEW_MODES) dd.addOption(m, MODE_LABELS[m]);
      dd.setValue(r.openAs).onChange((v) => (r.openAs = v as ViewMode));
      check.addEventListener("change", () => {
        r.include = check.checked;
        row.toggleClass("is-excluded", !check.checked);
        text.setDisabled(!check.checked);
        dd.setDisabled(!check.checked);
        update();
      });
    }

    let noteName = "Dashboard";
    new Setting(contentEl)
      .setName("Note name")
      .setDesc("The dashboard is saved as a note in this folder.")
      .addText((t) => t.setValue(noteName).onChange((v) => (noteName = v)));

    new Setting(contentEl)
      .addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
      .addButton((b) => {
        submit = b;
        b.setButtonText("Create")
          .setCta()
          .onClick(async () => {
            const chosen = rows.filter((r) => r.include);
            if (chosen.length === 0) return;
            b.setDisabled(true);
            try {
              await this.onSubmit({
                noteName: noteName.trim() || "Dashboard",
                entries: chosen.map((r) => ({
                  file: r.file,
                  db: r.db,
                  name: r.name.trim() || r.file.basename,
                  openAs: r.openAs,
                  icon: r.icon,
                })),
              });
              this.close();
            } finally {
              b.setDisabled(false);
            }
          });
      });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
