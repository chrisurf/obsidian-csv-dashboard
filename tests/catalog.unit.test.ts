import {
  CatalogEntry,
  filterEntries,
  folderOf,
  foldersOf,
  groupEntries,
  removeFromList,
  renameInList,
  searchSuggestions,
  sortEntries,
  summarizeDashboard,
  toggleInList,
} from "../src/browser/catalog";

const e = (path: string, name: string, mtime = 0, size = 0, favorite = false): CatalogEntry => ({
  path,
  name,
  mtime,
  size,
  favorite,
});

const ENTRIES = [
  e("Home Library/Books.csv", "Books", 300, 42),
  e("Home Library/Authors.csv", "Authors", 100, 7, true),
  e("Kitchen/Recipes.csv", "Recipes", 200, 12),
  e("Inbox.csv", "Inbox", 50, 3),
  e("Kitchen/Crème brûlée.csv", "Crème brûlée", 10, 1),
];

const names = (list: CatalogEntry[]) => list.map((x) => x.name);

describe("Unit: catalog filtering", () => {
  test("folderOf and foldersOf put the root first", () => {
    expect(folderOf("Inbox.csv")).toBe("");
    expect(folderOf("a/b/c.csv")).toBe("a/b");
    expect(foldersOf(ENTRIES)).toEqual(["", "Home Library", "Kitchen"]);
  });

  test("search matches every word in name or path, ignoring accents", () => {
    expect(names(filterEntries(ENTRIES, { text: "creme" }))).toEqual(["Crème brûlée"]);
    expect(names(filterEntries(ENTRIES, { text: "library boo" }))).toEqual(["Books"]);
    expect(filterEntries(ENTRIES, { text: "  " })).toHaveLength(5);
  });

  test("folder and favorites filters", () => {
    expect(names(filterEntries(ENTRIES, { text: "", folder: "" }))).toEqual(["Inbox"]);
    expect(names(filterEntries(ENTRIES, { text: "", folder: "Kitchen" }))).toEqual([
      "Recipes",
      "Crème brûlée",
    ]);
    expect(names(filterEntries(ENTRIES, { text: "", favoritesOnly: true }))).toEqual(["Authors"]);
  });
});

describe("Unit: catalog sorting and grouping", () => {
  test("sorts by name, last change, size and folder", () => {
    expect(names(sortEntries(ENTRIES, "name"))).toEqual([
      "Authors",
      "Books",
      "Crème brûlée",
      "Inbox",
      "Recipes",
    ]);
    expect(names(sortEntries(ENTRIES, "modified"))[0]).toBe("Books");
    expect(names(sortEntries(ENTRIES, "size", "asc"))[0]).toBe("Crème brûlée");
    expect(names(sortEntries(ENTRIES, "folder"))).toEqual([
      "Inbox",
      "Authors",
      "Books",
      "Crème brûlée",
      "Recipes",
    ]);
  });

  test("favorites come first, then one group per folder", () => {
    const groups = groupEntries(ENTRIES, "folder", "asc", true);
    expect(groups.map((g) => g.key)).toEqual([
      "favorites",
      "folder:",
      "folder:Home Library",
      "folder:Kitchen",
    ]);
    expect(names(groups[0].entries)).toEqual(["Authors"]);
    expect(names(groups[2].entries)).toEqual(["Books"]);
  });

  test("without folders: favorites, then all others in sort order", () => {
    const groups = groupEntries(ENTRIES, "size", "desc", false);
    expect(groups.map((g) => g.key)).toEqual(["favorites", "all"]);
    expect(names(groups[1].entries)).toEqual(["Books", "Recipes", "Inbox", "Crème brûlée"]);
  });

  test("folders in reverse when sorting by folder descending", () => {
    const keys = groupEntries(ENTRIES, "folder", "desc", true).map((g) => g.key);
    expect(keys).toEqual(["favorites", "folder:Kitchen", "folder:Home Library", "folder:"]);
  });
});

