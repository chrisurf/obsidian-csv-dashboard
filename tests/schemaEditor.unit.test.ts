import { Database } from "../src/data/database";
import { applyDraft } from "../src/schemaEditor/apply";
import {
  addField,
  addIdField,
  changeType,
  createDraft,
  draftProblems,
  findField,
  invalidCount,
  keyError,
  moveField,
  redetect,
  removeField,
  restoreField,
  snapshot,
  valuesInData,
} from "../src/schemaEditor/draft";

const CSV = [
  "id,Name,Email,Status,Joined,Score",
  "1,Ada Lovelace,ada@example.com,Active,2024-01-05,10",
  "2,Alan Turing,alan@example.com,Active,2024-02-11,7",
  "3,Grace Hopper,grace@example.com,Paused,2024-03-20,9",
  "4,Edsger Dijkstra,edsger@example.com,Active,2024-04-02,x",
  "",
].join("\n");

const load = () => Database.parse(CSV);
const byKey = (draft: ReturnType<typeof createDraft>, key: string) => {
  const df = draft.fields.find((d) => d.field.key === key);
  if (!df) throw new Error(`no field ${key}`);
  return df;
};

describe("Unit: schema editor draft", () => {
  it("is a deep copy that does not touch the database", () => {
    const db = load();
    const draft = createDraft(db);
    byKey(draft, "Name").field.label = "Full name";
    byKey(draft, "Name").field.visible.card = false;
    expect(db.field("Name")?.label).toBeUndefined();
    expect(db.field("Name")?.visible.card).toBe(true);
    expect(draft.settings.titleUid).toBe(byKey(draft, "Name").uid);
  });

  it("tracks unsaved changes with a snapshot", () => {
    const draft = createDraft(load());
    const before = snapshot(draft);
    byKey(draft, "Email").field.required = true;
    expect(snapshot(draft)).not.toBe(before);
  });

  it("checks column names", () => {
    const draft = createDraft(load());
    const name = byKey(draft, "Name");
    expect(keyError(draft, name.uid, "Name")).toBeNull();
    expect(keyError(draft, name.uid, "")).toMatch(/Enter/);
    expect(keyError(draft, name.uid, "Email")).toMatch(/already used/);
    expect(keyError(draft, name.uid, " Name")).toMatch(/space/);
    expect(keyError(draft, null, "Phone")).toBeNull();
  });

  it("drops options of the old type and adds defaults for the new one", () => {
    const draft = createDraft(load());
    const status = byKey(draft, "Status");
    expect(status.field.type).toBe("select");
    changeType(status.field, "rating");
    expect(status.field.options).toBeUndefined();
    expect(status.field.max).toBe(5);
    changeType(status.field, "relation");
    expect(status.field.relation).toEqual({ target: "" });
    expect(status.field.max).toBeUndefined();
  });

  it("counts values that would be invalid under a new type", () => {
    const db = load();
    const draft = createDraft(db);
    const score = byKey(draft, "Score");
    const probe = { ...score.field };
    changeType(probe, "number");
    expect(invalidCount(db.column("Score"), probe)).toEqual({ invalid: 1, filled: 4 });
    changeType(probe, "email");
    expect(invalidCount(db.column("Email"), probe)).toEqual({ invalid: 0, filled: 4 });
  });

  it("lists distinct values found in the data", () => {
    expect(valuesInData(["a", " b ", "", "a"], false)).toEqual(["a", "b"]);
    expect(valuesInData(["x, y", "y; z"], true)).toEqual(["x", "y", "z"]);
  });

  it("reports problems that block saving", () => {
    const draft = createDraft(load());
    byKey(draft, "Email").field.key = "Name";
    byKey(draft, "Score").field.pattern = "([";
    const rel = addField(draft, "Customer", "relation");
    const problems = draftProblems(draft);
    expect(problems.map((p) => p.uid)).toEqual(
      expect.arrayContaining([byKey(draft, "Score").uid, rel.uid]),
    );
    expect(problems.some((p) => /already used/.test(p.message))).toBe(true);
  });

  it("detects types again but keeps names and labels", () => {
    const db = load();
    const draft = createDraft(db);
    const joined = byKey(draft, "Joined");
    changeType(joined.field, "text");
    joined.field.label = "Member since";
    joined.field.key = "Since";
    redetect(draft, db);
    expect(joined.field.type).toBe("date");
    expect(joined.field.label).toBe("Member since");
    expect(joined.field.key).toBe("Since");
  });
});

