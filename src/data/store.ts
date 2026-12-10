/**
 * Obsidian glue around `Database`: reading CSV files (with a small cache),
 * writing them back, finding related files in the same folder and telling
 * listeners when a database changed.
 */

import { TAbstractFile, TFile, TFolder, debounce } from "obsidian";
import type CsvDashboardPlugin from "../plugin";
import { DetectOptions } from "../schema/detect";
import { readSchemaLine, replaceSchemaLine } from "../schema/header";
import {
  fileNameOf,
  folderOf,
  moveSchema,
  relationTargetPath,
  retargetSchema,
} from "../schema/relations";
import { DatabaseSchema } from "../schema/types";
import { Database } from "./database";
import { History } from "./history";

type Listener = (path: string) => void;

export class DatabaseStore {
  private cache = new Map<string, { mtime: number; db: Database }>();
  /** IDs of databases, read for relation detection only (no relations of their own). */
  private idCache = new Map<string, { mtime: number; ids: string[] | null }>();
  /** Relation targets stored in a file's schema line, for finding linking databases. */
  private targetCache = new Map<string, { mtime: number; targets: string[] }>();
  private listeners = new Set<Listener>();
  /** Undo histories by file path, for this session only. */
  private histories = new Map<string, History>();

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
    plugin.registerEvent(
      vault.on("delete", (f) => {
        this.histories.delete(f.path);
        changed(f);
      }),
    );
    plugin.registerEvent(
      vault.on("rename", (f, old) => {
        const history = this.histories.get(old);
        this.histories.delete(old);
        if (history) this.histories.set(f.path, history);
        this.cache.delete(old);
        this.targetCache.delete(old);
        changed(f);
        if (f instanceof TFile && isCsv(f)) void this.relinkAfterRename(f, old);
      }),
    );
  }

  /** The undo history of a database, kept while Obsidian runs (it follows renames). */
  history(path: string): History {
    let h = this.histories.get(path);
    if (!h) {
      h = new History();
      this.histories.set(path, h);
    }
    return h;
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
    if (linked) return linked;
    // A vault path that no longer exists: the file may have moved.
    if (name.includes("/"))
      return this.app.metadataCache.getFirstLinkpathDest(fileNameOf(name), sourcePath) ?? null;
    return null;
  }

  /**
   * The CSV a relation target points to, seen from the database at `from`:
   * a file name in its folder or a vault path (see `relations.ts`), with the
   * looser `resolve` as fallback for older or moved targets.
   */
  resolveRelation(from: TFile | string, target: string): TFile | null {
    const sourcePath = typeof from === "string" ? from : from.path;
    const path = relationTargetPath(sourcePath, target);
    if (!path) return null;
    const exact = this.app.vault.getAbstractFileByPath(path);
    if (exact instanceof TFile) return exact;
    const found = this.resolve(sourcePath, target);
    return found && isCsv(found) ? found : null;
  }

  /** CSV files the relation fields of `db` (stored at `file`) point to. */
  relationFiles(file: TFile, db: Database): TFile[] {
    const out = new Map<string, TFile>();
    for (const f of db.schema.fields) {
      if (f.type !== "relation" || !f.relation?.target) continue;
      const t = this.resolveRelation(file, f.relation.target);
      if (t && t.path !== file.path) out.set(t.path, t);
    }
    return [...out.values()];
  }

  /** Relation targets stored in the schema line of a CSV (cached by mtime). */
  private async storedTargets(file: TFile): Promise<string[]> {
    const hit = this.targetCache.get(file.path);
    if (hit?.mtime === file.stat.mtime) return hit.targets;
    let targets: string[] = [];
    try {
      const schema = readSchemaLine(await this.app.vault.cachedRead(file));
      targets = (schema?.fields ?? [])
        .filter((f) => f.type === "relation" && !!f.relation?.target)
        .map((f) => f.relation?.target ?? "");
    } catch {
      targets = [];
    }
    this.targetCache.set(file.path, { mtime: file.stat.mtime, targets });
    return targets;
  }

  /** Whether the CSV at `path` stores a relation to `target`. */
  async linksTo(path: string, target: TFile): Promise<boolean> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!isCsv(file) || file.path === target.path) return false;
    const targets = await this.storedTargets(file);
    return targets.some((t) => this.resolveRelation(file, t)?.path === target.path);
  }

  /**
   * Databases in other folders with a relation to `file`. Only stored schemas
   * count: automatic detection links within a folder.
   */
  async linkingFiles(file: TFile): Promise<TFile[]> {
    const folder = folderOf(file.path);
    const out: TFile[] = [];
    for (const f of this.allCsvFiles()) {
      if (folderOf(f.path) === folder) continue;
      if (await this.linksTo(f.path, file)) out.push(f);
    }
    return out;
  }

  /**
   * A CSV was renamed or moved. Relations pointing to it — and, when it moved
   * to another folder, its own relations — are updated so they keep working.
   * Only schema lines change: the records of no file are rewritten.
   */
  private async relinkAfterRename(file: TFile, oldPath: string): Promise<void> {
    const exists = (p: string) => this.app.vault.getAbstractFileByPath(p) instanceof TFile;
    for (const f of this.allCsvFiles()) {
      const self = f.path === file.path;
      if (!self && !(await this.storedTargets(f)).length) continue;
      const update = (schema: DatabaseSchema) =>
        self
          ? moveSchema(schema, oldPath, file.path, exists)
          : retargetSchema(schema, f.path, oldPath, file.path);
      const view = this.plugin.openDatabaseViews().find((v) => v.file?.path === f.path && v.db);
      try {
        if (view?.db) {
          if (view.db.schemaStored && update(view.db.schema)) view.replaceDatabase(view.db);
          continue;
        }
        // Look first, so files that don't change are not written at all.
        const stored = readSchemaLine(await this.app.vault.cachedRead(f));
        if (!stored || !update(stored)) continue;
        await this.app.vault.process(f, (text) => {
          const schema = readSchemaLine(text);
          if (!schema || !update(schema)) return text;
          return replaceSchemaLine(text, schema) ?? text;
        });
      } catch (e) {
        console.error("CSV Dashboard: could not update relations in", f.path, e);
      }
    }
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
