import { App, Modal, TextComponent } from "obsidian";

export interface NamePrompt {
  title: string;
  label?: string;
  value?: string;
  placeholder?: string;
  submit: string;
  /** Why a name can't be used, or null when it can. */
  check?: (name: string) => string | null;
}

/** Asks for a name; resolves with it (trimmed) or null when cancelled. */
export function askName(app: App, o: NamePrompt): Promise<string | null> {
  return new Promise((resolve) => {
    let answered = false;
    const modal = new (class extends Modal {
      onOpen() {
        this.setTitle(o.title);
        this.modalEl.addClass("csvd-modal", "csvd-name-modal");
        const field = this.contentEl.createDiv({ cls: "csvd-name-field" });
        if (o.label) field.createEl("label", { cls: "csvd-name-label", text: o.label });
        const text = new TextComponent(field)
          .setValue(o.value ?? "")
          .setPlaceholder(o.placeholder ?? "");
        text.inputEl.addClass("csvd-name-input");
        text.inputEl.setAttr("aria-label", o.label ?? o.title);
        const error = field.createDiv({ cls: "csvd-name-error" });

        const row = this.contentEl.createDiv({ cls: "modal-button-container" });
        const cancel = row.createEl("button", { text: "Cancel" });
        cancel.addEventListener("click", () => this.close());
        const ok = row.createEl("button", { cls: "mod-cta", text: o.submit });

        const problem = () => o.check?.(text.getValue()) ?? (text.getValue().trim() ? null : "");
        const update = () => {
          const p = problem();
          error.setText(p && text.getValue().trim() ? p : "");
          ok.toggleAttribute("disabled", p !== null);
        };
        const submit = () => {
          if (problem() !== null) return;
          answered = true;
          resolve(text.getValue().trim());
          this.close();
        };
        text.onChange(update);
        text.inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !e.isComposing) {
            e.preventDefault();
            submit();
          }
        });
        ok.addEventListener("click", submit);
        update();
        window.setTimeout(() => text.inputEl.select(), 0);
      }
      onClose() {
        this.contentEl.empty();
        if (!answered) resolve(null);
      }
    })(app);
    modal.open();
  });
}
