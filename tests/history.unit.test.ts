/**
 * Undo and redo of saved changes: one step per action, exactly that change
 * turned back, conflicts when a value changed meanwhile, and the limit.
 * Data in the spirit of the sample vault's Mia's Kitchen (made up).
 */

import { Database } from "../src/data/database";
import { applyStep, Change, conflicts, History, rowAfter, Step } from "../src/data/history";

const CSV = [
  "id,Title,Status,Fee",
  "101,Oat latte pancakes,Posted,650",
  "102,Summer pesto,Confirmed,550",
  "103,Sparkling lemonade,Requested,300",
  "",
].join("\n");

const load = () => Database.parse(CSV);
const step = (...changes: Change[]): Step => ({ label: "x", detail: "x", time: 0, changes });

describe("Unit: undo history", () => {
  test("a field: undo turns back exactly that value, redo repeats it", () => {
    const db = load();
    db.set(1, "Status", "Posted");
    const s = step({
      kind: "set",
      row: 1,
      id: "102",
      key: "Status",
      before: "Confirmed",
      after: "Posted",
    });
    expect(conflicts(db, s, "undo")).toEqual([]);
    applyStep(db, s, "undo");
    expect(db.serialize(false)).toBe(CSV);
    applyStep(db, s, "redo");
    expect(db.get(1, "Status")).toBe("Posted");
  });

  test("a value changed meanwhile is a conflict", () => {
    const db = load();
    const s = step({
      kind: "set",
      row: 1,
      id: "102",
      key: "Status",
      before: "Requested",
      after: "Posted",
    });
    expect(conflicts(db, s, "undo")).toEqual([{ change: s.changes[0], reason: "changed" }]);
  });

  test("records are found by ID, even when others moved", () => {
    const db = load();
    db.deleteRow(0);
    const s = step({ kind: "set", row: 2, id: "103", key: "Fee", before: "250", after: "300" });
    expect(conflicts(db, s, "undo")).toEqual([]);
    applyStep(db, s, "undo");
    expect(db.get(1, "Fee")).toBe("250");
    expect(rowAfter(db, s)).toBe(1);
  });

  test("a deleted record comes back at its place; redo deletes it again", () => {
    const db = load();
    const values = db.rows[1].slice();
    db.deleteRow(1);
    const s = step({ kind: "delete", row: 1, id: "102", values });
    expect(conflicts(db, s, "undo")).toEqual([]);
    applyStep(db, s, "undo");
    expect(db.serialize(false)).toBe(CSV);
    expect(conflicts(db, s, "undo")).toEqual([{ change: s.changes[0], reason: "exists" }]);
    applyStep(db, s, "redo");
    expect(db.size).toBe(2);
  });

  test("an added record is removed again, unless it changed since", () => {
    const db = load();
    const r = db.addRow(["104", "Iced matcha", "Requested", "350"]);
    const s = step({ kind: "insert", row: r, id: "104", values: db.rows[r].slice() });
    expect(conflicts(db, s, "undo")).toEqual([]);
    db.set(r, "Fee", "400");
    expect(conflicts(db, s, "undo")[0].reason).toBe("changed");
    db.set(r, "Fee", "350");
    applyStep(db, s, "undo");
    expect(db.serialize(false)).toBe(CSV);
  });

  test("a record saved with the Save button turns back as a whole", () => {
    const db = load();
    const before = db.rows[2].slice();
    const after = ["103", "Sparkling lemonade", "Confirmed", "320"];
    db.rows[2] = after.slice();
    const s = step({ kind: "replace", row: 2, id: "103", before, after });
    applyStep(db, s, "undo");
    expect(db.serialize(false)).toBe(CSV);
  });

  test("a record that is gone is reported missing and skipped", () => {
    const db = load();
    db.deleteRow(2);
    const s = step({ kind: "set", row: 2, id: "103", key: "Fee", before: "250", after: "300" });
    expect(conflicts(db, s, "undo")[0].reason).toBe("missing");
    applyStep(db, s, "undo");
    expect(db.size).toBe(2);
  });

  test("the stacks: a new action clears redo; the limit drops the oldest", () => {
    const h = new History(2);
    const a = {
      ...step({ kind: "set", row: 0, id: "", key: "Fee", before: "1", after: "2" }),
      label: "a",
    };
    const b = { ...a, label: "b" };
    const c = { ...a, label: "c" };
    expect(h.canUndo()).toBe(false);
    h.record(a);
    h.record(b);
    h.record(c);
    expect(h.steps("undo").map((s) => s.label)).toEqual(["c", "b"]);
    h.moved("undo");
    expect(h.next("redo")?.label).toBe("c");
    expect(h.next("undo")?.label).toBe("b");
    h.record(a);
    expect(h.canRedo()).toBe(false);
    h.record(step());
    expect(h.steps("undo")).toHaveLength(2);
  });
});
