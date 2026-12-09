import * as fs from "fs";
import * as path from "path";
import { shouldShowWhatsNew, WHATS_NEW } from "../src/whatsNew/whatsNew";

describe("Unit: what's new", () => {
  test("shows after an install and after an update, once per version", () => {
    expect(shouldShowWhatsNew("0.2.0", "")).toBe(true);
    expect(shouldShowWhatsNew("0.2.0", "0.1.1")).toBe(true);
    expect(shouldShowWhatsNew("0.2.0", "0.2.0")).toBe(false);
    expect(shouldShowWhatsNew("", "")).toBe(false);
  });

  test("links only to guide pages that exist", () => {
    const base = "https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/";
    const links = [...WHATS_NEW.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.startsWith(base)).toBe(true);
      const file = path.resolve(__dirname, "..", link.slice(base.length).split("#")[0]);
      expect({ link, exists: fs.existsSync(file) }).toEqual({ link, exists: true });
    }
  });
});
