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
      "Cama",
      "Nuevo día",
      "Renombrar cama",
      "Procesar y exportar",
      "Procesar pendientes",
      "Ajustes",
      "Ajustes del plugin (modelo y plantilla)",
      "Modo avanzado",
    ]);
    expect(titles).not.toContain("Borrar cama");
    expect(titles).not.toContain("Configurar API key");
    (items[1].click as () => void)();
    expect(h.startNewDay).toHaveBeenCalledOnce();
    (items[4].click as () => void)();
    expect(h.processPending).toHaveBeenCalledOnce();
    (items[7].click as () => void)();
    expect(h.toggleAdvancedMode).toHaveBeenCalledOnce();
  });

  it("advanced mode adds bed template/move/process all/export/limits/clear/delete and disables move at edges", () => {
    const { menu, items, separators } = fakeMenu();
    const h = host({ advanced: true, bedIndex: 0, needsKey: true });
    fillMainMenu(menu as never, h);
    const titles = items.map((item) => item.title);
    expect(titles).toContain("Plantilla de esta cama…");
    expect(titles).toContain("Procesar todas de nuevo");
    expect(titles).not.toContain("Procesar pendientes");
    expect(titles).not.toContain("Exportar todo");
    expect(titles).not.toContain("Límites de texto");
    expect(titles).not.toContain("Mover a la izquierda");
    expect(titles).not.toContain("Mover a la derecha");
    expect(titles).toContain("Limpiar cama");
    expect(titles).toContain("Borrar cama");
    expect(titles).not.toContain("Configurar API key");
    expect(titles).toContain("Modo avanzado (activo)");
    (items.find((item) => item.title === "Procesar todas de nuevo")!.click as () => void)();
    expect(h.processAllAgain).toHaveBeenCalledOnce();
    (items.find((item) => item.title === "Borrar cama")!.click as () => void)();
    expect(h.requestDeleteBed).toHaveBeenCalledOnce();
    expect(separators.length).toBeGreaterThan(0);
  });
});

describe("viewMenus template picker", () => {
  it("lists global + vault templates, checks the active one and routes selection", async () => {
    const { fillTemplateMenu } = await import("../src/viewMenus");
    const { menu, items } = fakeMenu();
    const choose = vi.fn();
    const useGlobal = vi.fn();
    const openSettings = vi.fn();
    fillTemplateMenu(menu as never, {
      bedScoped: true,
      activeId: "clinica",
      bedHasTemplate: true,
      globalName: "Clínica Médica",
      templates: [
        { id: "clinica", name: "Clínica" },
        { id: "uti", name: "UTI", source: "vault" },
      ],
      useGlobal,
      choose,
      openSettings,
    });
    const titles = items.map((item) => item.title);
    expect(titles).toEqual([
      "Plantilla de esta cama",
      "Usar la global (Clínica Médica)",
      "Clínica",
      "UTI(vault)",
      "Administrar plantillas…",
    ]);
    expect(items[0].disabled).toBe(true);
    expect(items[1].checked).toBe(false);
    expect(items[2].checked).toBe(true);
    expect(items[3].checked).toBe(false);
    (items[1].click as () => void)();
    expect(useGlobal).toHaveBeenCalledOnce();
    (items[3].click as () => void)();
    expect(choose).toHaveBeenCalledWith({ id: "uti", name: "UTI", source: "vault" });
    (items[4].click as () => void)();
    expect(openSettings).toHaveBeenCalledOnce();
  });
});
