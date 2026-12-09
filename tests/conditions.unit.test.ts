import { Database } from "../src/data/database";
import {
  cleanRule,
  conditionHolds,
  describeRule,
  hiddenFieldKeys,
  operatorsFor,
  ruleHolds,
} from "../src/schema/conditions";
import { normalizeLayout } from "../src/schema/detect";
import { ALL_VISIBLE, DatabaseSchema, FieldSchema, SectionRule } from "../src/schema/types";
import { applyDraft } from "../src/schemaEditor/apply";
import { createDraft } from "../src/schemaEditor/draft";

const field = (key: string, type: FieldSchema["type"], extra: Partial<FieldSchema> = {}) =>
  ({ key, type, visible: { ...ALL_VISIBLE }, ...extra }) as FieldSchema;

const status = field("Status", "select", {
  options: [{ value: "On shelf" }, { value: "Lent out" }, { value: "Wishlist" }],
});
const tags = field("Tags", "multiselect");
const signed = field("Signed", "boolean", { trueValue: "ja", falseValue: "nein" });
const notes = field("Notes", "text");
const pages = field("Pages", "number");

describe("Unit: section conditions", () => {
  it("compares choices, accent- and case-insensitive", () => {
    const c = { field: "Status", op: "is" as const, values: ["Lent out"] };
    expect(conditionHolds(c, status, "Lent out")).toBe(true);
    expect(conditionHolds(c, status, " lent OUT ")).toBe(true);
    expect(conditionHolds(c, status, "On shelf")).toBe(false);
    expect(conditionHolds({ ...c, op: "is-not" }, status, "On shelf")).toBe(true);
    expect(conditionHolds({ ...c, op: "is-not" }, status, "Lent out")).toBe(false);
    const cafe = { field: "Notes", op: "is" as const, values: ["Café"] };
    expect(conditionHolds(cafe, notes, "cafe")).toBe(true);
  });

  it("supports is any of", () => {
    const c = { field: "Status", op: "any-of" as const, values: ["Lent out", "Wishlist"] };
    expect(conditionHolds(c, status, "Wishlist")).toBe(true);
    expect(conditionHolds(c, status, "On shelf")).toBe(false);
  });

  it("tests list fields item by item and text by substring", () => {
    const c = { field: "Tags", op: "contains" as const, values: ["Vegan"] };
    expect(conditionHolds(c, tags, "Quick, vegan")).toBe(true);
    expect(conditionHolds(c, tags, "Quick, Veganish")).toBe(false);
    expect(conditionHolds({ ...c, op: "not-contains" }, tags, "Quick")).toBe(true);
    const n = { field: "Notes", op: "contains" as const, values: ["gift"] };
    expect(conditionHolds(n, notes, "A Gift from Jo")).toBe(true);
    expect(conditionHolds({ ...n, op: "not-contains" }, notes, "Bought it")).toBe(true);
  });

  it("knows empty and checked", () => {
    expect(conditionHolds({ field: "Notes", op: "empty" }, notes, "  ")).toBe(true);
    expect(conditionHolds({ field: "Notes", op: "not-empty" }, notes, "x")).toBe(true);
    expect(conditionHolds({ field: "Tags", op: "empty" }, tags, " , ")).toBe(true);
    expect(conditionHolds({ field: "Signed", op: "checked" }, signed, "ja")).toBe(true);
    expect(conditionHolds({ field: "Signed", op: "checked" }, signed, "yes")).toBe(true);
    expect(conditionHolds({ field: "Signed", op: "checked" }, signed, "nein")).toBe(false);
    expect(conditionHolds({ field: "Signed", op: "not-checked" }, signed, "")).toBe(true);
  });

  it("compares numbers as numbers", () => {
    const c = { field: "Pages", op: "is" as const, values: ["300"] };
    expect(conditionHolds(c, pages, "300.0")).toBe(true);
    expect(conditionHolds(c, pages, "30")).toBe(false);
  });

  it("ignores conditions without a value or on unknown fields", () => {
    const fields = [status];
    expect(conditionHolds({ field: "Status", op: "is", values: [] }, status, "x")).toBe(true);
    const rule: SectionRule = { conditions: [{ field: "Gone", op: "is", values: ["x"] }] };
    expect(ruleHolds(rule, fields, () => "")).toBe(true);
    expect(ruleHolds(undefined, fields, () => "")).toBe(true);
  });

  it("joins conditions with all or any", () => {
    const fields = [status, signed];
    const values: Record<string, string> = { Status: "Lent out", Signed: "nein" };
    const rule: SectionRule = {
      conditions: [
        { field: "Status", op: "is", values: ["Lent out"] },
        { field: "Signed", op: "checked" },
      ],
    };
    expect(ruleHolds(rule, fields, (k) => values[k])).toBe(false);
    expect(ruleHolds({ ...rule, match: "any" }, fields, (k) => values[k])).toBe(true);
  });

  it("offers operators by type", () => {
    expect(operatorsFor(signed)).toEqual(["checked", "not-checked"]);
    expect(operatorsFor(tags)[0]).toBe("contains");
    expect(operatorsFor(status)).toContain("any-of");
    expect(operatorsFor(status)).not.toContain("contains");
  });

  it("describes a rule in words", () => {
    const fields = [status, field("Signed", "boolean", { label: "Signed copy" })];
    expect(
      describeRule({ conditions: [{ field: "Status", op: "is", values: ["Lent out"] }] }, fields),
    ).toBe("Status is Lent out");
    expect(
      describeRule(
        {
          match: "any",
          conditions: [
            { field: "Status", op: "any-of", values: ["Lent out", "Wishlist", "On shelf"] },
            { field: "Signed", op: "checked" },
          ],
        },
        fields,
      ),
    ).toBe("Status is any of Lent out, Wishlist or On shelf or Signed copy is checked");
  });

  it("cleans malformed rules and conditions on missing fields", () => {
    const keys = new Set(["Status"]);
    expect(cleanRule(undefined, keys)).toEqual({ rule: undefined, changed: false });
    expect(cleanRule({ nope: 1 } as unknown as SectionRule, keys).changed).toBe(true);
    const mixed = cleanRule(
      {
        conditions: [
          { field: "Status", op: "is", values: ["A"] },
          { field: "Gone", op: "is", values: ["B"] },
          { field: "Status", op: "bogus" },
        ],
      } as unknown as SectionRule,
      keys,
    );
    expect(mixed.changed).toBe(true);
    expect(mixed.rule?.conditions).toEqual([{ field: "Status", op: "is", values: ["A"] }]);
    const ok: SectionRule = { conditions: [{ field: "Status", op: "empty" }] };
    expect(cleanRule(ok, keys)).toEqual({ rule: ok, changed: false });
  });
});

