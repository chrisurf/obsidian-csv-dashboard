import { App, Modal } from "obsidian";

export interface ConfirmChoice<T extends string> {
  id: T;
  label: string;
  cta?: boolean;
  warning?: boolean;
}

/** Asks a question with a few buttons; resolves with the chosen id (or null). */
export function confirm<T extends string>(
  app: App,
  title: string,
  message: string,
  choices: ConfirmChoice<T>[],
): Promise<T | null> {
  return new Promise((resolve) => {
    let answered = false;
    const modal = new (class extends Modal {
      onOpen() {
        this.setTitle(title);
        this.modalEl.addClass("csvd-modal", "csvd-confirm");
        this.contentEl.createEl("p", { text: message });
        const row = this.contentEl.createDiv({ cls: "modal-button-container" });
        for (const c of choices) {
          const b = row.createEl("button", { text: c.label });
          if (c.cta) b.addClass("mod-cta");
          if (c.warning) b.addClass("mod-warning");
          b.addEventListener("click", () => {
            answered = true;
            resolve(c.id);
            this.close();
          });
        }
      }
      onClose() {
        this.contentEl.empty();
        if (!answered) resolve(null);
      }
    })(app);
    modal.open();
  });
}
