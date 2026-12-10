/**
 * Links in rendered Markdown (text fields, long text) work like in a note:
 * a click opens an internal link (Ctrl/Cmd: in a new tab), hovering shows
 * the page preview. A click on any link never starts editing a cell.
 *
 * The handlers listen on the whole view in the capture phase, so they only
 * act on Obsidian's own internal links. Every other `<a>` — relation chips,
 * the "open" action of an input, external links — keeps its own click.
 */

/** The `<a>` an event happened in, when it lies inside `root`. */
export function linkOf(root: HTMLElement, evt: Event): HTMLAnchorElement | null {
  const target = evt.target as HTMLElement | null;
  const a = target?.closest?.("a") ?? null;
  return a && root.contains(a) ? a : null;
}

/** The link text of an internal link Obsidian rendered, else null. */
export function internalHref(a: HTMLAnchorElement): string | null {
  if (!a.classList.contains("internal-link")) return null;
  return a.getAttribute("data-href") ?? a.getAttribute("href");
}

export interface LinkHandlers {
  click: (evt: MouseEvent) => void;
  dblclick: (evt: MouseEvent) => void;
  mouseover: (evt: MouseEvent) => void;
}

export interface LinkActions {
  /** Opens an internal link; `newTab` for Ctrl/Cmd. */
  open(href: string, evt: MouseEvent): void;
  /** Shows the page preview of an internal link. */
  hover(href: string, a: HTMLAnchorElement, evt: MouseEvent): void;
}

/** The handlers for `root`; register click and dblclick with `{ capture: true }`. */
export function linkHandlers(root: HTMLElement, actions: LinkActions): LinkHandlers {
  return {
    click: (evt) => {
      const a = linkOf(root, evt);
      if (!a) return;
      const href = internalHref(a);
      // Not ours (relation chips, external links): leave the click alone.
      if (!href) return;
      evt.stopPropagation();
      evt.preventDefault();
      actions.open(href, evt);
    },
    dblclick: (evt) => {
      // A double click on a link or chip never starts editing a table cell.
      // Only the dblclick stops here — the clicks before it reach the link.
      if (linkOf(root, evt)) evt.stopPropagation();
    },
    mouseover: (evt) => {
      const a = linkOf(root, evt);
      const href = a ? internalHref(a) : null;
      if (a && href) actions.hover(href, a, evt);
    },
  };
}
