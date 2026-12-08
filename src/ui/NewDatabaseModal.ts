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
    description: "People with email, phone, birthday and photo.",
    csv: "id,Name,Email,Phone,Status,Birthday,Photo,Notes\n",
  },
  {
    id: "clients",
    name: "Clients",
    description: "Brands or companies you work with, with logo and website.",
    csv: "id,Client,Logo,Contact person,Email,Phone,Status,Website,Client since,Notes\n",
  },
  {
    id: "offers",
    name: "Offers",
    description: "What you sell: services or products with price and picture.",
    csv: "id,Offer,Image,Category,Price,Active,Description\n",
  },
  {
    id: "orders",
    name: "Orders",
    description: "Who booked what, when, for how much — and if it's paid.",
    csv: "id,Title,Date,Status,Amount,Paid,Notes\n",
  },
  {
    id: "requests",
    name: "Requests",
    description: "Questions from clients with status and dates.",
    csv: "id,Subject,Channel,Status,Received,Answered,Message\n",
  },
];

/** Type hints for template columns detection can't guess from an empty file. */
export const TEMPLATE_TYPES: Record<string, string> = {
  Email: "email",
  Phone: "phone",
  Birthday: "date",
  Photo: "image",
  Logo: "image",
  Image: "image",
  Notes: "longtext",
  Description: "longtext",
  Message: "longtext",
  Website: "url",
  "Client since": "date",
  Price: "currency",
  Amount: "currency",
  Active: "boolean",
  Paid: "boolean",
  Date: "date",
  Received: "date",
  Answered: "date",
  Status: "select",
  Channel: "select",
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
      t.setPlaceholder("Clients").onChange((v) => (this.name = v.trim()));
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
