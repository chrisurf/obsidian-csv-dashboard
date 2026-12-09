/**
 * The "What's new" modal: hero image, support link, the curated notes and
 * buttons to try the overviews right away.
 */

import { App, Component, MarkdownRenderer, Modal, Setting } from "obsidian";
import {
  BUY_ME_A_COFFEE_IMAGE_URL,
  BUY_ME_A_COFFEE_URL,
  HERO_IMAGE_URL,
  WHATS_NEW,
} from "./whatsNew";

export class WhatsNewModal extends Modal {
  private readonly component = new Component();

  constructor(
    app: App,
    private readonly version: string,
    private readonly actions: { databases: () => void; dashboards: () => void },
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl, titleEl, modalEl } = this;
    modalEl.addClass("csvd-whats-new-modal");
    titleEl.setText(`What's new in CSV Dashboard ${this.version}`);
    this.component.load();

    // Loaded remotely; hidden when it can't be fetched (offline).
    const hero = contentEl.createEl("img", {
      cls: "csvd-whats-new-hero",
      attr: { alt: "CSV Dashboard", src: HERO_IMAGE_URL },
    });
    hero.addEventListener("error", () => hero.hide());

    const support = contentEl.createDiv({ cls: "csvd-whats-new-support" });
    const link = support.createEl("a", {
      attr: { href: BUY_ME_A_COFFEE_URL, target: "_blank", rel: "noopener" },
    });
    const coffee = link.createEl("img", {
      cls: "csvd-whats-new-coffee",
      attr: { alt: "Buy me a coffee", src: BUY_ME_A_COFFEE_IMAGE_URL },
    });
    coffee.addEventListener("error", () => support.hide());

    const body = contentEl.createDiv({ cls: "csvd-whats-new-body markdown-rendered" });
    void MarkdownRenderer.render(this.app, WHATS_NEW, body, "", this.component);

    new Setting(contentEl)
      .setClass("csvd-whats-new-actions")
      .addButton((b) =>
        b
          .setButtonText("Open databases")
          .setCta()
          .onClick(() => {
            this.actions.databases();
            this.close();
          }),
      )
      .addButton((b) =>
        b.setButtonText("Open dashboards").onClick(() => {
          this.actions.dashboards();
          this.close();
        }),
      )
      .addButton((b) => b.setButtonText("Close").onClick(() => this.close()));
  }

  onClose(): void {
    this.component.unload();
    this.contentEl.empty();
  }
}
