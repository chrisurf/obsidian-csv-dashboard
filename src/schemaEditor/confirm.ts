import { App, Modal, Setting } from "obsidian";

class ConfirmModal extends Modal {
  private confirmed = false;

  constructor(
    app: App,
    private title: string,
    private message: string,
    private action: string,
    private warning: boolean,
    private done: (ok: boolean) => void,
  ) {
    super(app);
  }

  onOpen(): void {
    this.setTitle(this.title);
    this.modalEl.addClass("csvd-se-confirm");
    this.contentEl.createEl("p", { text: this.message });
    new Setting(this.contentEl)
      .addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
      .addButton((b) => {
        b.setButtonText(this.action).onClick(() => {
          this.confirmed = true;
          this.close();
        });
        if (this.warning) b.buttonEl.addClass("mod-warning");
        else b.setCta();
      });
  }

  onClose(): void {
    this.contentEl.empty();
    this.done(this.confirmed);
  }
}

/** A small yes/no dialog. Resolves to true when the action was confirmed. */
export function confirmAction(
  app: App,
  title: string,
  message: string,
  action: string,
  warning = false,
): Promise<boolean> {
  return new Promise((resolve) =>
    new ConfirmModal(app, title, message, action, warning, resolve).open(),
  );
}
