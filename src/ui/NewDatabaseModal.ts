import { App, Modal, Setting } from "obsidian";

/** Starter databases: a name and the CSV header (+ one sample row). */
export const TEMPLATES: { id: string; name: string; description: string; csv: string }[] = [
  {
    id: "blank",
    name: "Blank",
    description: "An ID and a name — add your own fields.",
    csv: "id,Name\n",
  },
  {
    id: "contacts",
    name: "Contacts",
    description: "People with email, phone, company and photo.",
    csv: "id,Name,Company,Email,Phone,Status,Birthday,Photo,Notes\n",
  },
  {
    id: "companies",
    name: "Companies",
    description: "Organizations with industry, website and address.",
    csv: "id,Company,Industry,Website,Phone,Street,City,Country,Customer since\n",
  },
  {
    id: "products",
    name: "Products",
    description: "A catalog with SKU, price, stock and image.",
    csv: "id,Product,SKU,Category,Price,In stock,Active,Image\n",
  },
  {
    id: "tickets",
    name: "Support tickets",
    description: "Requests with status, priority and dates.",
    csv: "id,Subject,Status,Priority,Opened,Closed,Description\n",
  },
];

/** Type hints for template columns detection can't guess from an empty file. */
export const TEMPLATE_TYPES: Record<string, string> = {
  Email: "email",
  Phone: "phone",
  Birthday: "date",
  Photo: "image",
  Image: "image",
  Notes: "longtext",
  Description: "longtext",
  Website: "url",
  "Customer since": "date",
  Price: "currency",
  "In stock": "number",
  Active: "boolean",
  Opened: "date",
  Closed: "date",
  Status: "select",
  Priority: "select",
  Industry: "select",
  Category: "select",
};

export class NewDatabaseModal extends Modal {
  private name = "";
  private template = "contacts";

  constructor(
    app: App,
    private onCreate: (name: string, csv: string, template: string) => void | Promise<void>,
  ) {
    super(app);
  }

  onOpen(): void {
    this.setTitle("New database");
    this.modalEl.addClass("csvd-modal");
    const { contentEl } = this;

    new Setting(contentEl).setName("Name").addText((t) => {
      t.setPlaceholder("Customers").onChange((v) => (this.name = v.trim()));
      window.setTimeout(() => t.inputEl.focus(), 50);
      t.inputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") this.submit();
      });
    });

    contentEl.createEl("div", { cls: "csvd-template-label", text: "Start from" });
    const grid = contentEl.createDiv({ cls: "csvd-template-grid" });
    const buttons: HTMLElement[] = [];
    for (const t of TEMPLATES) {
      const b = grid.createEl("button", { cls: "csvd-template" });
      b.createDiv({ cls: "csvd-template-name", text: t.name });
      b.createDiv({ cls: "csvd-template-desc", text: t.description });
      b.toggleClass("is-selected", t.id === this.template);
      b.addEventListener("click", () => {
        this.template = t.id;
        buttons.forEach((x) => x.removeClass("is-selected"));
        b.addClass("is-selected");
      });
      buttons.push(b);
    }

    new Setting(contentEl).addButton((b) =>
      b
        .setButtonText("Create")
        .setCta()
        .onClick(() => this.submit()),
    );
  }

  private submit(): void {
    const t = TEMPLATES.find((x) => x.id === this.template) ?? TEMPLATES[0];
    const name = this.name || (t.id === "blank" ? "Database" : t.name);
    this.close();
    void this.onCreate(name.replace(/[\\/:*?"<>|]/g, "-"), t.csv, t.id);
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
