// Minimal stand-in for the "obsidian" module. Unit tests cover pure helpers,
// which do not touch the Obsidian API; extend this when a test needs more.
export class Notice {
  constructor(public message: string) {}
}
export const moment = () => ({ locale: () => "en" });

// DOM-facing stand-ins for tests that run under jsdom (see tests/mocks/dom.ts).
export class TFile {
  path = "";
}
export function setIcon(_el: HTMLElement, _icon: string): void {}
export const MarkdownRenderer = { render: () => Promise.resolve() };
export const requireApiVersion = () => true;
export const Keymap = {
  isModEvent: (evt: MouseEvent) => evt.ctrlKey || evt.metaKey,
};
