// Minimal stand-in for the "obsidian" module. Unit tests cover pure helpers,
// which do not touch the Obsidian API; extend this when a test needs more.
export class Notice {
  constructor(public message: string) {}
}
export const moment = () => ({ locale: () => "en" });
