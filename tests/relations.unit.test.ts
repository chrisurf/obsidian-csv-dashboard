import { Database } from "../src/data/database";
import { lookupSortValue, lookupText, lookupValues } from "../src/data/lookup";
import { newRecordFields, prefilledRecord } from "../src/data/newRecord";
import { reconcileSchema } from "../src/schema/detect";
import { DEFAULT_CONTEXT } from "../src/schema/format";
import {
  decodeSchemaLine,
  encodeSchemaLine,
  readSchemaLine,
  replaceSchemaLine,
} from "../src/schema/header";
import {
  cleanTarget,
  moveSchema,
  relationTargetFor,
  relationTargetPath,
  retargetSchema,
} from "../src/schema/relations";
import { DatabaseSchema, FieldSchema } from "../src/schema/types";
import { applyDraft } from "../src/schemaEditor/apply";
import {
  addField,
  createDraft,
  draftProblems,
  followRename,
  removeField,
} from "../src/schemaEditor/draft";

const VIS = { table: true, form: true, card: true };

const AUTHORS = [
  "id,Name,Country,Born",
  "1,Elena Marsh,United Kingdom,1974",
  "2,Kenji Arata,Japan,1981",
  "3,Sofia Lindgren,,1990",
  "",
].join("\n");

/** Books with a stored schema: a relation to Authors (in another folder) and a lookup. */
function booksText(target = "People/Authors.csv", extra: FieldSchema[] = []): string {
  const schema: DatabaseSchema = {
    version: 1,
    idField: "id",
    titleField: "Title",
    fields: [
      { key: "id", type: "id", readonly: true, visible: VIS },
      { key: "Title", type: "text", visible: VIS },
      { key: "Author", type: "relation", relation: { target, multiple: true }, visible: VIS },
      {
        key: "Author country",
        type: "lookup",
        lookup: { relation: "Author", field: "Country" },
        visible: VIS,
      },
      ...extra,
    ],
    layout: { sections: [] },
  };
  return [
    encodeSchemaLine(schema),
    "id,Title,Author",
    "1,Moss & Moonlight,1",
    '2,The Shared Shelf,"1, 2"',
    "3,No Author Yet,",
    "4,Missing Link,9",
    "",
  ].join("\n");
}

