/**
 * The detail pane of one field: name, type, texts, visibility, rules,
 * validation and the options of its type.
 */

import { setIcon, Setting, TextAreaComponent } from "obsidian";
import {
  DISPLAY_DATE_FORMATS,
  formatDate,
  STORAGE_DATE_FORMATS,
  STORAGE_DATETIME_FORMATS,
  today,
} from "../schema/dates";
import { displayValue, storageDateFormat, storeNumber } from "../schema/format";
import {
  FIELD_TYPES,
  FieldSchema,
  FieldType,
  fieldLabel,
  isVirtualField,
  TYPE_INFO,
} from "../schema/types";
import { patternError } from "../schema/validate";
import { confirmAction } from "./confirm";
import { Choice, dropdownWithCustom, notice, numberInput, textInput } from "./controls";
import { changeType, DraftField, followRename, invalidCount, keyError, removeField } from "./draft";
import { EditorHost } from "./host";
import { renderOptionsEditor } from "./optionsEditor";
import { renderLookupEditor } from "./lookupEditor";
import { renderRelationEditor } from "./relationEditor";

const NUMBER_TYPES: FieldType[] = ["number", "decimal", "currency", "percent", "rating"];
const LENGTH_TYPES: FieldType[] = ["text", "longtext", "email", "url", "phone"];
const PATTERN_TYPES: FieldType[] = ["text", "longtext", "email", "url", "phone", "id"];
const DECIMAL_TYPES: FieldType[] = ["decimal", "currency", "percent"];

export const CURRENCIES = [
  "EUR",
  "USD",
  "GBP",
  "CHF",
  "JPY",
  "CNY",
  "CAD",
  "AUD",
  "NZD",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
  "CZK",
  "HUF",
  "INR",
  "BRL",
  "MXN",
  "ZAR",
];

