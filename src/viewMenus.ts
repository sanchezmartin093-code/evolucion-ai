import type { Menu } from "obsidian";
import { tf, tr } from "./i18n";

export interface MainMenuHost {
  busy: boolean;
  advanced: boolean;
  bedIndex: number;
  bedCount: number;
  needsKey: boolean;
  processPending(): void;
  startNewDay(): void;
  openRenameBed(): void;
  loadExample(): void;
  openTemplateMenu(event: MouseEvent, bedScoped?: boolean): void;
  moveBed(delta: number): void;
  processAllAgain(): void;
  openExportAll(): void;
  openLimitsFromMenu(): void;
  requestClearBed(): void;
  requestDeleteBed(): void;
  openSettings(): void;
  toggleAdvancedMode(): void;
}

/** Builds the consolidated **Menú ▾** (focus mode + advanced mode). Extracted from EvolucionView. */
export function fillMainMenu(menu: Menu, host: MainMenuHost): void {
  const heading = (title: string): void => {
    menu.addItem((item) => item.setTitle(title).setDisabled(true));
  };
  heading(tr("Cama"));
  menu.addItem((item) =>
    item
      .setTitle(tr("Nuevo día"))
      .setIcon("sunrise")
      .setDisabled(host.busy)
      .onClick(() => host.startNewDay()),
  );
  menu.addItem((item) =>
    item
      .setTitle(tr("Renombrar cama"))
      .setIcon("pencil")
      .setDisabled(host.busy)
      .onClick(() => host.openRenameBed()),
  );
  menu.addItem((item) =>
    item
      .setTitle(tr("Cargar ejemplo (datos ficticios)"))
      .setIcon("flask-conical")
      .setDisabled(host.busy)
      .onClick(() => host.loadExample()),
  );
  if (host.advanced) {
    menu.addItem((item) =>
      item
        .setTitle(tr("Plantilla de esta cama…"))
        .setIcon("layout-template")
        .onClick((evt) => host.openTemplateMenu(evt as MouseEvent, true)),
    );
    menu.addItem((item) =>
      item
        .setTitle("Mover a la izquierda")
        .setIcon("arrow-left")
        .setDisabled(host.busy || host.bedIndex <= 0)
        .onClick(() => host.moveBed(-1)),
    );
    menu.addItem((item) =>
      item
        .setTitle("Mover a la derecha")
        .setIcon("arrow-right")
        .setDisabled(host.busy || host.bedIndex < 0 || host.bedIndex >= host.bedCount - 1)
        .onClick(() => host.moveBed(1)),
    );
    menu.addItem((item) =>
      item
        .setTitle(tr("Limpiar cama"))
        .setIcon("eraser")
        .setDisabled(host.busy)
        .onClick(() => host.requestClearBed()),
    );
    menu.addItem((item) =>
      item
        .setTitle(tr("Borrar cama"))
        .setIcon("trash")
        .setDisabled(host.busy)
        .onClick(() => host.requestDeleteBed()),
    );
  }
  menu.addSeparator();
  heading(tr("Procesar y exportar"));
  menu.addItem((item) =>
    item
      .setTitle(tr("Procesar pendientes"))
      .setIcon("play")
      .setDisabled(host.busy)
      .onClick(() => host.processPending()),
  );
  if (host.advanced) {
    menu.addItem((item) =>
      item
        .setTitle(tr("Procesar todas de nuevo"))
        .setIcon("refresh-cw")
        .setDisabled(host.busy)
        .onClick(() => host.processAllAgain()),
    );
    menu.addItem((item) =>
      item
        .setTitle(tr("Exportar todo"))
        .setIcon("file-output")
        .setDisabled(host.busy)
        .onClick(() => host.openExportAll()),
    );
    menu.addItem((item) =>
      item
        .setTitle(tr("Límites de texto"))
        .setIcon("sliders-horizontal")
        .onClick(() => host.openLimitsFromMenu()),
    );
  }
  menu.addSeparator();
  heading(tr("Ajustes"));
  if (host.needsKey) {
    menu.addItem((item) =>
      item
        .setTitle(tr("Configurar API key"))
        .setIcon("key")
        .onClick(() => host.openSettings()),
    );
  }
  menu.addItem((item) =>
    item
      .setTitle(tr("Ajustes del plugin (modelo y plantilla)"))
      .setIcon("settings")
      .onClick(() => host.openSettings()),
  );
  menu.addItem((item) =>
    item
      .setTitle(host.advanced ? tr("Modo avanzado (activo)") : tr("Modo avanzado"))
      .setChecked(host.advanced)
      .onClick(() => host.toggleAdvancedMode()),
  );
}

export interface TemplateChoice {
  id: string;
  name: string;
  source?: string;
}

export interface TemplateMenuHost {
  bedScoped: boolean;
  activeId: string;
  bedHasTemplate: boolean;
  globalName: string;
  templates: TemplateChoice[];
  useGlobal(): void | Promise<void>;
  choose(template: TemplateChoice): void | Promise<void>;
  openSettings(): void;
}

/** Template picker menu (global or bed-scoped). Extracted from EvolucionView. */
export function fillTemplateMenu(menu: Menu, host: TemplateMenuHost): void {
  menu.addItem((item) =>
    item
      .setTitle(host.bedScoped ? tr("Plantilla de esta cama") : tr("Plantilla clínica global"))
      .setDisabled(true),
  );
  menu.addSeparator();
  if (host.bedScoped) {
    menu.addItem((item) =>
      item
        .setTitle(tf("Usar la global ({name})", { name: host.globalName }))
        .setChecked(!host.bedHasTemplate)
        .onClick(() => host.useGlobal()),
    );
  }
  for (const template of host.templates) {
    menu.addItem((item) =>
      item
        .setTitle(`${template.name}${template.source === "vault" ? tr("(vault)") : ""}`)
        .setChecked(template.id === host.activeId)
        .onClick(() => host.choose(template)),
    );
  }
  menu.addSeparator();
  menu.addItem((item) =>
    item
      .setTitle(tr("Administrar plantillas…"))
      .setIcon("settings")
      .onClick(() => host.openSettings()),
  );
}
