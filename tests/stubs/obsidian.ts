import { vi } from "vitest";

export const requestUrl = vi.fn();

export class App {}

export class TFile {
  path = "";
  basename = "";
}

export class Notice {
  constructor(_message?: string, _timeout?: number) {}
  hide(): void {}
}

export function normalizePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .replace(/\/+/g, "/")
    .replace(/^\/|\/$/g, "");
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