/** Draws the details of `df` into `el`. Returns a clean-up function. */
export function renderFieldDetails(host: EditorHost, el: HTMLElement, df: DraftField): () => void {
  const field = df.field;
  const cleanups: (() => void)[] = [];
  /** A lookup: no column, no stored values. */
  const virtual = isVirtualField(field);

  // --- Header -----------------------------------------------------------------
  const header = el.createDiv("csvd-se-detail-header");
  const icon = header.createSpan("csvd-se-detail-icon");
  const titleEl = header.createDiv("csvd-se-detail-title");
  const subEl = header.createDiv("csvd-se-detail-sub");
  const updateHeader = () => {
    icon.empty();
    setIcon(icon, TYPE_INFO[field.type].icon);
    titleEl.setText(fieldLabel(field) || "Untitled field");
    if (virtual) subEl.setText("Lookup · computed from the linked record, not stored in the file");
    else if (df.origKey === null)
      subEl.setText(
        `New ${TYPE_INFO[field.type].label.toLowerCase()} field · added to the file on save`,
      );
    else if (df.origKey !== field.key)
      subEl.setText(`${TYPE_INFO[field.type].label} · column “${df.origKey}” → “${field.key}”`);
    else subEl.setText(`${TYPE_INFO[field.type].label} · column “${field.key}”`);
  };
  updateHeader();
  const del = header.createEl("button", {
    cls: "clickable-icon csvd-se-delete",
    attr: { "aria-label": "Delete field" },
  });
  setIcon(del, "trash-2");
  del.addEventListener("click", () => {
    void (async () => {
      const values =
        df.origKey === null ? 0 : host.db.column(df.origKey).filter((v) => v.trim()).length;
      const msg = virtual
        ? `The lookup “${fieldLabel(field)}” is removed. Nothing in the file changes.`
        : df.origKey === null
          ? `The new field “${fieldLabel(field)}” is dropped.`
          : `The column “${df.origKey}” and its ${values} value${values === 1 ? "" : "s"} are removed from the file when you save.`;
      if (!(await confirmAction(host.app, "Delete field?", msg, "Delete", true))) return;
      removeField(host.draft, df.uid);
      host.changed(true);
      host.select("db");
    })();
  });

  // --- General ----------------------------------------------------------------
  new Setting(el).setName("General").setHeading();

  const keySetting = new Setting(el).setName(virtual ? "Name" : "Column name");
  const keyDesc = virtual
    ? "Identifies the lookup. It is not a column: nothing is added to the file."
    : df.origKey === null
      ? "The header of the new column in the CSV file."
      : "The header in the CSV file. Renaming keeps all values.";
  keySetting.setDesc(keyDesc);
  const keyErrEl = keySetting.descEl.createDiv("csvd-se-error");
  textInput(
    keySetting,
    field.key,
    (v) => {
      const before = field.key;
      field.key = v ?? "";
      if (field.type === "relation") followRename(host.draft, before, field.key);
      const err = keyError(host.draft, df.uid, field.key);
      keyErrEl.setText(err ?? "");
      keySetting.controlEl.toggleClass("is-invalid", !!err);
      labelText.setPlaceholder(field.key);
      updateHeader();
      host.changed(true);
    },
    "Column name",
  );

  const labelText = textInput(
    new Setting(el)
      .setName("Label")
      .setDesc("Shown in forms, cards and the table header. The column name when empty."),
    field.label,
    (v) => {
      if (v?.trim()) field.label = v;
      else delete field.label;
      updateHeader();
      host.changed(true);
    },
    field.key,
  );

  if (virtual)
    new Setting(el)
      .setName("Type")
      .setDesc("Lookup. To store values of your own, add a field of another type.");
  else
    new Setting(el)
      .setName("Type")
      .setDesc("Values in the file are never changed when the type changes.")
      .addDropdown((d) => {
        for (const t of FIELD_TYPES) if (t !== "lookup") d.addOption(t, TYPE_INFO[t].label);
        d.setValue(field.type);
        d.onChange((v) => {
          changeType(field, v as FieldType);
          updateHeader();
          updateDefaultHint();
          renderTypeParts();
          host.changed(true);
        });
      });

  new Setting(el)
    .setName("Help text")
    .setDesc("Shown under the field in the form.")
    .addTextArea((t: TextAreaComponent) => {
      t.inputEl.rows = 2;
      t.inputEl.addClass("csvd-se-textarea");
      t.setValue(field.description ?? "");
      t.onChange((v) => {
        if (v.trim()) field.description = v;
        else delete field.description;
        host.changed();
      });
    });

  const placeholderSetting = new Setting(el)
    .setName("Placeholder")
    .setDesc("Hint inside an empty input.");
  textInput(placeholderSetting, field.placeholder, (v) => {
    field.placeholder = v;
    if (v === undefined) delete field.placeholder;
    host.changed();
  });

  const defaultSetting = new Setting(el).setName("Default value");
  const updateDefaultHint = () => {
    const t = field.type;
    if (t === "date")
      defaultSetting.setDesc("Value of a new record. Use “today” for the current date.");
    else if (t === "datetime" || t === "time")
      defaultSetting.setDesc("Value of a new record. Use “now” for the current time.");
    else if (t === "id") defaultSetting.setDesc("New records get an ID automatically.");
    else defaultSetting.setDesc("Value of a new record, as stored in the file.");
  };
  updateDefaultHint();
  textInput(defaultSetting, field.default, (v) => {
    field.default = v;
    if (v === undefined) delete field.default;
    host.changed();
  });
  if (virtual) {
    placeholderSetting.settingEl.addClass("csvd-hidden");
    defaultSetting.settingEl.addClass("csvd-hidden");
  }

  // --- Visibility -------------------------------------------------------------
  new Setting(el).setName("Visibility").setHeading();
  for (const [view, name] of [
    ["table", "Show in the table"],
    ["form", "Show in the form"],
    ["card", "Show on the card"],
  ] as const) {
    new Setting(el).setName(name).addToggle((t) =>
      t.setValue(field.visible[view]).onChange((v) => {
        field.visible[view] = v;
        host.changed(true);
      }),
    );
  }

  // --- Rules ------------------------------------------------------------------
  const rulesEl = virtual ? createDiv() : el;
  new Setting(rulesEl).setName("Rules").setHeading();
  for (const [prop, name, desc] of [
    ["required", "Required", "A record can't be saved without a value."],
    ["unique", "Unique", "No two records may have the same value."],
    ["readonly", "Read-only", "Shown, but not editable in the form and table."],
  ] as const) {
    new Setting(rulesEl)
      .setName(name)
      .setDesc(desc)
      .addToggle((t) =>
        t.setValue(field[prop] === true).onChange((v) => {
          if (v) field[prop] = true;
          else delete field[prop];
          host.changed(true);
        }),
      );
  }

  // --- Type-dependent parts ---------------------------------------------------
  const warnEl = el.createDiv("csvd-se-type-warning");
  const typeEl = el.createDiv("csvd-se-type-parts");

  const updateWarning = () => {
    warnEl.empty();
    if (df.origKey === null || virtual) return;
    const typeChanged = df.orig !== null && df.orig.type !== field.type;
    const { invalid, filled } = invalidCount(host.db.column(df.origKey), field);
    const type = TYPE_INFO[field.type].label.toLowerCase();
    if (typeChanged) {
      if (filled === 0) notice(warnEl, "info", "The column has no values yet.");
      else if (invalid === 0)
        notice(warnEl, "info", `All ${filled} existing values are valid as ${type}.`);
      else
        notice(
          warnEl,
          "warning",
          `${invalid} of ${filled} existing values are not valid as ${type}. They stay unchanged in the file and are shown as errors until fixed.`,
        );
    } else if (invalid > 0) {
      notice(
        warnEl,
        "warning",
        `${invalid} of ${filled} existing values don't match these settings. Values in the file are never changed.`,
      );
    }
  };

  const renderTypeParts = () => {
    while (cleanups.length) cleanups.pop()?.();
    typeEl.empty();
    updateWarning();
    renderValidation(host, typeEl, field, updateWarning);
    renderTypeOptions(host, typeEl, df, updateWarning, cleanups);
  };
  renderTypeParts();

  return () => cleanups.forEach((c) => c());
}

