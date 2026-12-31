import { vi } from "vitest";

export const requestUrl = vi.fn();

export class App {}

export class TFile {
  path = "";
  basename = "";
  extension = "md";
}

export class Notice {
  static messages: string[] = [];
  constructor(message?: string, _timeout?: number) {
    if (typeof message === "string") Notice.messages.push(message);
  }
  hide(): void {}
}

export function normalizePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .replace(/\/+/g, "/")
    .replace(/^\/|\/$/g, "");
}

export function getLanguage(): string {
  return "es";
}

export function setIcon(_el: unknown, _icon: string): void {}

export class WorkspaceLeaf {
  app: unknown;
}

export class ItemView {
  app: unknown;
  leaf: WorkspaceLeaf;
  contentEl: unknown = { empty() {}, createDiv() { return this; }, addClass() {} };
  constructor(leaf: WorkspaceLeaf) {
    this.leaf = leaf;
    this.app = (leaf as unknown as { app?: unknown })?.app;
  }
}

export class Modal {
  app: unknown;
  contentEl: unknown = { empty() {}, createDiv() { return this; }, addClass() {} };
  constructor(app: unknown) {
    this.app = app;
  }
  open(): void {}
  close(): void {}
}

export class Menu {
  addItem(cb?: (item: unknown) => void): this {
    cb?.({ setTitle() { return this; }, setIcon() { return this; }, onClick() { return this; }, setDisabled() { return this; } });
    return this;
  }
  addSeparator(): this { return this; }
  showAtMouseEvent(): void {}
  showAtPosition(): void {}
}

export class PluginSettingTab {
  app: unknown;
  plugin: unknown;
  containerEl: unknown = { empty() {} };
  constructor(app: unknown, plugin: unknown) {
    this.app = app;
    this.plugin = plugin;
  }
  display(): void {}
  hide(): void {}
}

export class Setting {
  constructor(_container?: unknown) {}
  setName(_name: string): this { return this; }
  setDesc(_desc: string): this { return this; }
  setHeading(): this { return this; }
  addText(_cb?: unknown): this { return this; }
  addTextArea(_cb?: unknown): this { return this; }
  addDropdown(_cb?: unknown): this { return this; }
  addButton(_cb?: unknown): this { return this; }
  addToggle(_cb?: unknown): this { return this; }
  addSlider(_cb?: unknown): this { return this; }
}

/** Minimal Plugin base that records registrations and persists data in memory. */
export class Plugin {
  app: unknown;
  manifest: { id: string; name?: string; version?: string; dir?: string };
  private data: unknown = null;
  registeredViews: Array<{ type: string; factory: unknown }> = [];
  registeredCommands: Array<{ id: string; name?: string; callback?: unknown }> = [];
  ribbonIcons: Array<{ icon: string; title: string }> = [];
  settingTabs: unknown[] = [];

  constructor(app: unknown, manifest: { id: string; name?: string; version?: string; dir?: string }) {
    this.app = app;
    this.manifest = manifest;
  }
  async loadData(): Promise<unknown> {
    return this.data;
  }
  async saveData(data: unknown): Promise<void> {
    this.data = JSON.parse(JSON.stringify(data));
  }
  registerView(type: string, factory: unknown): void {
    this.registeredViews.push({ type, factory });
  }
  addRibbonIcon(icon: string, title: string, _cb?: unknown): void {
    this.ribbonIcons.push({ icon, title });
  }
  addCommand(command: { id: string; name?: string; callback?: unknown }): void {
    this.registeredCommands.push(command);
  }
  addSettingTab(tab: unknown): void {
    this.settingTabs.push(tab);
  }
  registerDomEvent(): void {}
  registerInterval(): number { return 0; }
  registerEvent(): void {}
  register(): void {}
}
