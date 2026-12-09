/**
 * Small modals of the segments overview: the looks of a segment (icon,
 * color, description, pin), and pickers for a database, a dashboard note
 * and a segment ("Open segment…").
 */

import {
  App,
  FuzzySuggestModal,
  Keymap,
  Modal,
  Platform,
  Setting,
  setIcon,
  setTooltip,
  TFile,
} from "obsidian";
import { CHOICE_COLORS } from "../schema/types";
import { SegmentSwitcherItem } from "./segmentCatalog";

export interface SegmentLooks {
  icon?: string;
  color?: string;
  description?: string;
  pinned: boolean;
}

/** Asks for a segment's icon, color, description and pin; null when cancelled. */
export function askSegmentLooks(
  app: App,
  name: string,
  current: SegmentLooks,
  fallbackIcon: string,
): Promise<SegmentLooks | null> {
  return new Promise((resolve) => {
    let answered = false;
    const next: SegmentLooks = { ...current };
    const modal = new (class extends Modal {
      onOpen() {
        this.setTitle(`Icon and color of “${name}”`);
        this.modalEl.addClass("csvd-modal", "csvd-segment-looks");
        const { contentEl } = this;

        // Icon: a Lucide name with a live preview.
        let preview: HTMLElement | null = null;
        const showIcon = () => {
          if (!preview) return;
          preview.empty();
          setIcon(preview, next.icon || fallbackIcon);
          // An unknown name draws nothing: show the fallback, marked.
          const unknown = !preview.querySelector("svg");
          preview.toggleClass("is-unknown", unknown);
          if (unknown) setIcon(preview, fallbackIcon);
          setTooltip(preview, unknown ? "Unknown icon name" : "Preview");
        };
        new Setting(contentEl)
          .setName("Icon")
          .setDesc(
            "A Lucide icon name, such as “handshake” or “calendar-clock”. Empty uses the database's icon.",
          )
          .addText((t) => {
            t.setPlaceholder(fallbackIcon)
              .setValue(next.icon ?? "")
              .onChange((v) => {
                next.icon = v.trim() || undefined;
                showIcon();
              });
            t.inputEl.setAttr("aria-label", "Icon name");
            preview =
              t.inputEl.parentElement?.createSpan({ cls: "csvd-segment-icon-preview" }) ?? null;
            preview?.setAttr("data-color", next.color ?? "");
            showIcon();
          });

        // Color: one of the theme colors, or none.
        const colorSetting = new Setting(contentEl).setName("Color");
        const swatches = colorSetting.controlEl.createDiv({ cls: "csvd-segment-swatches" });
        const buttons: HTMLButtonElement[] = [];
        const pick = (color: string | undefined) => {
          next.color = color;
          for (const b of buttons) {
            const on = (b.dataset.value || undefined) === color;
            b.toggleClass("is-active", on);
            b.setAttr("aria-pressed", String(on));
          }
          preview?.setAttr("data-color", color ?? "");
        };
        for (const color of [undefined, ...CHOICE_COLORS] as (string | undefined)[]) {
          const label = color ? color[0].toUpperCase() + color.slice(1) : "No color";
          const b = swatches.createEl("button", {
            cls: "csvd-segment-swatch",
            attr: { "aria-label": label, "data-value": color ?? "" },
          });
          if (color) b.setAttr("data-color", color);
          else setIcon(b, "ban");
          setTooltip(b, label);
          b.addEventListener("click", () => pick(color));
          buttons.push(b);
        }
        pick(next.color);

        new Setting(contentEl)
          .setName("Description")
          .setDesc("One sentence about the segment, shown on its tile.")
          .addTextArea((t) => {
            t.setValue(next.description ?? "").onChange((v) => {
              next.description = v.trim() || undefined;
            });
            t.inputEl.rows = 2;
            t.inputEl.setAttr("aria-label", "Description");
          });

        new Setting(contentEl)
          .setName("Pinned")
          .setDesc(
            "Pinned segments come first in the overview, on dashboards and in “Open segment…”.",
          )
          .addToggle((t) =>
            t.setValue(next.pinned).onChange((v) => {
              next.pinned = v;
            }),
          );

        const row = contentEl.createDiv({ cls: "modal-button-container" });
        row.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());
        row.createEl("button", { cls: "mod-cta", text: "Save" }).addEventListener("click", () => {
          answered = true;
          resolve(next);
          this.close();
        });
      }
      onClose() {
        this.contentEl.empty();
        if (!answered) resolve(null);
      }
    })(app);
    modal.open();
  });
}

/** Picks a file from a list, by name and folder. */
export class FileSuggestModal extends FuzzySuggestModal<TFile> {
  constructor(
    app: App,
    placeholder: string,
    private files: TFile[],
    private label: (file: TFile) => string,
    private onPick: (file: TFile) => void,
  ) {
    super(app);
    this.setPlaceholder(placeholder);
  }

  getItems(): TFile[] {
    return this.files;
  }

  getItemText(file: TFile): string {
    return this.label(file);
  }

  onChooseItem(file: TFile): void {
    this.onPick(file);
  }
}

/** "Open segment…": every segment of every database; Mod+Enter opens it as cards. */
export class SegmentSuggestModal extends FuzzySuggestModal<SegmentSwitcherItem> {
  constructor(
    app: App,
    private items: SegmentSwitcherItem[],
    private onPick: (item: SegmentSwitcherItem, asCards: boolean) => void,
  ) {
    super(app);
    this.setPlaceholder("Open a segment…");
    this.setInstructions([
      { command: "↵", purpose: "to open as table" },
      { command: Platform.isMacOS ? "⌘ ↵" : "Ctrl ↵", purpose: "to open as cards" },
      { command: "esc", purpose: "to dismiss" },
    ]);
    this.scope.register(["Mod"], "Enter", (evt) => {
      const chooser = (this as unknown as { chooser?: { useSelectedItem(e: KeyboardEvent): void } })
        .chooser;
      chooser?.useSelectedItem(evt);
      return false;
    });
  }

  getItems(): SegmentSwitcherItem[] {
    return this.items;
  }

  getItemText(item: SegmentSwitcherItem): string {
    return item.text;
  }

  onChooseItem(item: SegmentSwitcherItem, evt: MouseEvent | KeyboardEvent): void {
    this.onPick(item, Keymap.isModEvent(evt) !== false);
  }
}
