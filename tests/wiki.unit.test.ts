import * as path from "path";
import { loadGuide } from "../scripts/guide";
import { sidebar, toWiki, wikiFiles, wikiName, wikiNames } from "../scripts/wiki";

const guide = loadGuide(path.resolve(__dirname, ".."));
const names = wikiNames(guide);
const blob = "https://github.com/chrisurf/obsidian-csv-dashboard/blob/main";
const wiki = "https://github.com/chrisurf/obsidian-csv-dashboard/wiki";

describe("Unit: User Guide as GitHub wiki", () => {
  test("page names: Home, then titles as slugs", () => {
    const page = (title: string) => ({
      rel: "x.md",
      title,
      description: "",
      kind: "page" as const,
      section: null,
    });
    expect(wikiName({ ...page("User Guide"), kind: "home" })).toBe("Home");
    expect(wikiName(page("Card view"))).toBe("Card-view");
    expect(wikiName(page("The sample vault: Mia's Kitchen"))).toBe("The-sample-vault-Mias-Kitchen");
    expect(wikiName(page("On iPhone, iPad and Android"))).toBe("On-iPhone-iPad-and-Android");
  });

  test("every guide page gets a unique name", () => {
    expect(names.size).toBe(guide.pages.length);
    expect(names.get("README.md")).toBe("Home");
    expect(names.get("views/card.md")).toBe("Card-view");
  });

  test("links to guide pages point into the wiki, anchors kept", () => {
    const md = [
      "<!-- guide:header -->",
      "",
      `[Menu](${blob}/docs/README.md)`,
      "",
      "<!-- /guide:header -->",
      "",
      "# Page",
      "",
      `See [relations](${blob}/docs/fields/relations.md#databases-in-other-folders) and [the license](${blob}/LICENSE).`,
      `<a href="${blob}/docs/views/table.md"><b>Table view</b></a>`,
      "![Card](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card.png)",
    ].join("\n");
    const out = toWiki(guide, md, names);
    expect(out.startsWith("# Page")).toBe(true);
    expect(out).toContain(`(${wiki}/Relations#databases-in-other-folders)`);
    expect(out).toContain(`href="${wiki}/Table-view"`);
    expect(out).toContain(`(${blob}/LICENSE)`);
    expect(out).toContain("raw.githubusercontent.com");
    expect(out).not.toContain("guide:");
  });

  test("the whole guide converts without links back into docs/", () => {
    const files = wikiFiles(guide);
    expect(files.has("Home.md")).toBe(true);
    expect(files.has("_Sidebar.md")).toBe(true);
    for (const [name, content] of files)
      expect({ name, docs: content.includes(`${blob}/docs/`) }).toEqual({ name, docs: false });
  });

  test("the sidebar lists every section and page", () => {
    const side = sidebar(guide, names);
    for (const s of guide.config.sections) {
      expect(side).toContain(`[${s.title}](`);
      for (const p of s.pages) expect(side).toContain(`[${p.title}](`);
    }
  });
});
