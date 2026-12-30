import { ItemView, Notice, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type EvolucionPlugin from "./main";
import type { BedRecord } from "./draft";
import { listBeds, saveBed } from "./draft";
import {
  buildDonePendingHandoffBlock,
  buildHandoffMarkdown,
  buildHandoffPlainText,
  buildHandoffDocx,
  fallbackHandoff,
  handoffSignature,
  joinHandoffPlanes,
  syncHandoffPendingBlock,
  type HandoffData,
  type HandoffRowText,
} from "./handoff";
import { formatDayLabel, stripAccents, whatsAppDashes } from "./core";
import { saveHandoffNote, saveHandoffWord } from "./notes";
import { ScrollCollapseController, isEditableElement } from "./interaction";
import {
  WHATSAPP_TEXT_LIMIT,
  copyText,
  longTextNotice,
  shareTextNative,
  whatsappIconSvg,
} from "./uiUtils";
import { tr, tf } from "./i18n";

export const VIEW_TYPE_ENTREGA = "evolucion-ai-entrega";

type HandoffCellKey = "afiliacion" | "diagnosticos" | "tratamiento" | "planes";

const FONT_SIZES = [7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 22, 24];
const FONT_SIZE_DEFAULT = 12;

const COLUMNS: Array<{ key: HandoffCellKey; label: string; title: string }> = [
  { key: "afiliacion", label: "Datos de afiliación", title: "Datos de afiliación" },
  { key: "diagnosticos", label: "Diagnósticos", title: "Diagnósticos" },
  { key: "tratamiento", label: "Tratamiento", title: "Tratamiento" },
  { key: "planes", label: "Planes", title: "Planes" },
];

interface RowRefs {
  rowEl: HTMLElement;
  cells: Record<HandoffCellKey, HTMLTextAreaElement>;
}

function hasContent(bed: BedRecord): boolean {
  return Boolean(
    bed.input.trim() ||
      bed.columns.diagnostico.trim() ||
      bed.columns.evolucion.trim() ||
      bed.columns.plan.trim(),
  );
}

function isOutdated(bed: BedRecord): boolean {
  return Boolean(
    bed.handoff?.sourceSig && bed.handoff.sourceSig !== handoffSignature(bed),
  );
}

function rowData(bed: BedRecord): Omit<HandoffData, "updatedAt" | "sourceSig"> {
  if (bed.handoff) return bed.handoff;
  const base = fallbackHandoff({
    box: bed.name,
    patient: bed.patient,
    columns: bed.columns,
  });
  const block =
    bed.includePendientes === false ? "" : buildDonePendingHandoffBlock(bed.pendientes);
  return { ...base, planes: joinHandoffPlanes(base.planes, block) };
}

function resizeArea(area: HTMLTextAreaElement): void {
  area.style.height = "auto";
  const next = area.scrollHeight;
  if (next > 0) area.style.height = `${next + 2}px`;
}

function setButtonContent(button: HTMLButtonElement, icon: string, text: string): void {
  button.empty();
  if (icon === "whatsapp") button.appendChild(whatsappIconSvg());
  else if (icon) setIcon(button, icon);
  button.createSpan({ text });
}

function makeButton(
  parent: HTMLElement,
  opts: { text: string; icon?: string; cls?: string; title?: string },
): HTMLButtonElement {
  const button = parent.createEl("button", {
    cls: opts.cls ?? "evolucion-handoff-btn",
    attr: { type: "button", title: opts.title ?? opts.text, "aria-label": opts.title ?? opts.text },
  });
  setButtonContent(button, opts.icon ?? "", opts.text);
  return button;
}

type OrientationWithLock = {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
};

export class HandoffView extends ItemView {
  private plugin: EvolucionPlugin;
  private shellEl!: HTMLElement;
  private dateEl!: HTMLElement;
  private summaryEl!: HTMLElement;
  private statusEl!: HTMLElement;
  private listEl!: HTMLElement;
  private scrollEl!: HTMLElement;
  private tbodyEl!: HTMLElement;
  private colEls: HTMLTableColElement[] = [];
  private backBtn!: HTMLButtonElement;
  private moreBtn!: HTMLButtonElement;
  private moreMenu!: HTMLElement;
  private collapseRestoreBtn!: HTMLButtonElement;
  private filterEl!: HTMLInputElement;
  private generateBtn!: HTMLButtonElement;
  private refreshBtn!: HTMLButtonElement;
  private copyBtn!: HTMLButtonElement;
  private regenBtn!: HTMLButtonElement;
  private waBtn!: HTMLButtonElement;
  private noteBtn!: HTMLButtonElement;
  private wordBtn!: HTMLButtonElement;
  private fontSelect!: HTMLSelectElement;
  private fullscreenBtn!: HTMLButtonElement;
  private rotateBtn!: HTMLButtonElement;
  private customCols = false;
  private colWidths: number[] | null = null;
  private beds: BedRecord[] = [];
  private rows = new Map<string, RowRefs>();
  private saveTimer: number | null = null;
  private pendingBed: BedRecord | null = null;
  private busy = false;
  private fullscreen = false;
  private rotated = false;
  private ready: Promise<void> = Promise.resolve();
  private collapseController = new ScrollCollapseController({
    collapseAfter: 24,
    expandAt: 16,
    hysteresis: 6,
    cooldownMs: 150,
    minScrollable: 40,
  });

  constructor(leaf: WorkspaceLeaf, plugin: EvolucionPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_ENTREGA;
  }

  getDisplayText(): string {
    return tr("Entrega de guardia");
  }

  getIcon(): string {
    return "clipboard-list";
  }

  async onOpen(): Promise<void> {
    this.plugin.addHandoffView(this);
    this.build();
    this.ready = this.reload();
    await this.ready;
  }

  async onClose(): Promise<void> {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.pendingBed) {
      const bed = this.pendingBed;
      this.pendingBed = null;
      await saveBed(bed);
    }
    this.leaveFullscreenQuietly();
    this.contentEl.removeClass("is-handoff-expanded");
    this.plugin.removeHandoffView(this);
  }

  private orientationApi(): OrientationWithLock | undefined {
    if (typeof screen === "undefined") return undefined;
    return screen.orientation as unknown as OrientationWithLock | undefined;
  }

  private leaveFullscreenQuietly(): void {
    try {
      if (document.fullscreenElement) void document.exitFullscreen?.();
    } catch {
      // ignore
    }
    try {
      this.orientationApi()?.unlock?.();
    } catch {
      // ignore
    }
  }

  private build(): void {
    const root = this.contentEl;
    root.empty();
    root.addClass("evolucion-root", "evolucion-handoff-root");
    const shell = root.createDiv({ cls: "evolucion-handoff-shell" });
    this.shellEl = shell;

    const bar = shell.createDiv({ cls: "evolucion-handoff-bar" });
    const head = bar.createDiv({ cls: "evolucion-handoff-head" });
    const titles = head.createDiv({ cls: "evolucion-handoff-titles" });
    const title = titles.createDiv({ cls: "evolucion-handoff-title" });
    setIcon(title.createSpan({ cls: "evolucion-handoff-title-icon" }), "clipboard-list");
    title.createSpan({ text: tr("ENTREGA DE GUARDIA") });
    const subrow = titles.createDiv({ cls: "evolucion-handoff-subrow" });
    this.dateEl = subrow.createDiv({ cls: "evolucion-handoff-date" });
    this.summaryEl = subrow.createDiv({ cls: "evolucion-handoff-summary" });
    const headActions = head.createDiv({ cls: "evolucion-handoff-headactions" });
    this.backBtn = makeButton(headActions, {
      text: tr("Volver"),
      icon: "arrow-left",
      title: tr("Volver a Evolución AI para seguir editando"),
    });
    this.backBtn.addClass("evolucion-handoff-back");
    this.rotateBtn = makeButton(headActions, {
      text: tr("Girar"),
      icon: "rotate-cw",
      title: tr("Girar la hoja para verla horizontal"),
    });
    this.rotateBtn.addClass("evolucion-handoff-rotate-btn", "evolucion-hidden");
    this.fullscreenBtn = makeButton(headActions, {
      text: tr("Ampliar"),
      icon: "maximize-2",
      title: tr("Ver la hoja a pantalla completa (en horizontal)"),
    });
    this.fullscreenBtn.addClass("evolucion-handoff-fullscreen-btn");
    this.refreshBtn = headActions.createEl("button", {
      cls: "evolucion-handoff-btn evolucion-handoff-iconbtn evolucion-handoff-refresh",
      text: "↻",
      attr: {
        type: "button",
        title: tr("Actualizar: volver a leer las camas"),
        "aria-label": tr("Actualizar camas"),
      },
    });

    const actions = bar.createDiv({ cls: "evolucion-handoff-actions" });
    this.filterEl = actions.createEl("input", {
      cls: "evolucion-handoff-filter",
      attr: {
        type: "search",
        placeholder: tr("Buscar…"),
        "aria-label": tr("Buscar cama, paciente o texto editado"),
        spellcheck: "false",
      },
    });
    this.generateBtn = makeButton(actions, {
      text: tr("Generar"),
      icon: "sparkles",
      cls: "mod-cta evolucion-handoff-btn",
      title: tr("Generar con IA las filas faltantes o desactualizadas"),
    });
    this.wordBtn = makeButton(actions, {
      text: tr("Word"),
      icon: "download",
      title: tr("Exportar a Word (.docx estándar): A4 horizontal, márgenes estrechos, una hoja"),
    });
    this.wordBtn.addClass("evolucion-handoff-word");
    this.moreBtn = actions.createEl("button", {
      cls: "evolucion-handoff-btn evolucion-handoff-morebtn",
      text: "⋯",
      attr: {
        type: "button",
        title: tr("Más acciones"),
        "aria-label": tr("Más acciones"),
        "aria-haspopup": "true",
        "aria-expanded": "false",
      },
    });
    this.moreMenu = actions.createDiv({ cls: "evolucion-handoff-more" });
    this.regenBtn = makeButton(this.moreMenu, {
      text: tr("Regenerar todas"),
      icon: "refresh-cw",
      title: tr("Volver a generar con IA todas las camas, incluso las que ya están al día"),
    });
    this.regenBtn.addClass("evolucion-handoff-regen");
    this.copyBtn = makeButton(this.moreMenu, {
      text: tr("Copiar"),
      icon: "copy",
      title: tr("Copiar la entrega como texto"),
    });
    this.copyBtn.addClass("evolucion-handoff-copy");
    this.waBtn = makeButton(this.moreMenu, {
      text: "WhatsApp",
      icon: "whatsapp",
      title: tr("Compartir la entrega por WhatsApp (con guiones)"),
    });
    this.waBtn.addClass("evolucion-handoff-wa");
    this.noteBtn = makeButton(this.moreMenu, {
      text: tr("Nota"),
      icon: "file-text",
      title: tr("Guardar la entrega como nota en la carpeta de evoluciones"),
    });
    this.noteBtn.addClass("evolucion-handoff-note");
    this.fontSelect = this.moreMenu.createEl("select", {
      cls: "evolucion-handoff-fontselect evolucion-handoff-fontsel",
      attr: {
        "aria-label": tr("Tamaño de letra (px)"),
        title: tr("Tamaño de letra en píxeles"),
      },
    });
    for (const size of FONT_SIZES) {
      this.fontSelect.createEl("option", { text: String(size), attr: { value: String(size) } });
    }
    const storedFont = Number(this.plugin.settings.handoffFontSize);
    const initialSize =
      Number.isFinite(storedFont) &&
      storedFont >= FONT_SIZES[0] &&
      storedFont <= FONT_SIZES[FONT_SIZES.length - 1]
        ? storedFont
        : FONT_SIZE_DEFAULT;
    this.fontSelect.value = String(initialSize);
    this.applyFontSize(initialSize);
    const storedCols = this.plugin.settings.handoffColWidths;
    if (
      Array.isArray(storedCols) &&
      storedCols.length === 4 &&
      storedCols.every((value) => typeof value === "number" && Number.isFinite(value) && value >= 30)
    ) {
      this.colWidths = storedCols.slice();
      this.customCols = true;
    } else {
      this.colWidths = null;
      this.customCols = false;
    }

    this.statusEl = shell.createDiv({
      cls: "evolucion-handoff-status",
      attr: { role: "status", "aria-live": "polite", "aria-atomic": "true" },
    });
    this.collapseRestoreBtn = shell.createEl("button", {
      cls: "evolucion-handoff-restore",
      text: "▾",
      attr: {
        type: "button",
        title: tr("Mostrar controles"),
        "aria-label": tr("Mostrar controles"),
      },
    });
    this.registerDomEvent(this.collapseRestoreBtn, "click", () => {
      this.setCollapsed(false);
      if (this.scrollEl) this.scrollEl.scrollTop = 0;
    });

    const scroll = shell.createDiv({ cls: "evolucion-handoff-scroll" });
    this.scrollEl = scroll;
    const wrap = scroll.createDiv({ cls: "evolucion-handoff-tablewrap" });
    const table = wrap.createEl("table", { cls: "evolucion-handoff-table" });
    this.listEl = table;
    const colgroup = table.createEl("colgroup");
    this.colEls = [];
    for (let index = 0; index < 5; index++) {
      this.colEls.push(colgroup.createEl("col"));
    }
    const thead = table.createEl("thead");
    const headRow = thead.createEl("tr", {
      cls: "evolucion-handoff-row evolucion-handoff-headrow",
    });
    const headCells: HTMLElement[] = [];
    headCells.push(
      headRow.createEl("th", { cls: "evolucion-handoff-th evolucion-handoff-th-bed", text: tr("Cama") }),
    );
    for (const column of COLUMNS) {
      headCells.push(headRow.createEl("th", { cls: "evolucion-handoff-th", text: tr(column.label) }));
    }
    for (let index = 0; index < 4; index++) {
      const handle = headCells[index].createDiv({
        cls: "evolucion-handoff-resizer",
        attr: {
          title: tr("Arrastrá para cambiar el ancho de la columna (doble toque: restablecer)"),
          "aria-label": tr("Cambiar ancho de columna"),
          "data-col": String(index),
        },
      });
      this.setupResizer(handle, index);
    }
    this.tbodyEl = table.createEl("tbody");

    this.registerDomEvent(this.backBtn, "click", () => {
      void this.goBack();
    });
    this.registerDomEvent(this.moreBtn, "click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.toggleMoreMenu();
    });
    this.registerDomEvent(document, "click", (event) => {
      if (!this.moreMenu?.classList.contains("is-open")) return;
      const target = event.target as Node | null;
      if (target && (this.moreMenu.contains(target) || this.moreBtn.contains(target))) return;
      this.closeMoreMenu();
    });
    this.registerDomEvent(this.filterEl, "input", () => this.applyFilter());
    this.registerDomEvent(this.generateBtn, "click", () => {
      void this.generate();
    });
    this.registerDomEvent(this.refreshBtn, "click", () => {
      void this.reload();
    });
    this.registerDomEvent(scroll, "scroll", () => {
      const active = document.activeElement;
      const blocked = isEditableElement(active) && scroll.contains(active as Node);
      const collapsed = this.collapseController.handle(
        scroll.scrollTop,
        scroll.scrollHeight,
        scroll.clientHeight,
        Date.now(),
        blocked,
      );
      this.applyCollapsed(collapsed);
    });
    this.registerDomEvent(scroll, "focusin", (event) => {
      if (isEditableElement(event.target)) this.setCollapsed(false);
    });
    const viewport = window.visualViewport;
    if (viewport) {
      const onViewportResize = (): void => this.setCollapsed(false);
      viewport.addEventListener("resize", onViewportResize);
      this.register(() => viewport.removeEventListener("resize", onViewportResize));
    }
    this.registerDomEvent(this.fontSelect, "change", () => {
      const size = Number(this.fontSelect.value);
      const next = Number.isFinite(size) ? size : FONT_SIZE_DEFAULT;
      this.applyFontSize(next);
      this.plugin.settings.handoffFontSize = next;
      void this.plugin.saveSettings();
      this.resizeAllCells();
    });
    this.registerDomEvent(this.regenBtn, "click", () => {
      this.closeMoreMenu();
      void this.generate(true);
    });
    this.registerDomEvent(this.copyBtn, "click", () => {
      this.closeMoreMenu();
      void this.copy();
    });
    this.registerDomEvent(this.waBtn, "click", () => {
      this.closeMoreMenu();
      void this.openWhatsApp();
    });
    this.registerDomEvent(this.noteBtn, "click", () => {
      this.closeMoreMenu();
      void this.saveNote();
    });
    this.registerDomEvent(this.wordBtn, "click", () => {
      this.closeMoreMenu();
      void this.exportWord();
    });
    this.registerDomEvent(this.fullscreenBtn, "click", () => {
      if (this.fullscreen) this.exitFullscreen();
      else void this.enterFullscreen();
    });
    this.registerDomEvent(this.rotateBtn, "click", () => this.toggleRotate());
    this.registerDomEvent(window, "resize", () => this.handleResize());
    this.registerDomEvent(document, "fullscreenchange", () => {
      // If the user leaves browser fullscreen with Back/Esc, restore the normal view.
      if (this.fullscreen && !document.fullscreenElement && !this.rotated) {
        this.fullscreen = false;
        this.shellEl.classList.remove("is-fullscreen");
        this.contentEl.removeClass("is-handoff-expanded");
        setButtonContent(this.fullscreenBtn, "maximize-2", tr("Ampliar"));
        this.updateRotateVisibility();
        this.resizeAllCells();
      }
    });
  }

  private applyFontSize(size: number): void {
    this.shellEl?.style.setProperty("--evolucion-handoff-fs", `${size}px`);
  }

  /** Auto column widths for Cama + first 3 variable columns (the 4th fills the rest). */
  private autoColumns(): number[] {
    const scroll = this.scrollEl;
    const avail = scroll && scroll.clientWidth > 0 ? scroll.clientWidth - 2 : 396;
    const compact = avail <= 640;
    const cama = compact ? 76 : 100;
    const minOther = compact ? 116 : 90;
    const each = Math.max(minOther, Math.floor((avail - cama) / 4));
    return [cama, each, each, each];
  }

  private applyColumns(widths: number[] | null): void {
    if (!this.shellEl || !this.listEl) return;
    const w = (widths ?? this.autoColumns()).map((value) => Math.round(value));
    this.colWidths = widths ? w : null;
    for (let index = 0; index < this.colEls.length; index++) {
      const col = this.colEls[index];
      if (!col) continue;
      col.style.width = index < 4 ? `${w[index]}px` : "";
    }
    const compact = (this.scrollEl?.clientWidth ?? 0) <= 640;
    const minLast = widths ? (compact ? 116 : 70) : Math.max(70, w[3]);
    this.listEl.style.minWidth = `${w[0] + w[1] + w[2] + w[3] + minLast}px`;
  }

  private saveColumns(): void {
    this.plugin.settings.handoffColWidths =
      this.customCols && this.colWidths ? this.colWidths.slice() : null;
    void this.plugin.saveSettings();
  }

  private resetColumns(): void {
    this.customCols = false;
    this.colWidths = null;
    this.saveColumns();
    this.applyColumns(null);
    this.resizeAllCells();
  }

  private setupResizer(handle: HTMLElement, index: number): void {
    handle.addEventListener("pointerdown", (event: PointerEvent) => {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      try {
        handle.setPointerCapture(event.pointerId);
      } catch {
        // ignore
      }
      const base = (this.colWidths ?? this.autoColumns()).slice();
      const startX = event.clientX;
      const startY = event.clientY;
      const startWidth = base[index];
      const min = index === 0 ? 34 : 58;
      const move = (ev: PointerEvent): void => {
        const next = base.slice();
        const delta = this.rotated ? ev.clientY - startY : ev.clientX - startX;
        next[index] = Math.max(min, Math.round(startWidth + delta));
        this.customCols = true;
        this.applyColumns(next);
        this.resizeAllCells();
      };
      const end = (): void => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
        this.saveColumns();
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
    });
    handle.addEventListener("dblclick", (event) => {
      event.preventDefault();
      this.resetColumns();
    });
  }

  private applyCollapsed(collapsed: boolean): void {
    if (!this.shellEl) return;
    this.shellEl.classList.toggle("is-collapsed", collapsed);
    if (collapsed) this.closeMoreMenu();
  }

  private setCollapsed(collapsed: boolean): void {
    this.collapseController.reset();
    this.applyCollapsed(collapsed);
  }

  private setStatus(message: string, isError = false): void {
    if (!this.statusEl) return;
    this.statusEl.setText(message);
    this.statusEl.classList.toggle("is-error", Boolean(message) && isError);
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    for (const btn of [
      this.generateBtn,
      this.regenBtn,
      this.refreshBtn,
      this.copyBtn,
      this.waBtn,
      this.noteBtn,
      this.wordBtn,
    ]) {
      if (btn) btn.disabled = busy;
    }
    for (const btn of Array.from(this.tbodyEl?.querySelectorAll<HTMLButtonElement>(".evolucion-handoff-open-row") ?? [])) {
      btn.disabled = busy;
    }
  }

  private async enterFullscreen(): Promise<void> {
    this.setCollapsed(false);
    this.fullscreen = true;
    this.shellEl.classList.add("is-fullscreen");
    this.contentEl.addClass("is-handoff-expanded");
    setButtonContent(this.fullscreenBtn, "minimize-2", "Salir");
    this.updateRotateVisibility();
    try {
      const el = this.shellEl as HTMLElement & { requestFullscreen?: () => Promise<void> };
      if (el.requestFullscreen) await el.requestFullscreen();
    } catch {
      // El overlay fixed ya ocupa toda la pantalla aunque el navegador no permita fullscreen.
    }
    try {
      void this.orientationApi()?.lock?.("landscape")?.catch(() => undefined);
    } catch {
      // ignore
    }
    this.statusEl.empty();
    this.resizeAllCells();
  }

  private exitFullscreen(): void {
    this.setCollapsed(false);
    this.fullscreen = false;
    this.rotated = false;
    this.shellEl.classList.remove("is-fullscreen", "is-rotated");
    this.contentEl.removeClass("is-handoff-expanded");
    setButtonContent(this.fullscreenBtn, "maximize-2", tr("Ampliar"));
    this.updateRotateVisibility();
    this.leaveFullscreenQuietly();
    this.resizeAllCells();
  }

  private toggleRotate(): void {
    if (!this.fullscreen) return;
    this.rotated = !this.rotated;
    this.shellEl.classList.toggle("is-rotated", this.rotated);
    setButtonContent(this.rotateBtn, "rotate-cw", this.rotated ? tr("Normal") : tr("Girar"));
    if (this.rotated) {
      try {
        this.orientationApi()?.unlock?.();
      } catch {
        // ignore
      }
    } else {
      try {
        void this.orientationApi()?.lock?.("landscape")?.catch(() => undefined);
      } catch {
        // ignore
      }
    }
    this.resizeAllCells();
  }

  private updateRotateVisibility(): void {
    const portrait = window.innerHeight > window.innerWidth;
    this.rotateBtn?.classList.toggle("evolucion-hidden", !(this.fullscreen && portrait));
  }

  private handleResize(): void {
    if (!this.fullscreen) return;
    if (this.rotated && window.innerWidth > window.innerHeight) {
      this.rotated = false;
      this.shellEl.classList.remove("is-rotated");
      setButtonContent(this.rotateBtn, "rotate-cw", tr("Girar"));
    }
    this.updateRotateVisibility();
    this.resizeAllCells();
  }

  private resizeAllCells(): void {
    this.applyColumns(this.customCols && this.colWidths ? this.colWidths : null);
    for (const refs of this.rows.values()) {
      for (const key of Object.keys(refs.cells) as HandoffCellKey[]) {
        resizeArea(refs.cells[key]);
      }
    }
  }

  async reload(): Promise<void> {
    if (this.busy) return;
    try {
      await this.plugin.flushAllViews();
    } catch {
      // best effort
    }
    this.beds = await listBeds();
    // Mantiene los pendientes hechos sincronizados en la columna Planes de la entrega.
    for (const bed of this.beds) {
      if (!bed.handoff) continue;
      const block =
        bed.includePendientes === false ? "" : buildDonePendingHandoffBlock(bed.pendientes);
      const synced = syncHandoffPendingBlock(
        bed.handoff.planes,
        bed.handoff.pendingBlock ?? "",
        block,
      );
      if (!synced.changed) continue;
      bed.handoff = { ...bed.handoff, planes: synced.planes, pendingBlock: synced.block };
      await saveBed(bed);
    }
    this.setCollapsed(false);
    this.renderRows();
    if (this.dateEl) this.dateEl.setText(tf("HOY {date}", { date: formatDayLabel(new Date()) }));
    this.applyFilter();
    this.updateRotateVisibility();
  }

  private updateSummary(): void {
    if (!this.summaryEl) return;
    const beds = this.beds;
    const withContent = beds.filter(hasContent);
    const pending = withContent.filter((bed) => !bed.handoff).length;
    const outdated = withContent.filter((bed) => bed.handoff && isOutdated(bed)).length;
    this.summaryEl.empty();
    const chip = (text: string, cls?: string): void => {
      this.summaryEl.createSpan({
        cls: `evolucion-handoff-chip${cls ? ` ${cls}` : ""}`,
        text,
      });
    };
    chip(beds.length === 1 ? tf("{n} CAMA", { n: beds.length }) : tf("{n} CAMAS", { n: beds.length }));
    if (pending) chip(tf("{n} A GENERAR", { n: pending }), "is-pending");
    if (outdated) {
      chip(
        outdated === 1
          ? tf("{n} DESACTUALIZADA", { n: outdated })
          : tf("{n} DESACTUALIZADAS", { n: outdated }),
        "is-outdated",
      );
    }
    if (withContent.length && !pending && !outdated) chip(tr("AL DÍA"), "is-ok");
  }

  private renderRows(): void {
    if (!this.tbodyEl) return;
    this.tbodyEl.empty();
    this.rows.clear();
    for (const bed of this.beds) {
      const data = rowData(bed);
      const row = this.tbodyEl.createEl("tr", {
        cls: hasContent(bed)
          ? "evolucion-handoff-row"
          : "evolucion-handoff-row is-empty",
        attr: { "data-bed-id": bed.id },
      });

      const bedTd = row.createEl("td", { cls: "evolucion-handoff-bedcell" });
      const bedCell = bedTd.createDiv({ cls: "evolucion-handoff-bedcell-inner" });
      const nameInput = bedCell.createEl("input", {
        cls: "evolucion-handoff-bed-input",
        attr: {
          type: "text",
          value: bed.name,
          title: tr("Editar nombre de la cama"),
          "aria-label": tf("Nombre de la cama {name}", { name: bed.name }),
          spellcheck: "false",
        },
      });
      nameInput.addEventListener("input", () => this.onBedNameInput(bed, nameInput));
      nameInput.addEventListener("blur", () => {
        const cleaned = nameInput.value.trim();
        if (!cleaned) {
          nameInput.value = bed.name;
          return;
        }
        if (cleaned !== bed.name) {
          bed.name = cleaned;
          this.queueSave(bed);
        }
        nameInput.value = bed.name;
        this.plugin.reloadViewBeds();
      });

      const openRow = bedCell.createEl("button", {
        cls: "evolucion-handoff-open-row",
        text: tr("Ir →"),
        attr: {
          type: "button",
          title: tf("Abrir este paciente en Evolución AI: {name}", { name: bed.name }),
          "aria-label": tf("Abrir {name} en Evolución AI", { name: bed.name }),
        },
      });
      openRow.disabled = this.busy;
      openRow.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        void this.openBed(bed.id);
      });

      const cells = {} as Record<HandoffCellKey, HTMLTextAreaElement>;
      for (const column of COLUMNS) {
        const field = row.createEl("td", {
          cls: "evolucion-handoff-field",
          attr: { "data-field": column.key },
        });
        field.createDiv({ cls: "evolucion-handoff-label", text: tr(column.label) });
        const area = field.createEl("textarea", {
          cls: "evolucion-handoff-cell",
          attr: {
            spellcheck: "false",
            rows: "1",
            "aria-label": tf("{title} de {bed}", { title: tr(column.title), bed: bed.name }),
            placeholder: "SIN DATOS",
          },
        });
        area.value = data[column.key] ?? "";
        cells[column.key] = area;
        area.addEventListener("input", () => {
          this.onCellInput(bed);
          resizeArea(area);
        });
      }
      this.rows.set(bed.id, { rowEl: row, cells });
    }
    if (!this.beds.length) {
      const emptyRow = this.tbodyEl.createEl("tr", { cls: "evolucion-handoff-emptyrow" });
      emptyRow.createEl("td", {
        cls: "evolucion-handoff-empty",
        attr: { colspan: "5" },
        text: tr("No hay camas todavía. Agregá camas en Evolución AI."),
      });
    }
    this.updateSummary();
    this.resizeAllCells();
  }

  private applyFilter(): void {
    const query = stripAccents((this.filterEl?.value ?? "").trim().toLowerCase());
    for (const bed of this.beds) {
      const refs = this.rows.get(bed.id);
      if (!refs) continue;
      const edited = Object.values(refs.cells)
        .map((area) => area.value)
        .join(" ");
      const haystack = stripAccents(
        `${bed.name} ${bed.patient} ${edited} ${bed.handoff?.afiliacion ?? ""} ${bed.handoff?.diagnosticos ?? ""}`.toLowerCase(),
      );
      const match = !query || haystack.includes(query);
      refs.rowEl.classList.toggle("evolucion-handoff-hidden", !match);
    }
  }

  private onCellInput(bed: BedRecord): void {
    const refs = this.rows.get(bed.id);
    if (!refs) return;
    const previous = bed.handoff;
    const currentBlock =
      bed.includePendientes === false ? "" : buildDonePendingHandoffBlock(bed.pendientes);
    const pendingBlock =
      previous?.pendingBlock ??
      (currentBlock && refs.cells.planes.value.endsWith(currentBlock) ? currentBlock : "");
    const next: HandoffData = {
      afiliacion: refs.cells.afiliacion.value,
      diagnosticos: refs.cells.diagnosticos.value,
      tratamiento: refs.cells.tratamiento.value,
      planes: refs.cells.planes.value,
      updatedAt: Date.now(),
      sourceSig: previous?.sourceSig ?? handoffSignature(bed),
      pendingBlock,
    };
    bed.handoff = next;
    this.queueSave(bed);
    this.updateSummary();
  }

  private onBedNameInput(bed: BedRecord, input: HTMLInputElement): void {
    const cleaned = input.value.trim();
    if (!cleaned) return;
    if (bed.name === cleaned) return;
    bed.name = cleaned;
    this.queueSave(bed);
  }

  private queueSave(bed: BedRecord): void {
    this.pendingBed = bed;
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      const target = this.pendingBed;
      this.pendingBed = null;
      if (target) void saveBed(target);
    }, 400);
  }

  private collectRows(): HandoffRowText[] {
    const rows: HandoffRowText[] = [];
    for (const bed of this.beds) {
      const refs = this.rows.get(bed.id);
      if (!refs) continue;
      rows.push({
        bedName: bed.name,
        patient: bed.patient,
        data: {
          afiliacion: refs.cells.afiliacion.value,
          diagnosticos: refs.cells.diagnosticos.value,
          tratamiento: refs.cells.tratamiento.value,
          planes: refs.cells.planes.value,
        },
      });
    }
    return rows;
  }

  private async flushPending(): Promise<void> {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    const bed = this.pendingBed;
    this.pendingBed = null;
    if (bed) await saveBed(bed);
  }

  private async generate(force = false, onlyBedId?: string): Promise<void> {
    if (this.busy) return;
    await this.flushPending();
    if (!(await this.plugin.ensureRemoteConsent())) return;
    this.setBusy(true);
    try {
      await this.plugin.flushAllViews();
      const beds = await listBeds();
      const targets = beds
        .filter(hasContent)
        .filter((bed) => !onlyBedId || bed.id === onlyBedId)
        .filter(
          (bed) =>
            force ||
            !bed.handoff ||
            (bed.handoff.sourceSig && bed.handoff.sourceSig !== handoffSignature(bed)),
        );
      if (!targets.length) {
        const message = onlyBedId
          ? tr("Esa cama no tiene datos para regenerar.")
          : beds.some(hasContent)
            ? tr("La entrega ya está al día: usá “Regenerar todas” si querés forzarla.")
            : tr("No hay camas con datos para generar.");
        this.setStatus(message);
        new Notice(message, 4000);
        return;
      }
      const errors: string[] = [];
      for (let index = 0; index < targets.length; index++) {
        const bed = targets[index];
        this.setStatus(tf("Generando {name} ({index}/{total})…", { name: bed.name, index: index + 1, total: targets.length }));
        try {
          const data = await this.plugin.generateHandoff(bed);
          bed.handoff = data;
          await saveBed(bed);
        } catch (error) {
          errors.push(tf("{name}: {error}", { name: bed.name, error: error instanceof Error ? error.message : String(error) }));
        }
      }
      await this.reload();
      const ok = targets.length - errors.length;
      if (errors.length) {
        this.setStatus(
          tf("Entrega generada: {ok}/{total}. Errores: {errors}", {
            ok,
            total: targets.length,
            errors: errors.join(" | "),
          }),
          true,
        );
        new Notice(tf("Entrega generada con errores: {n}.", { n: errors.length }), 8000);
      } else {
        this.setStatus(tf("Entrega generada: {ok}/{total} camas.", { ok, total: targets.length }));
        new Notice(tf("Entrega generada: {ok} cama(s).", { ok }), 5000);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus(message, true);
      new Notice(message, 8000);
    } finally {
      this.setBusy(false);
    }
  }

  private async copy(): Promise<void> {
    await this.flushPending();
    const text = buildHandoffPlainText(this.collectRows(), new Date());
    const ok = await copyText(text);
    if (!ok) {
      new Notice(tr("No se pudo copiar. Seleccioná el texto y copialo a mano."), 5000);
      return;
    }
    new Notice(tr("Entrega copiada."), 3000);
  }

  private async openWhatsApp(): Promise<void> {
    await this.flushPending();
    const text = whatsAppDashes(buildHandoffPlainText(this.collectRows(), new Date()));
    if (text.length > WHATSAPP_TEXT_LIMIT) {
      if (await shareTextNative(text, tr("Entrega de guardia"))) return;
      const copied = await copyText(text);
      const message = longTextNotice(copied);
      this.setStatus(message, !copied);
      new Notice(message, 7000);
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  private toggleMoreMenu(): void {
    const open = this.moreMenu.classList.toggle("is-open");
    this.moreBtn.setAttribute("aria-expanded", String(open));
  }

  private closeMoreMenu(): void {
    this.moreMenu?.classList.remove("is-open");
    this.moreBtn?.setAttribute("aria-expanded", "false");
  }

  private async goBack(): Promise<void> {
    this.closeMoreMenu();
    if (this.fullscreen) this.exitFullscreen();
    await this.flushPending();
    await this.plugin.activateView();
  }

  private async openBed(bedId: string): Promise<void> {
    if (this.busy) return;
    this.closeMoreMenu();
    if (this.fullscreen) this.exitFullscreen();
    await this.flushPending();
    await this.plugin.activateView(bedId);
  }

  private async exportWord(): Promise<void> {
    await this.flushPending();
    try {
      const date = new Date();
      const bytes = buildHandoffDocx(this.collectRows(), date);
      const file = await saveHandoffWord(this.app, {
        notesFolder: this.plugin.settings.notesFolder,
        createdAt: date,
        bytes,
      });
      const opener = this.app as unknown as { openWithDefaultApp?: (path: string) => void };
      let opened = false;
      try {
        if (typeof opener.openWithDefaultApp === "function") {
          opener.openWithDefaultApp(file.path);
          opened = true;
        }
      } catch {
        opened = false;
      }
      let shared = false;
      if (!opened && typeof navigator !== "undefined" && typeof navigator.share === "function") {
        try {
          const binary = await this.app.vault.readBinary(file);
          const shareFile = new File([binary], file.name, {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          });
          const canShare =
            typeof navigator.canShare !== "function" || navigator.canShare({ files: [shareFile] });
          if (canShare) {
            await navigator.share({ files: [shareFile], title: file.basename });
            shared = true;
          }
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") shared = true;
        }
      }
      this.statusEl.empty();
      const link = this.statusEl.createEl("a", {
        text: tf("Word guardado: {path}", { path: file.path }),
        href: "#",
      });
      link.addEventListener("click", (event) => {
        event.preventDefault();
        try {
          opener.openWithDefaultApp?.(file.path);
        } catch {
          // ignore
        }
      });
      const hint = opened || shared ? "" : tr(" — abrilo o compartilo desde la carpeta Evoluciones");
      new Notice(tf("Word (.docx) guardado (A4 horizontal, 1 hoja): {path}{hint}", { path: file.path, hint }), 8000);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus(tf("No se pudo exportar a Word: {message}", { message }), true);
      new Notice(message, 6000);
    }
  }

  private async saveNote(): Promise<void> {
    await this.flushPending();
    try {
      const markdown = buildHandoffMarkdown(this.collectRows(), new Date());
      const file = await saveHandoffNote(this.app, {
        notesFolder: this.plugin.settings.notesFolder,
        createdAt: new Date(),
        markdown,
      });
      this.statusEl.empty();
      const link = this.statusEl.createEl("a", {
        text: tf("Nota guardada: {path}", { path: file.path }),
        href: "#",
      });
      link.addEventListener("click", (event) => {
        event.preventDefault();
        void this.app.workspace.getLeaf(true).openFile(file as TFile);
      });
      new Notice(tf("Entrega guardada: {path}", { path: file.path }), 5000);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus(tf("No se pudo guardar la nota: {message}", { message }), true);
      new Notice(message, 6000);
    }
  }
}