describe("Unit: relation targets", () => {
  it("reads file names in the database's folder and vault paths", () => {
    expect(relationTargetPath("Library/Books.csv", "Authors.csv")).toBe("Library/Authors.csv");
    expect(relationTargetPath("Library/Books.csv", "Authors")).toBe("Library/Authors.csv");
    expect(relationTargetPath("Library/Books.csv", "[[Authors]]")).toBe("Library/Authors.csv");
    expect(relationTargetPath("Books.csv", "Authors.csv")).toBe("Authors.csv");
    expect(relationTargetPath("Library/Books.csv", "People/Authors.csv")).toBe(
      "People/Authors.csv",
    );
    expect(relationTargetPath("Library/Books.csv", "/People/Authors")).toBe("People/Authors.csv");
    expect(relationTargetPath("Library/Books.csv", "  ")).toBe("");
    expect(cleanTarget("[[Authors|the authors]]")).toBe("Authors");
  });

  it("stores the short form in the same folder and the vault path elsewhere", () => {
    expect(relationTargetFor("Library/Books.csv", "Library/Authors.csv")).toBe("Authors.csv");
    expect(relationTargetFor("Library/Books.csv", "People/Authors.csv")).toBe("People/Authors.csv");
    expect(relationTargetFor("Books.csv", "Authors.csv")).toBe("Authors.csv");
    expect(relationTargetFor("Books.csv", "People/Authors.csv")).toBe("People/Authors.csv");
  });

  it("follows a target that was renamed or moved", () => {
    const schema = Database.parse(booksText("Authors.csv")).schema;
    expect(
      retargetSchema(schema, "Library/Books.csv", "Library/Authors.csv", "People/Writers.csv"),
    ).toBe(true);
    expect(schema.fields[2].relation?.target).toBe("People/Writers.csv");
    // Back into the same folder: the short form again.
    retargetSchema(schema, "Library/Books.csv", "People/Writers.csv", "Library/Writers.csv");
    expect(schema.fields[2].relation?.target).toBe("Writers.csv");
    // Unrelated renames change nothing.
    expect(retargetSchema(schema, "Library/Books.csv", "Library/Other.csv", "X/Other.csv")).toBe(
      false,
    );
  });

  it("keeps relations working when the database itself moves", () => {
    const schema = Database.parse(booksText("Authors.csv")).schema;
    schema.fields.push({
      key: "Sequel",
      type: "relation",
      relation: { target: "Books.csv" },
      visible: VIS,
    });
    const files = new Set(["Library/Authors.csv", "Archive/Books.csv"]);
    const exists = (p: string) => files.has(p);
    expect(moveSchema(schema, "Library/Books.csv", "Archive/Books.csv", exists)).toBe(true);
    expect(schema.fields[2].relation?.target).toBe("Library/Authors.csv");
    expect(schema.fields[4].relation?.target).toBe("Books.csv");
  });

  it("leaves short targets alone when the whole folder moved", () => {
    const schema = Database.parse(booksText("Authors.csv")).schema;
    const exists = (p: string) => p === "Shelf/Authors.csv";
    expect(moveSchema(schema, "Library/Books.csv", "Shelf/Books.csv", exists)).toBe(false);
    expect(schema.fields[2].relation?.target).toBe("Authors.csv");
  });

  it("follows a self-relation when the database is renamed in its folder", () => {
    const schema = Database.parse(booksText("Authors.csv")).schema;
    schema.fields.push({
      key: "Sequel",
      type: "relation",
      relation: { target: "Books.csv" },
      visible: VIS,
    });
    expect(moveSchema(schema, "Library/Books.csv", "Library/Novels.csv", () => true)).toBe(true);
    expect(schema.fields[4].relation?.target).toBe("Novels.csv");
    expect(schema.fields[2].relation?.target).toBe("Authors.csv");
  });
});

describe("Unit: schema line replacement", () => {
  it("replaces only the first line and keeps BOM, line endings and records", () => {
    const text = "\ufeff" + booksText().replace(/\n/g, "\r\n");
    const schema = readSchemaLine(text);
    expect(schema?.fields.map((f) => f.key)).toContain("Author country");
    if (!schema) return;
    schema.fields[2].relation = { target: "Elsewhere/Authors.csv" };
    const next = replaceSchemaLine(text, schema) ?? "";
    expect(next.startsWith("\ufeff#csv-dashboard:v1:")).toBe(true);
    const restOld = text.slice(text.indexOf("\r\n"));
    const restNew = next.slice(next.indexOf("\r\n"));
    expect(restNew).toBe(restOld);
    expect(readSchemaLine(next)?.fields[2].relation?.target).toBe("Elsewhere/Authors.csv");
  });

  it("does nothing for files without a schema line", () => {
    expect(readSchemaLine(AUTHORS)).toBeNull();
    expect(
      replaceSchemaLine(AUTHORS, { version: 1, fields: [], layout: { sections: [] } }),
    ).toBeNull();
  });
});

