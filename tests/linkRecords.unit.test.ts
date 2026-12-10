/**
 * Linking from the other side: on a brand's card, link an existing
 * collaboration. The value is written into the collaboration's relation
 * field; which records are offered, and the value before and after. Data in
 * the spirit of the sample vault's Mia's Kitchen (made up).
 */

import { Database } from "../src/data/database";
import { hasExactName, linkState, withLink, withoutLink } from "../src/data/linkRecords";
import { encodeSchemaLine } from "../src/schema/header";
import { DatabaseSchema, FieldSchema } from "../src/schema/types";

const VIS = { table: true, form: true, card: true };
const f = (key: string, type: FieldSchema["type"], extra: Partial<FieldSchema> = {}) =>
  ({ key, type, visible: VIS, ...extra }) as FieldSchema;

const schema: DatabaseSchema = {
  version: 1,
  idField: "id",
  titleField: "Title",
  layout: { sections: [] },
  fields: [
    f("id", "id", { readonly: true }),
    f("Title", "text"),
    f("Brand", "relation", { relation: { target: "Brands.csv" } }),
    f("Packages", "relation", { relation: { target: "Packages.csv", multiple: true } }),
  ],
};

const collaborations = Database.parse(
  [
    encodeSchemaLine(schema),
    "id,Title,Brand,Packages",
    "101,Oat latte pancakes,1,1",
    '102,Summer pesto,2,"1, 3"',
    "103,Sparkling lemonade,,",
    "",
  ].join("\n"),
);
const brand = collaborations.field("Brand") as FieldSchema;
const packages = collaborations.field("Packages") as FieldSchema;

describe("Unit: linking an existing record from the other side", () => {
  test("a single link: here, nowhere yet, or elsewhere", () => {
    expect(linkState(collaborations, 0, brand, "1")).toEqual({ kind: "linked" });
    expect(linkState(collaborations, 2, brand, "1")).toEqual({ kind: "free" });
    expect(linkState(collaborations, 1, brand, "1")).toEqual({ kind: "elsewhere", ids: ["2"] });
  });

  test("a multiple link is never elsewhere: one more link is added", () => {
    expect(linkState(collaborations, 1, packages, "3")).toEqual({ kind: "linked" });
    expect(linkState(collaborations, 0, packages, "3")).toEqual({ kind: "free" });
  });

  test("linking adds to a multiple link and replaces a single one", () => {
    expect(withLink("1, 3", "4", true)).toBe("1, 3, 4");
    expect(withLink("", "4", true)).toBe("4");
    expect(withLink("2", "1", false)).toBe("1");
    expect(withLink("1, 3", " 3 ", true)).toBe("1, 3");
  });

  test("unlinking removes only that link", () => {
    expect(withoutLink("1, 3, 4", "3")).toBe("1, 4");
    expect(withoutLink("2", "2")).toBe("");
    expect(withoutLink("2", "5")).toBe("2");
  });

  test("an exact name ignores case and accents; nothing typed never matches", () => {
    const names = ["Crème brûlée", "Summer pesto"];
    expect(hasExactName(names, " creme BRULEE ")).toBe(true);
    expect(hasExactName(names, "Summer")).toBe(false);
    expect(hasExactName(names, "  ")).toBe(false);
  });
});
