/**
 * Turns the User Guide in docs/ into GitHub wiki pages.
 *
 * The guide stays the single source: docs/ is what people edit and review,
 * the wiki is generated from it (see .github/workflows/wiki.yml). This script
 * writes one flat wiki page per guide page into a folder (a clone of the
 * wiki repository):
 *
 * - docs/README.md becomes `Home.md`, every other page is named after its
 *   title (`Card view` → `Card-view.md`);
 * - links between guide pages point to the wiki pages instead of the
 *   files in the repository, anchors kept; images stay on
 *   raw.githubusercontent.com;
 * - the header menu is dropped — `_Sidebar.md` holds the whole table of
 *   contents — and `_Footer.md` says where to edit.
 *
 * Markdown files in the folder that are no longer part of the guide are
 * removed, so renamed or deleted pages disappear from the wiki.
 *
 * Usage: npx tsx scripts/wiki.ts <folder>   (npm run docs:wiki -- <folder>)
 */

import * as fs from "fs";
import * as path from "path";
import { Guide, GuidePage, loadGuide } from "./guide";

/** The wiki page name of a guide page: "Home", or its title as a slug. */
export function wikiName(page: GuidePage): string {
  if (page.kind === "home") return "Home";
  return page.title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

/** Wiki page names by the page's path inside docs/ ("views/card.md"). */
export function wikiNames(guide: Guide): Map<string, string> {
  const names = new Map<string, string>();
  const taken = new Set<string>();
  for (const page of guide.pages) {
    const name = wikiName(page);
    if (!name || taken.has(name.toLowerCase()))
      throw new Error(`Two guide pages would share the wiki page "${name}" (${page.rel})`);
    taken.add(name.toLowerCase());
    names.set(page.rel, name);
  }
  return names;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The Markdown of a guide page as a wiki page. */
export function toWiki(guide: Guide, markdown: string, names: Map<string, string>): string {
  const { repo, branch } = guide.config;
  const wiki = `https://github.com/${repo}/wiki`;
  // The menu at the top: the wiki sidebar shows the same.
  let out = markdown.replace(/<!-- guide:header -->[\s\S]*?<!-- \/guide:header -->\s*/, "");
  // Links to guide pages (Markdown and HTML) → wiki pages, anchors kept.
  const docs = new RegExp(
    `https://github\\.com/${escape(repo)}/blob/${escape(branch)}/docs/([^\\s)"'#]+\\.md)(#[^\\s)"']*)?`,
    "g",
  );
  out = out.replace(docs, (whole: string, rel: string, anchor?: string) => {
    const name = names.get(rel);
    return name ? `${wiki}/${name}${anchor ?? ""}` : whole;
  });
  // The block markers only matter to scripts/guide.ts.
  out = out.replace(/^<!-- \/?guide:[a-z]+ -->\n\n?/gm, "");
  return `${out.trim()}\n`;
}

/** The sidebar: home, then every section with its pages. */
export function sidebar(guide: Guide, names: Map<string, string>): string {
  const lines = [`**[🏠 ${guide.config.title}](Home)**`, ""];
  for (const section of guide.config.sections) {
    lines.push(`**[${section.title}](${names.get(`${section.dir}/README.md`)})**`, "");
    for (const p of section.pages)
      lines.push(`- [${p.title}](${names.get(`${section.dir}/${p.file}`)})`);
    lines.push("");
  }
  return `${lines.join("\n").trim()}\n`;
}

export function footer(guide: Guide): string {
  const { repo, branch } = guide.config;
  return `This wiki is generated from the [User Guide in the repository](https://github.com/${repo}/tree/${branch}/docs). To change a page, edit it there — changes made here are overwritten.\n`;
}

/** All wiki files, by file name. */
export function wikiFiles(guide: Guide): Map<string, string> {
  const names = wikiNames(guide);
  const files = new Map<string, string>();
  for (const page of guide.pages) {
    const source = fs.readFileSync(path.join(guide.root, "docs", page.rel), "utf8");
    files.set(`${names.get(page.rel)}.md`, toWiki(guide, source, names));
  }
  files.set("_Sidebar.md", sidebar(guide, names));
  files.set("_Footer.md", footer(guide));
  return files;
}

/** Writes the wiki into `dir` and removes pages that are gone. */
export function writeWiki(guide: Guide, dir: string): { written: number; removed: string[] } {
  fs.mkdirSync(dir, { recursive: true });
  const files = wikiFiles(guide);
  const removed: string[] = [];
  for (const entry of fs.readdirSync(dir)) {
    if (entry.endsWith(".md") && !files.has(entry)) {
      fs.rmSync(path.join(dir, entry));
      removed.push(entry);
    }
  }
  for (const [name, content] of files) fs.writeFileSync(path.join(dir, name), content);
  return { written: files.size, removed };
}

if (process.argv[1]?.endsWith("wiki.ts")) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("Usage: npx tsx scripts/wiki.ts <folder>");
    process.exit(1);
  }
  const guide = loadGuide(path.resolve(__dirname, ".."));
  const { written, removed } = writeWiki(guide, path.resolve(dir));
  console.log(
    `✓ Wiki: ${written} files in ${dir}` +
      (removed.length ? `, removed ${removed.join(", ")}` : ""),
  );
}
