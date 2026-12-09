import { readFileSync } from "fs";
import { join } from "path";
import { Database } from "../src/data/database";
import { CrossFilter, FilterTarget, toggleFilter } from "../src/dashboard/crossFilter";
import {
  filteredPaths,
  LinkedDatabase,
  narrowingText,
  narrowRows,
} from "../src/dashboard/linkedFilter";

const LIB = join(__dirname, "../test/vaults/sample/Home Library");
const read = (f: string) => readFileSync(join(LIB, f), "utf8");
const authorsDb = Database.parse(read("Authors.csv"), { currency: "EUR" });
const booksDb = Database.parse(read("Books.csv"), {
  currency: "EUR",
  siblings: [{ file: "Authors.csv", ids: authorsDb.column("id") }],
});

const AUTHORS = "Home Library/Authors.csv";
const BOOKS = "Home Library/Books.csv";
const authors: LinkedDatabase = { path: AUTHORS, name: "Authors", db: authorsDb, links: [] };
const books: LinkedDatabase = {
  path: BOOKS,
  name: "Books",
  db: booksDb,
  links: [{ key: "Author", label: "Author", target: AUTHORS }],
};
const all = [authors, books];
const lookup = (dbs: LinkedDatabase[]) => (path: string) => dbs.find((d) => d.path === path);

const on = (db: LinkedDatabase, key: string): FilterTarget => ({
  path: db.path,
  database: db.name,
  key,
  field: key,
});
const pick = (state: CrossFilter, db: LinkedDatabase, key: string, ...values: string[]) =>
  values.reduce(
    (s, v) => toggleFilter(s, on(db, key), { value: v, label: v }, db.db.field(key)!),
    state,
  );
const column = (db: LinkedDatabase, rows: Set<number> | undefined, key: string) =>
  [...(rows ?? [])].map((r) => db.db.get(r, key));

describe("Unit: clickable filters along relations", () => {
  it("leaves widgets alone without filters", () => {
    const n = narrowRows([], books, lookup(all));
    expect(n).toEqual({ only: undefined, direct: [], indirect: [] });
  });

  it("forward: books by the authors that pass the filter", () => {
    const state = pick([], authors, "Country", "Japan");
    const n = narrowRows(state, books, lookup(all));
    expect(column(books, n.only, "Title")).toEqual([
      "Letters from the Orchard",
      "Midnight at the Night Market",
    ]);
    expect(n.direct).toEqual([]);
    expect(n.indirect).toMatchObject([
      { path: AUTHORS, database: "Authors", direction: "forward", via: "Author" },
    ]);
    expect(narrowingText(n)).toBe("Authors · Country: Japan, through Author");
  });

  it("backward: authors with at least one book that passes the filter", () => {
    const state = pick([], books, "Status", "Reading");
    const n = narrowRows(state, authors, lookup(all));
    expect(column(authors, n.only, "Name")).toEqual(["Kenji Arata", "Amara Okafor"]);
    expect(n.indirect).toMatchObject([{ direction: "backward", via: "Books" }]);
  });

  it("combines own and linked filters with and", () => {
    let state = pick([], authors, "Country", "Japan", "Nigeria");
    state = pick(state, books, "Status", "Reading");
    const n = narrowRows(state, books, lookup(all));
    expect(column(books, n.only, "Title")).toEqual([
      "The Fox Who Read Maps",
      "Midnight at the Night Market",
    ]);
    expect(narrowingText(n)).toBe(
      "Status: Reading; Authors · Country: Japan or Nigeria, through Author",
    );
    // The authors: Japan or Nigeria, and with a book being read — one step each way, no chain.
    const a = narrowRows(state, authors, lookup(all));
    expect(column(authors, a.only, "Name")).toEqual(["Kenji Arata", "Amara Okafor"]);
  });

  it("a chart's own field does not narrow it, linked filters still do", () => {
    let state = pick([], books, "Status", "Read");
    state = pick(state, authors, "Country", "Sweden");
    const n = narrowRows(state, books, lookup(all), "Status");
    expect(column(books, n.only, "Title")).toEqual(["Moss & Moonlight", "A Short History of Snow"]);
  });

  it("ignores filters on databases without a link, and unknown ones", () => {
    const other: LinkedDatabase = {
      path: "Elsewhere/Recipes.csv",
      name: "Recipes",
      db: Database.parse("id,Name,Course\n1,Soup,Starter\n2,Cake,Dessert\n"),
      links: [],
    };
    const state = pick([], other, "Course", "Starter");
    expect(narrowRows(state, books, lookup([...all, other])).only).toBeUndefined();
    expect(narrowRows(state, books, lookup(all)).only).toBeUndefined();
    expect(filteredPaths(state)).toEqual(["Elsewhere/Recipes.csv"]);
  });

  it("matches cells with several linked records when any of them passes, across folders", () => {
    const people: LinkedDatabase = {
      path: "Contacts/People.csv",
      name: "People",
      db: Database.parse("id,Name,City\np1,Ada,Lisbon\np2,Ben,Oslo\np3,Cleo,Lisbon\n"),
      links: [],
    };
    const events: LinkedDatabase = {
      path: "Events/Events.csv",
      name: "Events",
      db: Database.parse(
        'id,Event,Guests\ne1,Picnic,"p1, p2"\ne2,Quiz night,p2\ne3,Book club,"p3"\ne4,Walk,\n',
      ),
      links: [{ key: "Guests", label: "Guests", target: "contacts/people.csv", multiple: true }],
    };
    const dbs = lookup([people, events]);
    const byCity = pick([], people, "City", "Lisbon");
    const n = narrowRows(byCity, events, dbs);
    expect(column(events, n.only, "Event")).toEqual(["Picnic", "Book club"]);

    // Backward with several IDs per cell: everyone at a picnic.
    const picnic = pick([], events, "Event", "Picnic");
    const p = narrowRows(picnic, people, dbs);
    expect(column(people, p.only, "Name")).toEqual(["Ada", "Ben"]);
  });

  it("prefers the forward link when both databases link to each other", () => {
    const a: LinkedDatabase = {
      path: "A.csv",
      name: "Teams",
      db: Database.parse("id,Team,Lead\nt1,Red,m2\nt2,Blue,m1\n"),
      links: [{ key: "Lead", label: "Lead", target: "M.csv" }],
    };
    const m: LinkedDatabase = {
      path: "M.csv",
      name: "Members",
      db: Database.parse("id,Name,Team\nm1,Ann,t1\nm2,Bo,t2\n"),
      links: [{ key: "Team", label: "Team", target: "A.csv" }],
    };
    const state = pick([], a, "Team", "Red");
    const n = narrowRows(state, m, lookup([a, m]));
    // Forward through Members.Team (Ann is in Red), not backward through Red's lead (Bo).
    expect(column(m, n.only, "Name")).toEqual(["Ann"]);
    expect(n.indirect[0]).toMatchObject({ direction: "forward", via: "Team" });
  });
});
