import { describe, expect, it, vi } from "vitest";
import { fillMainMenu, type MainMenuHost } from "../src/viewMenus";

function fakeMenu(): { menu: unknown; items: Array<Record<string, unknown>>; separators: number[] } {
  const items: Array<Record<string, unknown>> = [];
  const separators: number[] = [];
  const makeItem = () => {
    const item: Record<string, unknown> = {};
    item.setTitle = (title: string) => { item.title = title; return item; };
    item.setIcon = (icon: string) => { item.icon = icon; return item; };
    item.setDisabled = (disabled: boolean) => { item.disabled = disabled; return item; };
    item.setChecked = (checked: boolean) => { item.checked = checked; return item; };
    item.onClick = (cb: (evt?: unknown) => void) => { item.click = cb; return item; };
    return item;
  };
  return {
    menu: {
      addItem(cb: (item: unknown) => void) {
        const item = makeItem();
        cb(item);
        items.push(item);
        return this;
      },
      addSeparator() {
        separators.push(items.length);
        return this;
      },
    },
    items,
    separators,
  };
}

function host(overrides: Partial<MainMenuHost> = {}): MainMenuHost {
  return {
    busy: false,
    advanced: false,
    bedIndex: 0,
    bedCount: 2,
    needsKey: false,
    processPending: vi.fn(),
    startNewDay: vi.fn(),
    openRenameBed: vi.fn(),
    loadExample: vi.fn(),
    openTemplateMenu: vi.fn(),
    moveBed: vi.fn(),
    processAllAgain: vi.fn(),
    openExportAll: vi.fn(),
    openLimitsFromMenu: vi.fn(),
    requestClearBed: vi.fn(),
    requestDeleteBed: vi.fn(),
    openSettings: vi.fn(),
    toggleAdvancedMode: vi.fn(),
    ...overrides,
  };
}

describe("viewMenus consolidated menu", () => {
  it("focus mode: daily actions + settings, no advanced-only items", () => {
    const { menu, items } = fakeMenu();
    const h = host();
    fillMainMenu(menu as never, h);
    const titles = items.map((item) => item.title);
    expect(titles).toEqual([
      "Procesar pendientes",
      "Nuevo día",
      "Renombrar cama",
      "Cargar ejemplo (datos ficticios)",
      "Ajustes del plugin (modelo y plantilla)",
      "Modo avanzado",
    ]);
    expect(titles).not.toContain("Borrar cama");
    expect(titles).not.toContain("Configurar API key");
    (items[0].click as () => void)();
    expect(h.processPending).toHaveBeenCalledOnce();
    (items[5].click as () => void)();
    expect(h.toggleAdvancedMode).toHaveBeenCalledOnce();
  });

  it("advanced mode adds bed template/move/process all/export/limits/clear/delete and disables move at edges", () => {
    const { menu, items, separators } = fakeMenu();
    const h = host({ advanced: true, bedIndex: 0, needsKey: true });
    fillMainMenu(menu as never, h);
    const titles = items.map((item) => item.title);
    expect(titles).toContain("Plantilla de esta cama…");
    expect(titles).toContain("Procesar todas de nuevo");
    expect(titles).toContain("Exportar todo");
    expect(titles).toContain("Límites de texto");
    expect(titles).toContain("Limpiar cama");
    expect(titles).toContain("Borrar cama");
    expect(titles).toContain("Configurar API key");
    expect(titles).toContain("Modo avanzado (activo)");
    const left = items.find((item) => item.title === "Mover a la izquierda");
    const right = items.find((item) => item.title === "Mover a la derecha");
    expect(left?.disabled).toBe(true);
    expect(right?.disabled).toBe(false);
    (right!.click as () => void)();
    expect(h.moveBed).toHaveBeenCalledWith(1);
    (items.find((item) => item.title === "Borrar cama")!.click as () => void)();
    expect(h.requestDeleteBed).toHaveBeenCalledOnce();
    expect(separators.length).toBeGreaterThan(0);
  });
});