describe("Unit: lookup fields", () => {
  const books = () => Database.parse(booksText());
  const authors = () => Database.parse(AUTHORS);

  it("are kept in the schema without a column", () => {
    const db = books();
    expect(db.header).toEqual(["id", "Title", "Author"]);
    expect(db.field("Author country")?.type).toBe("lookup");
    expect(db.schema.layout.sections[0].items.map((i) => i.key)).toContain("Author country");
    expect(db.get(0, "Author country")).toBe("");
  });

  it("are never written into the records", () => {
    const db = books();
    const text = db.serialize(true);
    const lines = text.split("\n");
    expect(lines[1]).toBe("id,Title,Author");
    expect(text).not.toContain("United Kingdom");
    expect(
      decodeSchemaLine(lines[0])?.fields.find((f) => f.key === "Author country")?.lookup,
    ).toEqual({
      relation: "Author",
      field: "Country",
    });
    expect(db.serialize(false)).not.toContain("Author country");
  });

  it("read the value of the linked record", () => {
    const db = books();
    const f = db.field("Author country") as FieldSchema;
    const res = lookupValues(db, db.rows[0], f, authors());
    expect(res.values).toEqual(["United Kingdom"]);
    expect(res.field?.key).toBe("Country");
    expect(lookupText(res, DEFAULT_CONTEXT)).toBe("United Kingdom");
  });

  it("show every value of a multiple relation, in link order", () => {
    const db = books();
    const f = db.field("Author country") as FieldSchema;
    const res = lookupValues(db, db.rows[1], f, authors());
    expect(res.values).toEqual(["United Kingdom", "Japan"]);
    expect(lookupText(res, DEFAULT_CONTEXT)).toBe("United Kingdom, Japan");
  });

  it("are empty without a link, with a missing record or an empty value", () => {
    const db = books();
    const f = db.field("Author country") as FieldSchema;
    expect(lookupValues(db, db.rows[2], f, authors()).values).toEqual([]);
    expect(lookupValues(db, db.rows[3], f, authors()).values).toEqual([]);
    expect(lookupValues(db, ["5", "Quiet", "3"], f, authors()).values).toEqual([]);
  });

  it("work for an unsaved record (values of a draft)", () => {
    const db = books();
    const f = db.field("Author country") as FieldSchema;
    expect(lookupValues(db, ["9", "Draft", "2"], f, authors()).values).toEqual(["Japan"]);
  });

  it("explain what is missing", () => {
    const db = books();
    const f = db.field("Author country") as FieldSchema;
    expect(lookupValues(db, db.rows[0], f, null).problem).toBe("no-target");
    const noField = { ...f, lookup: { relation: "Author", field: "Shoe size" } };
    expect(lookupValues(db, db.rows[0], noField, authors()).problem).toBe("no-field");
    const noRel = { ...f, lookup: { relation: "Title", field: "Country" } };
    expect(lookupValues(db, db.rows[0], noRel, authors()).problem).toBe("no-relation");
  });

  it("sort by the linked value with the target field's type", () => {
    const db = Database.parse(
      booksText("People/Authors.csv", [
        {
          key: "Author born",
          type: "lookup",
          lookup: { relation: "Author", field: "Born" },
          visible: VIS,
        },
      ]),
    );
    const target = Database.parse(AUTHORS);
    const born = db.field("Author born") as FieldSchema;
    target.field("Born")!.type = "number";
    expect(lookupSortValue(lookupValues(db, db.rows[0], born, target))).toBe(1974);
    expect(lookupSortValue(lookupValues(db, db.rows[2], born, target))).toBe("");
  });

  it("make way for a real column with the same name", () => {
    const db = books();
    const header = ["id", "Title", "Author", "Author country"];
    const { schema } = reconcileSchema(db.schema, header, [["1", "x", "1", "Narnia"]]);
    expect(schema.fields.find((f) => f.key === "Author country")?.type).not.toBe("lookup");
  });

  it("follow a renamed relation column", () => {
    const db = books();
    db.renameColumn("Author", "Writer");
    expect(db.field("Author country")?.lookup?.relation).toBe("Writer");
  });
});

