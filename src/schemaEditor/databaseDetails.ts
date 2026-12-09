/**
 * The "Database" pane: name, record name, icon and the special fields.
 */

import { DropdownComponent, setIcon, Setting } from "obsidian";
import { fieldLabel, isVirtualField } from "../schema/types";
import { notice, textInput } from "./controls";
import { addIdField, DraftField, DraftSettings, findField, restoreField } from "./draft";
import { EditorHost } from "./host";

type UidKey = "idUid" | "titleUid" | "subtitleUid" | "imageUid";

export function renderDatabaseDetails(host: EditorHost, el: HTMLElement): void {
  const s = host.draft.settings;

  const header = el.createDiv("csvd-se-detail-header");
  const icon = header.createSpan("csvd-se-detail-icon");
  setIcon(icon, "database");
  header.createDiv({ cls: "csvd-se-detail-title", text: "Database" });
  header.createDiv({
    cls: "csvd-se-detail-sub",
    text: `${host.file.name} · ${host.db.size} record${host.db.size === 1 ? "" : "s"} · ${host.db.header.length} columns`,
  });

  new Setting(el).setName("General").setHeading();
  textInput(
    new Setting(el)
      .setName("Display name")
      .setDesc("Name of the database in headers and dashboards."),
    s.name,
    (v) => {
      s.name = v;
      host.changed();
    },
    host.file.basename,
  );
  textInput(
    new Setting(el)
      .setName("Record name")
      .setDesc("Name of one record, such as “client” (shown as “new client”)."),
    s.recordName,
    (v) => {
      s.recordName = v;
      host.changed();
    },
    "Record",
  );

  const iconSetting = new Setting(el)
    .setName("Icon")
    .setDesc("An icon name from lucide.dev, such as users, package or life-buoy.");
  const preview = iconSetting.controlEl.createSpan("csvd-se-icon-preview");
  const iconMsg = iconSetting.descEl.createDiv("csvd-se-error");
  const updateIcon = () => {
    preview.empty();
    const name = s.icon?.trim();
    if (!name) {
      setIcon(preview, "database");
      preview.addClass("is-placeholder");
      iconMsg.setText("");
      return;
    }
    preview.removeClass("is-placeholder");
    setIcon(preview, name);
    iconMsg.setText(preview.childElementCount === 0 ? `No icon named “${name}”.` : "");
  };
  textInput(
    iconSetting,
    s.icon,
    (v) => {
      s.icon = v;
      updateIcon();
      host.changed(true);
    },
    "database",
  );
  updateIcon();

  // --- Special fields -----------------------------------------------------------
  new Setting(el).setName("Special fields").setHeading();
  // Lookups have no column, so they can't name or identify a record.
  const fields = host.draft.fields.filter((d) => !isVirtualField(d.field));

  const fieldDropdown = (
    d: DropdownComponent,
    key: UidKey,
    choices: DraftField[],
    none = "None",
  ) => {
    d.addOption("", none);
    for (const f of choices) d.addOption(String(f.uid), fieldLabel(f.field) || f.field.key);
    const current = findField(host.draft, s[key]);
    d.setValue(current && choices.includes(current) ? String(current.uid) : "");
    d.onChange((v) => {
      setUid(s, key, v ? Number(v) : undefined);
      host.changed(true);
    });
  };

  const idSetting = new Setting(el)
    .setName("ID field")
    .setDesc("Unique key of a record. Relations from other databases store it.")
    .addDropdown((d) => fieldDropdown(d, "idUid", fields));
  if (s.idUid === undefined) {
    idSetting.addButton((b) =>
      b
        .setButtonText("Add ID column")
        .setTooltip("Adds an “ID” column numbered 1…n as the first column when you save.")
        .onClick(() => {
          const df = addIdField(host.draft);
          host.changed(true);
          host.select(df.uid);
        }),
    );
  }

  new Setting(el)
    .setName("Title field")
    .setDesc("Names a record in the card header, in pickers and in search.")
    .addDropdown((d) => fieldDropdown(d, "titleUid", fields, "First value"));
  new Setting(el)
    .setName("Subtitle field")
    .setDesc("Shown under the title on the card.")
    .addDropdown((d) => fieldDropdown(d, "subtitleUid", fields));

  const images = fields.filter((f) => f.field.type === "image");
  new Setting(el)
    .setName("Image field")
    .setDesc(
      images.length
        ? "Avatar or cover image on the card."
        : "Add a field of type image to show a picture on the card.",
    )
    .addDropdown((d) => {
      fieldDropdown(d, "imageUid", images);
      d.setDisabled(images.length === 0);
    });

  // --- Pending removals ---------------------------------------------------------
  const removed = host.draft.trash;
  if (removed.length > 0) {
    new Setting(el).setName("Removed on save").setHeading();
    notice(
      el,
      "warning",
      "These columns and their values are removed from the file when you save.",
    );
    for (const df of removed) {
      new Setting(el)
        .setName(fieldLabel(df.field))
        .setDesc(`Column “${df.origKey ?? df.field.key}”`)
        .addButton((b) =>
          b.setButtonText("Keep").onClick(() => {
            restoreField(host.draft, df.uid);
            host.changed(true);
            host.refreshDetails();
          }),
        );
    }
  }
}

function setUid(s: DraftSettings, key: UidKey, uid: number | undefined): void {
  if (uid === undefined) delete s[key];
  else s[key] = uid;
}
