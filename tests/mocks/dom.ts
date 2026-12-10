// The DOM helpers Obsidian adds to HTMLElement (createEl, addClass …), for
// tests that run under jsdom (`@jest-environment jsdom`). Import it first.

interface ElOptions {
  cls?: string | string[];
  text?: string;
  href?: string;
  attr?: Record<string, string>;
}

type Proto = Record<string, unknown>;
const proto = HTMLElement.prototype as unknown as Proto;

function createEl(this: HTMLElement, tag: string, o: ElOptions = {}): HTMLElement {
  const el = document.createElement(tag);
  const cls = Array.isArray(o.cls) ? o.cls : (o.cls ?? "").split(" ");
  for (const c of cls) if (c) el.classList.add(c);
  if (o.text !== undefined) el.textContent = o.text;
  if (o.href !== undefined) el.setAttribute("href", o.href);
  for (const [k, v] of Object.entries(o.attr ?? {})) el.setAttribute(k, v);
  this.appendChild(el);
  return el;
}

proto.createEl = createEl;
proto.createSpan = function (this: HTMLElement, o?: ElOptions) {
  return createEl.call(this, "span", o);
};
proto.createDiv = function (this: HTMLElement, o?: ElOptions) {
  return createEl.call(this, "div", o);
};
proto.addClass = function (this: HTMLElement, ...c: string[]) {
  this.classList.add(...c);
};
proto.removeClass = function (this: HTMLElement, ...c: string[]) {
  this.classList.remove(...c);
};
proto.hasClass = function (this: HTMLElement, c: string) {
  return this.classList.contains(c);
};
proto.toggleClass = function (this: HTMLElement, c: string, on: boolean) {
  this.classList.toggle(c, on);
};

export {};