describe("Unit: lookups in the field configurator", () => {
  it("adds a lookup without adding a column", () => {
    const db = Database.parse(booksText());
    const before = db.serialize(true).split("\n").slice(1).join("\n");
    const draft = createDraft(db);
    const df = addField(draft, "Author born", "lookup");
    expect(draftProblems(draft).some((p) => p.uid === df.uid)).toBe(true);
    df.field.lookup = { relation: "Author", field: "Born" };
    expect(draftProblems(draft)).toEqual([]);
    applyDraft(db, draft);
    expect(db.header).toEqual(["id", "Title", "Author"]);
    expect(db.field("Author born")?.type).toBe("lookup");
    expect(db.serialize(true).split("\n").slice(1).join("\n")).toBe(before);
  });

  it("removes a lookup without touching the file", () => {
    const db = Database.parse(booksText());
    const draft = createDraft(db);
    const df = draft.fields.find((d) => d.field.key === "Author country");
    removeField(draft, df!.uid);
    expect(draft.removed).toEqual([]);
    applyDraft(db, draft);
    expect(db.field("Author country")).toBeUndefined();
    expect(db.header).toEqual(["id", "Title", "Author"]);
  });

  it("keeps lookups pointing at a renamed relation", () => {
    const db = Database.parse(booksText());
    const draft = createDraft(db);
    const rel = draft.fields.find((d) => d.field.key === "Author");
    rel!.field.key = "Writer";
    followRename(draft, "Author", "Writer");
    expect(draftProblems(draft)).toEqual([]);
    applyDraft(db, draft);
    expect(db.header).toEqual(["id", "Title", "Writer"]);
    expect(db.field("Author country")?.lookup?.relation).toBe("Writer");
  });

  it("keeps the layout place of a renamed lookup", () => {
    const db = Database.parse(booksText());
    const draft = createDraft(db);
    const lk = draft.fields.find((d) => d.field.key === "Author country");
    lk!.field.key = "Country of author";
    applyDraft(db, draft);
    const keys = db.schema.layout.sections[0].items.map((i) => i.key);
    expect(keys).toEqual(["id", "Title", "Author", "Country of author"]);
  });

  it("flags a lookup whose relation is gone", () => {
    const db = Database.parse(booksText());
    const draft = createDraft(db);
    const rel = draft.fields.find((d) => d.field.key === "Author");
    removeField(draft, rel!.uid);
    expect(
      draftProblems(draft)
        .map((p) => p.message)
        .join(" "),
    ).toMatch(/choose the relation/);
  });
});

describe("Unit: backward compatibility", () => {
  it("reads old schema lines with same-folder targets and no lookups", () => {
    const old: DatabaseSchema = {
      version: 1,
      idField: "id",
      fields: [
        { key: "id", type: "id", visible: VIS },
        { key: "Title", type: "text", visible: VIS },
        { key: "Author", type: "relation", relation: { target: "Authors.csv" }, visible: VIS },
      ],
      layout: { sections: [] },
    };
    const text = [encodeSchemaLine(old), "id,Title,Author", "1,Moss & Moonlight,1", ""].join("\n");
    const db = Database.parse(text);
    expect(db.field("Author")?.relation?.target).toBe("Authors.csv");
    expect(relationTargetPath("Library/Books.csv", db.field("Author")!.relation!.target)).toBe(
      "Library/Authors.csv",
    );
    // Records come back byte for byte; the schema keeps its relation as it was.
    const out = db.serialize(true);
    expect(out.slice(out.indexOf("\n"))).toBe(text.slice(text.indexOf("\n")));
    expect(readSchemaLine(out)?.fields[2].relation).toEqual({ target: "Authors.csv" });
  });
});

describe("Unit: new linked record", () => {
  it("asks for the editable fields and prefills the title", () => {
    const db = Database.parse(AUTHORS);
    expect(newRecordFields(db).map((f) => f.key)).toEqual(["Name", "Country", "Born"]);
    const values = prefilledRecord(db, "  Amara Okafor ");
    expect(values[db.col("Name")]).toBe("Amara Okafor");
    expect(values[db.col("id")]).toBe("4");
  });

  it("asks for required fields even when they are hidden in the form", () => {
    const db = Database.parse(AUTHORS);
    const country = db.field("Country")!;
    country.visible = { ...country.visible, form: false };
    expect(newRecordFields(db).map((f) => f.key)).toEqual(["Name", "Born"]);
    country.required = true;
    expect(newRecordFields(db).map((f) => f.key)).toContain("Country");
  });
});