describe("Unit: catalog suggestions", () => {
  test("names that start with the text come first, then folders", () => {
    const s = searchSuggestions(ENTRIES, "re");
    expect(s[0]).toEqual({
      kind: "entry",
      value: "Recipes",
      path: "Kitchen/Recipes.csv",
      key: "Kitchen/Recipes.csv",
    });
    expect(searchSuggestions(ENTRIES, "kitch")).toEqual([{ kind: "folder", value: "Kitchen" }]);
  });

  test("a word inside the name matches too, accents ignored", () => {
    expect(searchSuggestions(ENTRIES, "brulee").map((x) => x.value)).toEqual(["Crème brûlée"]);
  });

  test("respects the limit", () => {
    expect(searchSuggestions(ENTRIES, "", 2)).toHaveLength(2);
  });
});

describe("Unit: catalog favorites", () => {
  test("follow renames of files and folders", () => {
    const list = ["Kitchen/Recipes.csv", "Kitchen/Menu.md", "Other.csv"];
    expect(renameInList(list, "Kitchen/Recipes.csv", "Kitchen/Dishes.csv")).toEqual([
      "Kitchen/Dishes.csv",
      "Kitchen/Menu.md",
      "Other.csv",
    ]);
    expect(renameInList(list, "Kitchen", "Cooking")).toEqual([
      "Cooking/Recipes.csv",
      "Cooking/Menu.md",
      "Other.csv",
    ]);
    expect(renameInList(list, "Kit", "X")).toEqual(list);
  });

  test("drop deleted files and folders", () => {
    expect(removeFromList(["a/b.csv", "a/c.md", "ab.csv"], "a")).toEqual(["ab.csv"]);
  });

  test("toggle adds once and removes", () => {
    expect(toggleInList(["a"], "a", true)).toEqual(["a"]);
    expect(toggleInList(["a"], "b", true)).toEqual(["a", "b"]);
    expect(toggleInList(["a", "b"], "a", false)).toEqual(["b"]);
  });
});

describe("Unit: dashboard summary", () => {
  test("counts tiles and widgets and lists the databases once", () => {
    const note = [
      "---",
      "csv-dashboard: true",
      "---",
      "| Database | File | Open as |",
      "| --- | --- | --- |",
      "| Books | [[Books.csv]] | table |",
      "| Authors | [[Authors.csv]] | card |",
      "",
      "> [!metric] Books read",
      "> - source: [[Books.csv]]",
      "> - value: count",
      "",
      "> [!list] Wish list",
      "> - source: [[Home Library/Wishes.csv]]",
      "",
      "> [!note] Just a note",
      "> Nothing to see.",
    ].join("\n");
    expect(summarizeDashboard(note)).toEqual({
      tiles: 2,
      widgets: 2,
      sources: ["Books.csv", "Authors.csv", "Home Library/Wishes.csv"],
    });
  });

  test("an empty note has nothing", () => {
    expect(summarizeDashboard("---\ncsv-dashboard: true\n---\n")).toEqual({
      tiles: 0,
      widgets: 0,
      sources: [],
    });
  });
});

describe("Unit: pinned entries", () => {
  test("come first whatever the sort and direction", () => {
    const list = [
      { path: "a.csv", name: "Alpha", mtime: 1, size: 9, favorite: false },
      { path: "b.csv", name: "Beta", mtime: 2, size: 1, favorite: false, pinned: true },
      { path: "c.csv", name: "Gamma", mtime: 3, size: 5, favorite: false },
    ];
    expect(sortEntries(list, "name").map((e) => e.name)).toEqual(["Beta", "Alpha", "Gamma"]);
    expect(sortEntries(list, "name", "desc").map((e) => e.name)).toEqual([
      "Beta",
      "Gamma",
      "Alpha",
    ]);
    expect(sortEntries(list, "size").map((e) => e.name)).toEqual(["Beta", "Alpha", "Gamma"]);
  });
});
