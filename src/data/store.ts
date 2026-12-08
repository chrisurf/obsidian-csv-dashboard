/**
 * Obsidian glue around `Database`: reading CSV files (with a small cache),
 * writing them back, finding related files in the same folder and telling
 * listeners when a database changed.
 */

import { TAbstractFile, TFile, TFolder, debounce } from "obsidian";
import type CsvDashboardPlugin from "../plugin";
import { DetectOptions } from "../schema/detect";
import { Database } from "./database";

type Listener = (path: string) => void;

export class DatabaseStore {
  private cache = new Map<string, { mtime: number; db: Database }>();
  /** IDs of databases, read for relation detection only (no relations of their own). */
  private idCache = new Map<string, { mtime: number; ids: string[] | null }>();
  private listeners = new Set<Listener>();

  constructor(private plugin: CsvDashboardPlugin) {
    const { vault } = plugin.app;
    const changed = (f: TAbstractFile) => {
      if (f instanceof TFile && isCsv(f)) {
        this.cache.delete(f.path);
        this.emit(f.path);
      }
    };
    plugin.registerEvent(vault.on("modify", changed));
    plugin.registerEvent(vault.on("create", changed));
    plugin.registerEvent(vault.on("delete", changed));
    plugin.registerEvent(
      vault.on("rename", (f, old) => {
        this.cache.delete(old);
        changed(f);
      }),
    );
  }

  get app() {
    return this.plugin.app;
  }

  /** Calls `fn` (debounced) whenever any database changes. Returns an unsubscribe function. */
  onChange(fn: Listener): () => void {
    const d = debounce(fn, 150, true);
    this.listeners.add(d);
    return () => this.listeners.delete(d);
  }

  /** Tells listeners that a database changed (also used by open views). */
  emit(path: string): void {
    this.listeners.forEach((l) => l(path));
  }

  allCsvFiles(): TFile[] {
    return this.app.vault
      .getFiles()
      .filter(isCsv)
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  /** Other CSV files in the same folder. */
  siblingFiles(file: TFile): TFile[] {
    const parent = file.parent;
    if (!parent) return [];
    return parent.children
      .filter((c): c is TFile => c instanceof TFile && isCsv(c) && c.path !== file.path)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  csvInFolder(folder: TFolder): TFile[] {
    return folder.children
      .filter((c): c is TFile => c instanceof TFile && isCsv(c))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** A file name or link like "Customers.csv" / "[[Customers]]", seen from `from`. */
  resolve(from: TFile | string, target: string): TFile | null {
    const sourcePath = typeof from === "string" ? from : from.path;
    const name = target
      .trim()
      .replace(/^!?\[\[|]]$/g, "")
      .split("|")[0]
      .trim();
    if (!name) return null;
    const folder = sourcePath.includes("/") ? sourcePath.slice(0, sourcePath.lastIndexOf("/")) : "";
    const candidates = [name, name.endsWith(".csv") ? name : `${name}.csv`];
    for (const c of candidates) {
      const local = this.app.vault.getAbstractFileByPath(folder ? `${folder}/${c}` : c);
      if (local instanceof TFile) return local;
      const abs = this.app.vault.getAbstractFileByPath(c);
      if (abs instanceof TFile) return abs;
    }
    const linked = this.app.metadataCache.getFirstLinkpathDest(name, sourcePath);
    return linked ?? null;
  }

  /** Reads a database; an open view's in-memory state wins over the file. */
  async load(file: TFile): Promise<Database> {
    const open = this.plugin.openDatabaseViews().find((v) => v.file?.path === file.path && v.db);
    if (open?.db) return open.db;
    const hit = this.cache.get(file.path);
    if (hit && hit.mtime === file.stat.mtime) return hit.db;
    const text = await this.app.vault.cachedRead(file);
    const db = Database.parse(text, await this.detectOptions(file));
    this.cache.set(file.path, { mtime: file.stat.mtime, db });
    return db;
  }

  /** What detection needs to know about the other files in the folder. */
  async detectOptions(file: TFile): Promise<DetectOptions> {
    const siblings: DetectOptions["siblings"] = [];
    for (const s of this.siblingFiles(file)) {
      const full = this.cache.get(s.path);
      let ids: string[] | null = null;
      if (full?.mtime === s.stat.mtime) {
        const key = full.db.schema.idField;
        ids = key ? full.db.column(key) : null;
      } else {
        const hit = this.idCache.get(s.path);
        if (hit?.mtime === s.stat.mtime) ids = hit.ids;
        else {
          try {
            const db = Database.parse(await this.app.vault.cachedRead(s), {
              currency: this.plugin.settings.currency,
            });
            const key = db.schema.idField;
            ids = key ? db.column(key) : null;
            this.idCache.set(s.path, { mtime: s.stat.mtime, ids });
          } catch {
            continue;
          }
        }
      }
      if (ids) siblings.push({ file: s.name, ids });
    }
    return { currency: this.plugin.settings.currency, siblings };
  }

  /** Writes a database: through its open view if there is one, else to disk. */
  async save(file: TFile, db: Database): Promise<void> {
    const open = this.plugin.openDatabaseViews().find((v) => v.file?.path === file.path);
    if (open) {
      open.replaceDatabase(db);
      return;
    }
    const text = db.serialize(this.plugin.settings.storeSchemaOnSave || db.schemaStored);
    await this.app.vault.modify(file, text);
    db.schemaStored = db.schemaStored || this.plugin.settings.storeSchemaOnSave;
    this.cache.set(file.path, { mtime: file.stat.mtime, db });
  }
}

export function isCsv(file: TAbstractFile | null | undefined): file is TFile {
  return file instanceof TFile && file.extension.toLowerCase() === "csv";
}
