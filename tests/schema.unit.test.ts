import { decodeSchemaLine, encodeSchemaLine, isSchemaLine } from "../src/schema/header";
import { detectSchema, entityName } from "../src/schema/detect";
import { formatDate, parseDate } from "../src/schema/dates";
import { displayValue, parseNumber } from "../src/schema/format";
import { validateValue } from "../src/schema/validate";
import { DatabaseSchema, FieldSchema } from "../src/schema/types";

const ctx = { locale: "en-US", currency: "EUR", dateDisplay: "D MMM YYYY" };
const field = (f: Partial<FieldSchema>): FieldSchema => ({
  key: "x",
  type: "text",
  visible: { table: true, form: true, card: true },
  ...f,
});

describe("Unit: schema line", () => {
  it("round-trips a schema with unicode and has no CSV-special characters", () => {
    const schema: DatabaseSchema = {
      version: 1,
      name: "Kunden – Übersicht",
      fields: [field({ key: "Name", label: "Näme" })],
      layout: { sections: [{ id: "g", title: "Allgemein", items: [{ key: "Name", width: 6 }] }] },
    };
    const line = encodeSchemaLine(schema);
    expect(isSchemaLine(line)).toBe(true);
    expect(line).not.toMatch(/[,;"\t\s]/);
    const back = decodeSchemaLine(line);
    expect(back?.name).toBe("Kunden – Übersicht");
    expect(back?.fields[0].label).toBe("Näme");
    expect(back?.fields[0].visible).toEqual({ table: true, form: true, card: true });
  });

  it("returns null for damaged lines", () => {
    expect(decodeSchemaLine("#csv-dashboard:v1:@@@")).toBeNull();
    expect(decodeSchemaLine("Name,Email")).toBeNull();
  });
});

describe("Unit: detection", () => {
  const header = [
    "id",
    "Name",
    "Email",
    "Phone",
    "Status",
    "Since",
    "Revenue",
    "Active",
    "Photo",
    "Tags",
    "Zip",
  ];
  const rows = [
    [
      "1",
      "Ada",
      "ada@example.com",
      "+1 555 0101",
      "Lead",
      "2024-01-05",
      "1,250.00",
      "yes",
      "[[ada.png]]",
      "vip, tech",
      "01234",
    ],
    [
      "2",
      "Ben",
      "ben@example.com",
      "+1 555 0102",
      "Customer",
      "2024-02-11",
      "300.50",
      "no",
      "",
      "tech",
      "02345",
    ],
    [
      "3",
      "Cleo",
      "cleo@example.com",
      "+1 555 0103",
      "Customer",
      "2024-03-20",
      "99.00",
      "yes",
      "cleo.jpg",
      "retail",
      "03456",
    ],
    [
      "4",
      "Dan",
      "dan@example.com",
      "+1 555 0104",
      "Lead",
      "2024-04-02",
      "10.00",
      "no",
      "",
      "vip",
      "04567",
    ],
    [
      "5",
      "Eve",
      "eve@example.com",
      "+1 555 0105",
      "Partner",
      "2024-05-15",
      "5.00",
      "yes",
      "",
      "",
      "05678",
    ],
  ];
  const s = detectSchema(header, rows, { currency: "EUR" });
  const type = (k: string) => s.fields.find((f) => f.key === k)?.type;

  it("detects field types", () => {
    expect(type("id")).toBe("id");
    expect(type("Name")).toBe("text");
    expect(type("Email")).toBe("email");
    expect(type("Phone")).toBe("phone");
    expect(type("Status")).toBe("select");
    expect(type("Since")).toBe("date");
    expect(type("Revenue")).toBe("currency");
    expect(type("Active")).toBe("boolean");
    expect(type("Photo")).toBe("image");
    expect(type("Tags")).toBe("multiselect");
    expect(type("Zip")).not.toBe("number");
  });

  it("picks the special fields and lays out every field", () => {
    expect(s.idField).toBe("id");
    expect(s.titleField).toBe("Name");
    expect(s.imageField).toBe("Photo");
    const keys = s.layout.sections.flatMap((x) => x.items.map((i) => i.key));
    expect(keys.sort()).toEqual([...header].sort());
  });

  it("detects relations to sibling files", () => {
    const t = detectSchema(
      ["Ticket", "Customer ID"],
      [
        ["T1", "2"],
        ["T2", "1"],
      ],
      {
        siblings: [{ file: "Customers.csv", ids: ["1", "2", "3"] }],
      },
    );
    expect(t.fields[1].type).toBe("relation");
    expect(t.fields[1].relation?.target).toBe("Customers.csv");
    expect(entityName("Companies.csv")).toBe("company");
  });

  it("detects German formats", () => {
    const g = detectSchema(
      ["Datum", "Betrag"],
      [
        ["05.01.2024", "1.250,00"],
        ["11.02.2024", "300,50"],
      ],
    );
    expect(g.fields[0]).toMatchObject({ type: "date", dateFormat: "DD.MM.YYYY" });
    expect(g.fields[1]).toMatchObject({ type: "currency", decimalSeparator: "," });
  });
});

describe("Unit: formatting", () => {
  it("formats and parses dates", () => {
    const p = parseDate("31.12.2024", "DD.MM.YYYY");
    expect(p).toMatchObject({ year: 2024, month: 12, day: 31 });
    expect(parseDate("31.02.2024", "DD.MM.YYYY")).toBeNull();
    expect(formatDate(p!, "D MMM YYYY", "en-US")).toBe("31 Dec 2024");
    expect(formatDate(p!, "[Q] YYYY")).toBe("Q 2024");
  });

  it("parses numbers with either separator", () => {
    expect(parseNumber("1.250,50", ",")).toBe(1250.5);
    expect(parseNumber("1,250.50")).toBe(1250.5);
    expect(parseNumber("€ 12")).toBe(12);
    expect(parseNumber("abc")).toBeNull();
  });

  it("shows values in their display format", () => {
    expect(displayValue("1250.5", field({ type: "currency", currency: "USD" }), ctx)).toBe(
      "$1,250.50",
    );
    expect(displayValue("2024-03-01", field({ type: "date" }), ctx)).toBe("1 Mar 2024");
    expect(displayValue("yes", field({ type: "boolean" }), ctx)).toBe("Yes");
    expect(displayValue("3", field({ type: "rating" }), ctx)).toBe("★★★☆☆");
  });
});

describe("Unit: validation", () => {
  it("validates by type, range, pattern and uniqueness", () => {
    expect(validateValue("", field({ required: true }))).toMatch(/required/);
    expect(validateValue("nope", field({ type: "email" }))).toMatch(/email/);
    expect(validateValue("+49 30 23125 123", field({ type: "phone" }))).toBeNull();
    expect(validateValue("12a", field({ type: "phone" }))).toMatch(/phone/);
    expect(validateValue("2024-13-01", field({ type: "date" }))).toMatch(/date/);
    expect(validateValue("5", field({ type: "number", max: 3 }))).toMatch(/at most 3/);
    expect(
      validateValue("AB", field({ pattern: "^[A-Z]{3}$", patternMessage: "Three letters" })),
    ).toBe("Three letters");
    expect(validateValue("a", field({ unique: true }), { column: ["a", "a"], row: 0 })).toMatch(
      /already used/,
    );
    expect(validateValue("a", field({ unique: true }), { column: ["a", "b"], row: 0 })).toBeNull();
  });
});
