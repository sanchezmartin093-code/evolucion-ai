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