describe("Unit: schema editor applyDraft", () => {
  it("renames a field and keeps its edits", () => {
    const db = load();
    const draft = createDraft(db);
    const name = byKey(draft, "Name");
    name.field.key = "Full name";
    name.field.label = "Person";
    name.field.required = true;
    applyDraft(db, draft);
    expect(db.header).toEqual(["id", "Full name", "Email", "Status", "Joined", "Score"]);
    expect(db.get(0, "Full name")).toBe("Ada Lovelace");
    expect(db.field("Full name")).toMatchObject({ label: "Person", required: true });
    expect(db.field("Name")).toBeUndefined();
    expect(db.schema.titleField).toBe("Full name");
    const layoutKeys = db.schema.layout.sections.flatMap((s) => s.items.map((i) => i.key));
    expect(layoutKeys).toContain("Full name");
    expect(layoutKeys).not.toContain("Name");
    expect(db.schemaStored).toBe(true);
  });

  it("swaps two column names", () => {
    const db = load();
    const draft = createDraft(db);
    const name = byKey(draft, "Name");
    const email = byKey(draft, "Email");
    name.field.key = "Email";
    email.field.key = "Name";
    applyDraft(db, draft);
    expect(db.header).toEqual(["id", "Email", "Name", "Status", "Joined", "Score"]);
    expect(db.get(0, "Email")).toBe("Ada Lovelace");
    expect(db.field("Email")?.type).toBe("text");
    expect(db.field("Name")?.type).toBe("email");
    expect(db.schema.titleField).toBe("Email");
  });

  it("removes the title field", () => {
    const db = load();
    const draft = createDraft(db);
    removeField(draft, byKey(draft, "Name").uid);
    expect(draft.settings.titleUid).toBeUndefined();
    applyDraft(db, draft);
    expect(db.header).toEqual(["id", "Email", "Status", "Joined", "Score"]);
    expect(db.rows[0]).toEqual(["1", "ada@example.com", "Active", "2024-01-05", "10"]);
    expect(db.schema.titleField).toBeUndefined();
    expect(db.schema.fields.map((f) => f.key)).not.toContain("Name");
  });

  it("adds a field at the end of the file", () => {
    const db = load();
    const draft = createDraft(db);
    const phone = addField(draft, "Phone", "phone");
    phone.field.placeholder = "+1 555 0100";
    applyDraft(db, draft);
    expect(db.header[db.header.length - 1]).toBe("Phone");
    expect(db.column("Phone")).toEqual(["", "", "", ""]);
    expect(db.field("Phone")).toMatchObject({ type: "phone", placeholder: "+1 555 0100" });
    const layoutKeys = db.schema.layout.sections.flatMap((s) => s.items.map((i) => i.key));
    expect(layoutKeys).toContain("Phone");
  });

  it("removes a column and adds a new one with the same name", () => {
    const db = load();
    const draft = createDraft(db);
    removeField(draft, byKey(draft, "Score").uid);
    addField(draft, "Score", "rating");
    applyDraft(db, draft);
    expect(db.column("Score")).toEqual(["", "", "", ""]);
    expect(db.field("Score")?.type).toBe("rating");
  });

  it("orders fields like the list without moving CSV columns", () => {
    const db = load();
    const draft = createDraft(db);
    moveField(draft, draft.fields.length - 1, 0);
    applyDraft(db, draft);
    expect(db.header).toEqual(["id", "Name", "Email", "Status", "Joined", "Score"]);
    expect(db.schema.fields.map((f) => f.key)).toEqual([
      "Score",
      "id",
      "Name",
      "Email",
      "Status",
      "Joined",
    ]);
  });

  it("adds an ID column to a database without one", () => {
    const db = Database.parse("Name,City\nA,X\nB,Y\n");
    const draft = createDraft(db);
    expect(draft.settings.idUid).toBeUndefined();
    const id = addIdField(draft);
    expect(findField(draft, draft.settings.idUid)).toBe(id);
    applyDraft(db, draft);
    expect(db.header).toEqual(["id", "Name", "City"]);
    expect(db.column("id")).toEqual(["1", "2"]);
    expect(db.schema.idField).toBe("id");
    expect(db.field("id")?.type).toBe("id");
  });

  it("applies database settings and ignores a non-image image field", () => {
    const db = load();
    const draft = createDraft(db);
    draft.settings.name = "  People ";
    draft.settings.recordName = "Person";
    draft.settings.icon = "users";
    draft.settings.subtitleUid = byKey(draft, "Email").uid;
    draft.settings.imageUid = byKey(draft, "Name").uid;
    applyDraft(db, draft);
    expect(db.schema).toMatchObject({
      name: "People",
      recordName: "Person",
      icon: "users",
      subtitleField: "Email",
    });
    expect(db.schema.imageField).toBeUndefined();
  });

  it("moves table column widths with a rename and survives a round trip", () => {
    const db = load();
    db.schema.table = { widths: { Name: 200, Score: 80 }, sort: { key: "Name", dir: "asc" } };
    const draft = createDraft(db);
    byKey(draft, "Name").field.key = "Person";
    removeField(draft, byKey(draft, "Score").uid);
    applyDraft(db, draft);
    expect(db.schema.table).toEqual({
      widths: { Person: 200 },
      sort: { key: "Person", dir: "asc" },
    });
    const again = Database.parse(db.serialize());
    expect(again.field("Person")?.type).toBe("text");
    expect(again.schemaStored).toBe(true);
  });
});

describe("Unit: schema editor removal undo", () => {
  it("restores a removed column before saving", () => {
    const db = load();
    const draft = createDraft(db);
    const email = byKey(draft, "Email");
    removeField(draft, email.uid);
    expect(draft.removed).toEqual(["Email"]);
    restoreField(draft, email.uid);
    expect(draft.removed).toEqual([]);
    expect(draft.trash).toEqual([]);
    applyDraft(db, draft);
    expect(db.header).toContain("Email");
    expect(db.schema.fields.map((f) => f.key).pop()).toBe("Email");
  });
});