describe("Unit: conditional sections in the database", () => {
  const loanRule: SectionRule = {
    conditions: [{ field: "Status", op: "is", values: ["Lent out"] }],
  };
  const csv =
    "id,Title,Status,Lent to,Due back\n1,Dune,On shelf,,\n2,Emma,Lent out,Sam,2026-12-24\n";

  function library(): Database {
    const db = Database.parse(csv);
    db.field("Lent to")!.required = true;
    db.field("Due back")!.required = true;
    const items = db.schema.layout.sections[0].items;
    const loan = items.filter((i) => i.key === "Lent to" || i.key === "Due back");
    db.schema.layout.sections = [
      { id: "g", title: "Book", items: items.filter((i) => !loan.includes(i)) },
      { id: "loan", title: "Loan", items: loan, showWhen: structuredClone(loanRule) },
    ];
    return db;
  }

  it("finds the fields of hidden sections", () => {
    const db = library();
    expect([...db.hiddenFields(db.rows[0])]).toEqual(["Lent to", "Due back"]);
    expect(db.hiddenFields(db.rows[1]).size).toBe(0);
    expect(hiddenFieldKeys(db.schema, (k) => db.get(0, k)).has("Lent to")).toBe(true);
  });

  it("does not validate fields in hidden sections, and keeps their values", () => {
    const db = library();
    const draft = db.blankRecord();
    draft[db.col("Title")] = "Persuasion";
    draft[db.col("Status")] = "On shelf";
    expect(db.validateRecord(-1, draft)).toEqual({});
    draft[db.col("Status")] = "Lent out";
    expect(Object.keys(db.validateRecord(-1, draft)).sort()).toEqual(["Due back", "Lent to"]);
    // A hidden section's values stay in the file.
    db.set(1, "Status", "On shelf");
    expect(db.get(1, "Lent to")).toBe("Sam");
    expect(db.validateRecord(1, db.rows[1])).toEqual({});
  });

  it("stores the condition in the schema line", () => {
    const db = library();
    const again = Database.parse(db.serialize());
    expect(again.schema.layout.sections[1].showWhen).toEqual(loanRule);
    expect(again.serialize()).toBe(db.serialize());
  });

  it("follows renamed fields and drops conditions on removed ones", () => {
    const db = library();
    db.renameColumn("Status", "State");
    expect(db.schema.layout.sections[1].showWhen?.conditions[0].field).toBe("State");
    db.removeColumn("State");
    expect(db.schema.layout.sections[1].showWhen).toBeUndefined();
  });

  it("follows renames from the field configurator", () => {
    const db = library();
    const draft = createDraft(db);
    const d = draft.fields.find((x) => x.field.key === "Status")!;
    d.field.key = "Shelf status";
    applyDraft(db, draft);
    expect(db.schema.layout.sections[1].showWhen?.conditions[0].field).toBe("Shelf status");
  });

  it("drops conditions whose column vanished from the file", () => {
    const db = library();
    const text = db.serialize().replace("id,Title,Status,", "id,Title,Mood,");
    const again = Database.parse(text);
    expect(again.schema.layout.sections.find((s) => s.id === "loan")?.showWhen).toBeUndefined();
  });

  it("keeps rules in normalizeLayout", () => {
    const schema: DatabaseSchema = {
      version: 1,
      fields: [status, notes],
      layout: {
        sections: [
          { id: "a", title: "A", items: [{ key: "Status", width: 6 }] },
          { id: "b", title: "B", items: [{ key: "Notes", width: 6 }], showWhen: loanRule },
        ],
      },
    };
    const out = normalizeLayout(schema);
    expect(out.changed).toBe(false);
    expect(out.layout.sections[1].showWhen).toEqual(loanRule);
  });
});
