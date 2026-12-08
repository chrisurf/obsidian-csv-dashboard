import { App, PluginSettingTab } from "obsidian";
import type WidgetBasePlugin from "../plugin";

export class WidgetBaseSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private plugin: WidgetBasePlugin,
  ) {
    super(app, plugin);
  }
  display(): void {
    this.containerEl.empty();
  }
}
