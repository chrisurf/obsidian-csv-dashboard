/**
 * Images, audio and video from vault files or URLs, with a clear placeholder
 * when a file cannot be found and a neutral default when nothing is set.
 */

import { App, TFile, setIcon } from "obsidian";
import { isUrl, linkTarget, mediaKind } from "../schema/format";

export type MediaKind = "image" | "audio" | "video" | "file";

export interface ResolvedMedia {
  /** URL usable in src attributes; null when the file can't be found. */
  src: string | null;
  /** Vault file, when it is one. */
  file: TFile | null;
  /** What was written in the cell, without link syntax. */
  target: string;
  kind: MediaKind;
}

/** Finds a vault file for a cell value, seen from the CSV at `sourcePath`. */
export function resolveVaultFile(app: App, target: string, sourcePath: string): TFile | null {
  if (!target || isUrl(target)) return null;
  const folder = sourcePath.includes("/") ? sourcePath.slice(0, sourcePath.lastIndexOf("/")) : "";
  const clean = target.replace(/^\.\//, "");
  const candidates = [folder ? `${folder}/${clean}` : clean, clean];
  for (const c of candidates) {
    const f = app.vault.getAbstractFileByPath(c);
    if (f instanceof TFile) return f;
  }
  return app.metadataCache.getFirstLinkpathDest(clean, sourcePath);
}

export function resolveMedia(
  app: App,
  raw: string,
  sourcePath: string,
  kind?: MediaKind,
): ResolvedMedia {
  const target = linkTarget(raw);
  const detected = kind && kind !== "file" ? kind : (mediaKind(target) ?? "file");
  if (isUrl(target)) return { src: target, file: null, target, kind: detected };
  const file = resolveVaultFile(app, target, sourcePath);
  return {
    src: file ? app.vault.getResourcePath(file) : null,
    file,
    target,
    kind: file ? (mediaKind(file.path) ?? detected) : detected,
  };
}

/** Initials for a default avatar ("Amelia Hart" → "AH"). */
export function initials(text: string): string {
  const words = text
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** A stable color from the theme palette for a text (avatars, chips). */
export function paletteColor(text: string): string {
  const colors = ["blue", "green", "orange", "purple", "red", "cyan", "pink", "yellow"];
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return colors[h % colors.length];
}

/** The default image: initials on the theme's accent palette, or an icon. */
export function renderAvatar(parent: HTMLElement, name: string, cls = "csvd-avatar"): HTMLElement {
  const el = parent.createDiv({ cls: `${cls} csvd-avatar-default` });
  if (name.trim()) {
    el.dataset.color = paletteColor(name);
    el.createSpan({ cls: "csvd-avatar-initials", text: initials(name) });
  } else {
    setIcon(el, "image");
  }
  return el;
}

function renderMissing(parent: HTMLElement, target: string, cls: string): HTMLElement {
  const el = parent.createDiv({ cls: `${cls} csvd-media-missing` });
  setIcon(el.createDiv({ cls: "csvd-media-missing-icon" }), "image-off");
  el.createDiv({ cls: "csvd-media-missing-text", text: "File not found" });
  el.createDiv({ cls: "csvd-media-missing-path", text: target });
  el.setAttr("title", `Not found: ${target}`);
  return el;
}

export interface MediaOptions {
  /** CSS class of the outer element (sizing). */
  cls?: string;
  /** Name used for the default avatar when the value is empty. */
  fallbackName?: string;
  /** Show the default avatar for empty images (else nothing). */
  avatar?: boolean;
  /** Compact rendering for tables: images as thumbnails, other media as an icon. */
  compact?: boolean;
}

/** Renders one media value. Returns the created element (or null for nothing). */
export function renderMedia(
  app: App,
  parent: HTMLElement,
  raw: string,
  sourcePath: string,
  kind: MediaKind,
  opts: MediaOptions = {},
): HTMLElement | null {
  const cls = opts.cls ?? "csvd-media";
  if (!raw.trim()) {
    if (kind === "image" && opts.avatar) return renderAvatar(parent, opts.fallbackName ?? "", cls);
    return null;
  }
  const m = resolveMedia(app, raw, sourcePath, kind);
  if (!m.src) return renderMissing(parent, m.target, cls);

  if (m.kind === "image") {
    const img = parent.createEl("img", {
      cls: `${cls} csvd-media-image`,
      attr: { src: m.src, alt: m.target, loading: "lazy" },
    });
    img.addEventListener("error", () => {
      const missing = renderMissing(createDiv(), m.target, cls);
      img.replaceWith(missing);
    });
    return img;
  }
  if (opts.compact) {
    const el = parent.createDiv({ cls: "csvd-media-chip" });
    setIcon(
      el.createSpan(),
      m.kind === "audio" ? "music" : m.kind === "video" ? "video" : "paperclip",
    );
    el.createSpan({ text: m.target.split("/").pop() ?? m.target });
    return el;
  }
  if (m.kind === "audio") {
    const wrap = parent.createDiv({ cls: `${cls} csvd-media-audio` });
    wrap.createDiv({ cls: "csvd-media-caption", text: m.target.split("/").pop() ?? "" });
    const audio = wrap.createEl("audio", {
      attr: { src: m.src, controls: "", preload: "metadata" },
    });
    audio.addEventListener("error", () =>
      wrap.replaceWith(renderMissing(createDiv(), m.target, cls)),
    );
    return wrap;
  }
  if (m.kind === "video") {
    const video = parent.createEl("video", {
      cls: `${cls} csvd-media-video`,
      attr: { src: m.src, controls: "", preload: "metadata", playsinline: "" },
    });
    video.addEventListener("error", () =>
      video.replaceWith(renderMissing(createDiv(), m.target, cls)),
    );
    return video;
  }
  const link = parent.createEl("a", { cls: "csvd-media-file", href: m.src });
  setIcon(link.createSpan(), "paperclip");
  link.createSpan({ text: m.target.split("/").pop() ?? m.target });
  if (m.file) {
    const file = m.file;
    link.addEventListener("click", (e) => {
      e.preventDefault();
      void app.workspace.getLeaf("tab").openFile(file);
    });
  }
  return link;
}