function renderValidation(
  host: EditorHost,
  el: HTMLElement,
  field: FieldSchema,
  onChange: () => void,
): void {
  const numeric = NUMBER_TYPES.includes(field.type) && field.type !== "rating";
  const length = LENGTH_TYPES.includes(field.type);
  const pattern = PATTERN_TYPES.includes(field.type);
  if (!numeric && !length && !pattern) return;
  new Setting(el).setName("Validation").setHeading();

  if (numeric || length) {
    const what = numeric ? "value" : "length";
    for (const [prop, name] of [
      ["min", `Minimum ${what}`],
      ["max", `Maximum ${what}`],
    ] as const) {
      numberInput(
        new Setting(el).setName(name).setDesc(numeric ? "" : "Number of characters."),
        field[prop],
        (n) => {
          if (n === undefined) delete field[prop];
          else field[prop] = n;
          onChange();
          host.changed(true);
        },
        "None",
        numeric ? {} : { min: 0, step: "1" },
      );
    }
  }

  if (pattern) {
    const s = new Setting(el)
      .setName("Pattern")
      .setDesc("A regular expression the value must match.");
    const feedback = s.descEl.createDiv("csvd-se-error");
    const check = () => {
      const err = field.pattern ? patternError(field.pattern) : null;
      feedback.setText(err ? `Not a valid pattern: ${err}` : "");
      s.controlEl.toggleClass("is-invalid", !!err);
    };
    textInput(
      s,
      field.pattern,
      (v) => {
        field.pattern = v;
        if (v === undefined) delete field.pattern;
        check();
        onChange();
        host.changed(true);
      },
      "^[A-Z]{2}-\\d+$",
    ).inputEl.addClass("csvd-se-mono");
    check();
    textInput(
      new Setting(el)
        .setName("Pattern message")
        .setDesc("Shown when a value doesn't match the pattern."),
      field.patternMessage,
      (v) => {
        field.patternMessage = v;
        if (v === undefined) delete field.patternMessage;
        host.changed();
      },
      "Doesn't match the expected format.",
    );
  }
}

