import { Database } from "../src/data/database";

const ctx = { locale: "en-US", currency: "EUR", dateDisplay: "D MMM YYYY" };
const CSV = "id;Name;City\n1;Ada Lovelace;London\n2;Alan Turing;Wilmslow\n";

describe("Unit: database", () => {
  it("keeps the delimiter and stores the schema in the first line", () => {
    const db = Database.parse(CSV);
    expect(db.schemaStored).toBe(false);
    db.schema.name = "People";
    const out = db.serialize();
    expect(out.split("\n")[0]).toMatch(/^#csv-dashboard:v1:/);
    expect(out.split("\n").slice(1).join("\n")).toBe(CSV);
    const again = Database.parse(out);
    expect(again.schemaStored).toBe(true);
    expect(again.schema.name).toBe("People");
    expect(again.serialize(false)).toBe(CSV);
  });

  it("generates IDs and adds records", () => {
    const db = Database.parse(CSV);
    expect(db.nextId()).toBe("3");
    const row = db.addRow();
    expect(db.get(row, "id")).toBe("3");
    expect(db.rowById("2")).toBe(1);
  });

  it("continues prefixed IDs", () => {
    const db = Database.parse("Key,Subject\nT-001,a\nT-002,b\n");
    expect(db.nextId("Key")).toBe("T-003");
  });

  it("adds an ID column when there is none", () => {
    const db = Database.parse("Name\nA\nB\n");
    db.addIdColumn();
    expect(db.header).toEqual(["id", "Name"]);
    expect(db.column("id")).toEqual(["1", "2"]);
    expect(db.schema.idField).toBe("id");
  });

  it("keeps a stored schema in step with new columns", () => {
    const db = Database.parse(CSV);
    const text = db
      .serialize()
      .replace("id;Name;City", "id;Name;City;Email")
      .replace(/London\n/, "London;ada@example.com\n");
    const next = Database.parse(text);
    expect(next.field("Email")?.type).toBe("email");
  });

  it("searches all fields, title matches first", () => {
    const db = Database.parse(CSV);
    expect(db.search("lon", ctx).map((h) => h.row)).toEqual([0]);
    expect(db.search("al tur", ctx)[0].row).toBe(1);
    expect(db.search("zzz", ctx)).toEqual([]);
  });
});
