/**
 * A made-up cooking class: lessons in chapters that require other lessons
 * of the same list (a relation within one database), with a lookup through
 * it. Lessons 7 and 8 require each other (a cycle on purpose).
 */

import { Database } from "../../src/data/database";
import { encodeSchemaLine } from "../../src/schema/header";
import { DatabaseSchema, FieldSchema } from "../../src/schema/types";

export const VIS = { table: true, form: true, card: true };

export const LESSON_FIELDS: FieldSchema[] = [
  { key: "id", type: "id", readonly: true, visible: VIS },
  { key: "Title", type: "text", visible: VIS },
  {
    key: "Chapter",
    type: "select",
    options: [
      { value: "Basics", color: "green" },
      { value: "Doughs", color: "orange" },
      { value: "Sauces", color: "red" },
    ],
    visible: VIS,
  },
  { key: "Nr", type: "number", visible: VIS },
  { key: "Status", type: "select", options: [{ value: "Done" }, { value: "Next" }], visible: VIS },
  {
    key: "Requires",
    type: "relation",
    relation: { target: "Lessons.csv", multiple: true, inverse: "Required by" },
    visible: VIS,
  },
  {
    key: "Required titles",
    type: "lookup",
    lookup: { relation: "Requires", field: "Title" },
    visible: VIS,
  },
];

export const LESSON_ROWS = [
  "id,Title,Chapter,Nr,Status,Requires",
  "1,Knife skills,Basics,1,Done,",
  "2,Stocks,Basics,2,Done,1",
  "3,Bread dough,Doughs,1,Next,1",
  "4,Pasta dough,Doughs,2,,3",
  "5,Tomato sauce,Sauces,1,,2",
  '6,Lasagne,Sauces,2,,"4, 5"',
  "7,Sourdough starter,Doughs,3,,8",
  "8,Sourdough loaf,Doughs,4,,7",
];

export function lessons(): Database {
  const schema: DatabaseSchema = {
    version: 1,
    idField: "id",
    titleField: "Title",
    fields: LESSON_FIELDS.map((f) => ({ ...f })),
    layout: { sections: [] },
  };
  return Database.parse([encodeSchemaLine(schema), ...LESSON_ROWS, ""].join("\n"));
}

/** Titles by ID, the way a dashboard names linked records. */
export function lessonTitles(db: Database): Map<string, string> {
  const m = new Map<string, string>();
  for (let r = 0; r < db.size; r++) m.set(db.idOf(r), db.title(r));
  return m;
}