function renderTypeOptions(
  host: EditorHost,
  el: HTMLElement,
  df: DraftField,
  onChange: () => void,
  cleanups: (() => void)[],
): void {
  const field = df.field;
  const ctx = host.plugin.formatContext();
  const t = field.type;

  if (NUMBER_TYPES.includes(t) && t !== "rating") {
    new Setting(el).setName("Format").setHeading();
    const preview = el.createDiv("csvd-se-preview");
    const updatePreview = () => {
      const sample = storeNumber(t === "number" ? 1234567 : t === "percent" ? 12.5 : 1250.5, field);
      preview.setText(`Stored as ${sample} · shown as ${displayValue(sample, field, ctx)}`);
    };
    if (DECIMAL_TYPES.includes(t)) {
      numberInput(
        new Setting(el).setName("Decimals").setDesc("Number of decimals shown."),
        field.decimals,
        (n) => {
          if (n === undefined) delete field.decimals;
          else field.decimals = Math.max(0, Math.min(10, Math.round(n)));
          updatePreview();
          host.changed();
        },
        t === "currency" ? "2" : "Automatic",
        { min: 0, max: 10, step: "1" },
      );
      new Setting(el)
        .setName("Decimal separator in the file")
        .setDesc("How numbers are written in the CSV file.")
        .addDropdown((d) => {
          d.addOption(".", "Dot (1250.50)");
          d.addOption(",", "Comma (1250,50)");
          d.setValue(field.decimalSeparator ?? ".");
          d.onChange((v) => {
            field.decimalSeparator = v === "," ? "," : ".";
            updatePreview();
            onChange();
            host.changed();
          });
        });
    }
    if (t === "currency") {
      dropdownWithCustom(
        new Setting(el).setName("Currency").setDesc("Three-letter currency code."),
        [
          { value: "", label: `Default (${ctx.currency})` },
          ...CURRENCIES.map((c) => ({ value: c, label: c })),
        ],
        field.currency,
        (v) => {
          if (v) field.currency = v.toUpperCase();
          else delete field.currency;
          updatePreview();
          host.changed();
        },
        "e.g. SGD",
      );
    }
    textInput(
      new Setting(el)
        .setName("Locale")
        .setDesc("Language and region for display, as a locale code. Empty: the plugin default."),
      field.locale,
      (v) => {
        field.locale = v?.trim() || undefined;
        if (!field.locale) delete field.locale;
        updatePreview();
        host.changed();
      },
      ctx.locale,
    );
    el.appendChild(preview);
    updatePreview();
    return;
  }

  if (t === "date" || t === "datetime") {
    new Setting(el).setName("Format").setHeading();
    const preview = el.createDiv("csvd-se-preview");
    const updatePreview = () => {
      const now = today();
      const locale = field.locale || ctx.locale;
      const display =
        field.displayFormat || (t === "datetime" ? `${ctx.dateDisplay} HH:mm` : ctx.dateDisplay);
      preview.empty();
      preview.createDiv({
        text: `Today in the file: ${formatDate(now, storageDateFormat(field), locale)}`,
      });
      preview.createDiv({ text: `Today on screen: ${formatDate(now, display, locale)}` });
    };
    const storage = t === "date" ? STORAGE_DATE_FORMATS : STORAGE_DATETIME_FORMATS;
    const sample = today();
    const label = (f: string) => `${f}  (${formatDate(sample, f, ctx.locale)})`;
    dropdownWithCustom(
      new Setting(el)
        .setName("Format in the file")
        .setDesc("How dates are written in the CSV file."),
      storage.map((f) => ({ value: f, label: label(f) })),
      field.dateFormat ?? storageDateFormat(field),
      (v) => {
        field.dateFormat = v;
        if (!v) delete field.dateFormat;
        updatePreview();
        onChange();
        host.changed();
      },
      "YYYY-MM-DD",
    );
    const displays =
      t === "date" ? DISPLAY_DATE_FORMATS : DISPLAY_DATE_FORMATS.map((f) => `${f} HH:mm`);
    const defaultDisplay = t === "datetime" ? `${ctx.dateDisplay} HH:mm` : ctx.dateDisplay;
    const displayChoices: Choice[] = [
      { value: "", label: `Default (${defaultDisplay})` },
      ...displays.map((f) => ({ value: f, label: label(f) })),
    ];
    dropdownWithCustom(
      new Setting(el)
        .setName("Display format")
        .setDesc(
          "How dates are shown in table and card, built from tokens for year, month, day, hour and minute.",
        ),
      displayChoices,
      field.displayFormat,
      (v) => {
        field.displayFormat = v;
        if (!v) delete field.displayFormat;
        updatePreview();
        host.changed();
      },
      "D MMMM YYYY",
    );
    textInput(
      new Setting(el)
        .setName("Locale")
        .setDesc("Language for month and weekday names. The plugin default when empty."),
      field.locale,
      (v) => {
        field.locale = v?.trim() || undefined;
        if (!field.locale) delete field.locale;
        updatePreview();
        host.changed();
      },
      ctx.locale,
    );
    el.appendChild(preview);
    updatePreview();
    return;
  }

  if (t === "boolean") {
    new Setting(el).setName("Stored values").setHeading();
    if (df.origKey !== null) {
      const found = [
        ...new Set(
          host.db
            .column(df.origKey)
            .map((v) => v.trim())
            .filter(Boolean),
        ),
      ].slice(0, 6);
      if (found.length)
        el.createDiv({ cls: "csvd-se-hint", text: `Values in the file: ${found.join(", ")}` });
    }
    for (const [prop, name, ph] of [
      ["trueValue", "Value for yes", "true"],
      ["falseValue", "Value for no", "false"],
    ] as const) {
      textInput(
        new Setting(el).setName(name),
        field[prop],
        (v) => {
          field[prop] = v;
          if (v === undefined) delete field[prop];
          onChange();
          host.changed();
        },
        ph,
      );
    }
    return;
  }

  if (t === "select" || t === "multiselect") {
    new Setting(el).setName("Choices").setHeading();
    el.createDiv({
      cls: "csvd-se-hint",
      text: "Drag to reorder. Renaming a choice doesn't change values already in the file.",
    });
    cleanups.push(renderOptionsEditor(host, el, df));
    new Setting(el)
      .setName("Allow new values")
      .setDesc("Values that are not in the list can be added in the form.")
      .addToggle((tg) =>
        tg.setValue(field.allowNew !== false).onChange((v) => {
          field.allowNew = v;
          onChange();
          host.changed();
        }),
      );
    return;
  }

  if (t === "rating") {
    new Setting(el).setName("Rating").setHeading();
    numberInput(
      new Setting(el).setName("Number of stars").setDesc("The highest rating."),
      field.max,
      (n) => {
        if (n === undefined) delete field.max;
        else field.max = Math.max(1, Math.min(10, Math.round(n)));
        onChange();
        host.changed();
      },
      "5",
      { min: 1, max: 10, step: "1" },
    );
    return;
  }

  if (t === "relation") {
    new Setting(el).setName("Relation").setHeading();
    renderRelationEditor(host, el, df);
    return;
  }

  if (t === "lookup") {
    new Setting(el).setName("Lookup").setHeading();
    renderLookupEditor(host, el, df);
    return;
  }

  if (t === "id") {
    el.createDiv({
      cls: "csvd-se-hint",
      text: "New records get the next number, or a short unique key when the IDs are not numbers.",
    });
  }
}
