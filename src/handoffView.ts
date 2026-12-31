import { ItemView, Notice, WorkspaceLeaf } from "obsidian";
import type EvolucionPlugin from "./main";
import type { BedRecord } from "./draft";
import { listBeds, saveBed } from "./draft";
import {
  buildHandoffMarkdown,
  buildHandoffPlainText,
  buildHandoffDocx,
  handoffSignature,
  hasUsableHandoff,
  stripPendingBlockFromPlanes,
  syncAfiliacionWithPatient,
  syncPatientWithAfiliacion,
  type HandoffData,
  type HandoffRowText,
} from "./handoff";
import {
  handoffHasContent as hasContent,
  handoffIsOutdated as isOutdated,
  handoffPendingBlockFor,
  handoffRowData,
  syncHandoffPendingInBed,
  type HandoffCellKey,
} from "./handoffTable";
import { formatDayLabel, whatsAppDashes } from "./core";
import { saveHandoffNote, saveHandoffWord } from "./notes";
import { ScrollCollapseController, isEditableElement } from "./interaction";
import { HandoffLayoutController } from "./handoffLayout";
import { buildHandoffDom, FONT_SIZE_DEFAULT, FONT_SIZES } from "./handoffDom";
import { renderHandoffRows, renderLaboratorioChips, resizeArea, type RowRefs } from "./handoffRows";
import {
  WHATSAPP_TEXT_LIMIT,
  copyText,
  longTextNotice,
  shareTextNative,
} from "./uiUtils";
import { tr, tf } from "./i18n";
import { estimateCostUsd, formatUsd } from "./pricing";

export const VIEW_TYPE_ENTREGA = "evolucion-ai-entrega";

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
  private undoBtn!: HTMLButtonElement;
  private redoBtn!: HTMLButtonElement;
  private generateBtn!: HTMLButtonElement;
  private refreshBtn!: HTMLButtonElement;
  private copyBtn!: HTMLButtonElement;
  private regenBtn!: HTMLButtonElement;
  private waBtn!: HTMLButtonElement;
  private noteBtn!: HTMLButtonElement;
  private wordBtn!: HTMLButtonElement;
  private fontSelect!: HTMLSelectElement;
  private fontDownBtn!: HTMLButtonElement;
  private fontUpBtn!: HTMLButtonElement;
  private fullscreenBtn!: HTMLButtonElement;
  private rotateBtn!: HTMLButtonElement;
  private customCols = false;
  private colWidths: number[] | null = null;
  private beds: BedRecord[] = [];
  private rows = new Map<string, RowRefs>();
  private saveTimer: number | null = null;
  private pendingBed: BedRecord | null = null;
  private undoStack: Array<{ bedId: string; field: HandoffCellKey | "name"; before: string; after: string }> = [];
  private redoStack: Array<{ bedId: string; field: HandoffCellKey | "name"; before: string; after: string }> = [];
  private lastValues = new Map<string, string>();
  private applyingHistory = false;
  private busy = false;
  private layout!: HandoffLayoutController;
  private baseVisibleHeight = 0;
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
    this.layout?.exitQuietly();
    this.contentEl.removeClass("is-handoff-expanded");
    this.plugin.removeHandoffView(this);
  }

  private build(): void {
    const dom = buildHandoffDom(this.contentEl, {
      storedFontSize: this.plugin.settings.handoffFontSize,
      onResizer: (handle, index) => this.setupResizer(handle, index),
    });
    this.shellEl = dom.shellEl;
    this.dateEl = dom.dateEl;
    this.summaryEl = dom.summaryEl;
    this.backBtn = dom.backBtn;
    this.rotateBtn = dom.rotateBtn;
    this.fullscreenBtn = dom.fullscreenBtn;
    this.refreshBtn = dom.refreshBtn;
    this.undoBtn = dom.undoBtn;
    this.redoBtn = dom.redoBtn;
    this.generateBtn = dom.generateBtn;
    this.wordBtn = dom.wordBtn;
    this.moreBtn = dom.moreBtn;
    this.moreMenu = dom.moreMenu;
    this.regenBtn = dom.regenBtn;
    this.copyBtn = dom.copyBtn;
    this.waBtn = dom.waBtn;
    this.noteBtn = dom.noteBtn;
    this.fontSelect = dom.fontSelect;
    this.fontDownBtn = dom.fontDownBtn;
    this.fontUpBtn = dom.fontUpBtn;
    this.statusEl = dom.statusEl;
    this.collapseRestoreBtn = dom.collapseRestoreBtn;
    this.scrollEl = dom.scrollEl;
    this.listEl = dom.listEl;
    this.tbodyEl = dom.tbodyEl;
    this.colEls = dom.colEls;
    this.applyFontSize(dom.initialFontSize);
    const storedCols = this.plugin.settings.handoffColWidths;
    if (
      Array.isArray(storedCols) &&
      storedCols.length === 5 &&
      storedCols.every((value) => typeof value === "number" && Number.isFinite(value) && value >= 30)
    ) {
      this.colWidths = storedCols.slice();
      this.customCols = true;
    } else {
      this.colWidths = null;
      this.customCols = false;
    }
    this.registerDomEvent(this.collapseRestoreBtn, "click", () => {
      this.setCollapsed(false);
      if (this.scrollEl) this.scrollEl.scrollTop = 0;
    });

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
    this.registerDomEvent(this.undoBtn, "click", () => this.undoEdit());
    this.registerDomEvent(this.redoBtn, "click", () => this.redoEdit());
    this.updateHistoryButtons();
    this.registerDomEvent(this.generateBtn, "click", () => {
      void this.generate();
    });
    this.registerDomEvent(this.refreshBtn, "click", () => {
      this.closeMoreMenu();
      void this.reload();
    });
    this.registerDomEvent(this.scrollEl, "scroll", () => {
      const active = document.activeElement;
      const blocked = Boolean(active) && isEditableElement(active) && this.scrollEl.contains(active);
      const collapsed = this.collapseController.handle(
        this.scrollEl.scrollTop,
        this.scrollEl.scrollHeight,
        this.scrollEl.clientHeight,
        Date.now(),
        blocked,
      );
      this.applyCollapsed(collapsed);
    });
    this.registerDomEvent(this.scrollEl, "focusin", (event) => {
      if (isEditableElement(event.target)) {
        this.setCollapsed(false);
        window.setTimeout(() => this.updateViewportLayout(), 60);
      }
    });
    this.registerDomEvent(this.scrollEl, "focusout", () => {
      window.setTimeout(() => this.updateViewportLayout(), 120);
    });
    this.registerDomEvent(window, "resize", () => this.updateViewportLayout());
    const viewport = window.visualViewport;
    if (viewport) {
      const onViewportResize = (): void => {
        this.setCollapsed(false);
        this.updateViewportLayout();
      };
      viewport.addEventListener("resize", onViewportResize);
      viewport.addEventListener("scroll", onViewportResize);
      this.register(() => {
        viewport.removeEventListener("resize", onViewportResize);
        viewport.removeEventListener("scroll", onViewportResize);
      });
    }
    this.registerDomEvent(this.fontSelect, "change", () => {
      const size = Number(this.fontSelect.value);
      this.setFontSize(Number.isFinite(size) ? size : FONT_SIZE_DEFAULT);
    });
    this.registerDomEvent(this.fontDownBtn, "click", () => this.stepFontSize(-1));
    this.registerDomEvent(this.fontUpBtn, "click", () => this.stepFontSize(1));
    this.updateFontButtons();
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
    this.layout = new HandoffLayoutController({
      shellEl: this.shellEl,
      contentEl: this.contentEl,
      fullscreenBtn: this.fullscreenBtn,
      rotateBtn: this.rotateBtn,
      setCollapsed: (collapsed) => this.setCollapsed(collapsed),
      clearStatus: () => this.statusEl.empty(),
      onLayoutChange: () => {
        this.updateViewportLayout();
        this.resizeAllCells();
      },
    });
    this.registerDomEvent(this.fullscreenBtn, "click", () => {
      this.closeMoreMenu();
      this.layout.toggleFullscreen();
    });
    this.registerDomEvent(this.rotateBtn, "click", () => {
      this.closeMoreMenu();
      this.layout.toggleRotate();
    });
    this.registerDomEvent(window, "resize", () => this.layout.handleResize());
    this.registerDomEvent(document, "fullscreenchange", () => {
      this.layout.handleFullscreenChange();
      window.setTimeout(() => this.updateViewportLayout(), 80);
    });
  }

  private applyFontSize(size: number): void {
    this.shellEl?.setCssProps({ "--evolucion-handoff-fs": `${size}px` });
  }

  private currentFontSize(): number {
    const value = Number(this.fontSelect?.value);
    return Number.isFinite(value) && value > 0 ? value : FONT_SIZE_DEFAULT;
  }

  private updateFontButtons(): void {
    const index = FONT_SIZES.indexOf(this.currentFontSize());
    const at = index >= 0 ? index : FONT_SIZES.indexOf(FONT_SIZE_DEFAULT);
    if (this.fontDownBtn) this.fontDownBtn.disabled = at <= 0;
    if (this.fontUpBtn) this.fontUpBtn.disabled = at >= FONT_SIZES.length - 1;
  }

  private setFontSize(size: number): void {
    const next = Math.min(FONT_SIZES[FONT_SIZES.length - 1], Math.max(FONT_SIZES[0], size));
    this.applyFontSize(next);
    if (this.fontSelect) this.fontSelect.value = String(next);
    this.updateFontButtons();
    this.plugin.settings.handoffFontSize = next;
    void this.plugin.saveSettings();
    this.resizeAllCells();
  }

  private stepFontSize(direction: -1 | 1): void {
    const current = this.currentFontSize();
    let index = FONT_SIZES.indexOf(current);
    if (index < 0) index = FONT_SIZES.indexOf(FONT_SIZE_DEFAULT);
    const nextIndex = Math.min(FONT_SIZES.length - 1, Math.max(0, index + direction));
    if (nextIndex === index) return;
    this.setFontSize(FONT_SIZES[nextIndex]);
  }

  /** Auto column widths for Cama + first 3 variable columns (the 4th fills the rest). */
  private autoColumns(): number[] {
    const scroll = this.scrollEl;
    const avail = scroll && scroll.clientWidth > 0 ? scroll.clientWidth - 2 : 396;
    const compact = avail <= 640;
    const cama = compact ? 76 : 100;
    const weights = [1, 1.05, 1.05, 1.85];
    const sum = weights.reduce((total, value) => total + value, 0);
    const unit = (avail - cama) / sum;
    const widths = weights.map((weight) => Math.max(compact ? 72 : 60, Math.round(unit * weight)));
    return [cama, ...widths];
  }

  private applyColumns(widths: number[] | null): void {
    if (!this.shellEl || !this.listEl) return;
    const w = (widths ?? this.autoColumns()).map((value) => Math.round(value));
    this.colWidths = widths ? w : null;
    for (let index = 0; index < this.colEls.length; index++) {
      const col = this.colEls[index];
      if (!col) continue;
      col.setCssStyles({ width: index < 5 ? `${w[index]}px` : "" });
    }
    const compact = (this.scrollEl?.clientWidth ?? 0) <= 640;
    const minLast = Math.max(compact ? 116 : 80, w[4] ?? 0);
    this.listEl.setCssStyles({
      minWidth: `${w.slice(0, 5).reduce((total, value) => total + value, 0) + minLast}px`,
    });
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
        const delta = this.layout.isRotated() ? ev.clientY - startY : ev.clientX - startX;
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

  private isNarrowView(): boolean {
    return (this.contentEl?.clientWidth ?? window.innerWidth) <= 760;
  }

  /**
   * Mobile keyboard handling: when the visual viewport shrinks while typing in a cell,
   * Obsidian hides its navbar and the view height collapses. We mark `.is-keyboard-open`
   * (drops the bottom navbar reserve) and give the shell an explicit height based on the
   * visible viewport so the table never disappears behind the keyboard.
   */
  private updateViewportLayout(): void {
    if (!this.shellEl) return;
    if (this.layout?.isFullscreen()) {
      this.shellEl.classList.remove("is-keyboard-open");
      this.shellEl.setCssStyles({ height: "", maxHeight: "" });
      return;
    }
    const narrow = this.isNarrowView();
    const vv = window.visualViewport;
    const visibleH = vv ? vv.height : window.innerHeight;
    const active = document.activeElement;
    const editing = isEditableElement(active) && Boolean(active && this.contentEl.contains(active as Node));
    if (!editing) this.baseVisibleHeight = visibleH;
    const keyboardOpen =
      narrow && editing && this.baseVisibleHeight > 0 && visibleH < this.baseVisibleHeight - 100;
    this.shellEl.classList.toggle("is-keyboard-open", keyboardOpen);
    if (!narrow) {
      this.shellEl.setCssStyles({ height: "", maxHeight: "" });
      return;
    }
    const visibleBottom = (vv?.offsetTop ?? 0) + visibleH;
    const rect = this.shellEl.getBoundingClientRect();
    const top = Math.max(0, rect.top);
    const gap = keyboardOpen ? 4 : 8;
    const available = Math.max(220, visibleBottom - top - gap);
    this.shellEl.setCssStyles({ height: `${available}px`, maxHeight: `${available}px` });
  }

  private resizeAllCells(): void {
    this.applyColumns(this.customCols && this.colWidths ? this.colWidths : null);
    for (const refs of this.rows.values()) {
      for (const key of Object.keys(refs.cells) as HandoffCellKey[]) {
        if (key === "laboratorio") continue;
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
      // A blank/all-SIN DATOS saved row (e.g. an empty AI response) must not hide the local fallback.
      if (bed.handoff && !hasUsableHandoff(bed.handoff)) {
        bed.handoff = undefined;
        await saveBed(bed);
      }
      if (syncHandoffPendingInBed(bed)) await saveBed(bed);
    }
    this.setCollapsed(false);
    this.renderRows();
    window.requestAnimationFrame(() => this.updateViewportLayout());
    if (this.dateEl) this.dateEl.setText(tf("HOY {date}", { date: formatDayLabel(new Date()) }));
    this.undoStack = [];
    this.redoStack = [];
    this.updateHistoryButtons();
    this.layout?.updateRotateVisibility();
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
    if (withContent.length) {
      const inputTokens = withContent.reduce(
        (sum, bed) => sum + Math.ceil((bed.input.length + (bed.patient?.length ?? 0)) / 4),
        0,
      );
      const outputTokens = withContent.length * 600;
      const cost = estimateCostUsd(
        this.plugin.settings.model,
        inputTokens,
        outputTokens,
        this.plugin.settings.baseUrl,
        this.plugin.settings.customPrices,
      );
      if (cost !== null) chip(tf("Costo est. {cost}", { cost: formatUsd(cost) }));
    }
  }

  private renderRows(): void {
    if (!this.tbodyEl) return;
    this.rows = renderHandoffRows(this.tbodyEl, this.beds, {
      busy: () => this.busy,
      onBedNameInput: (bed, input) => this.onBedNameInput(bed, input),
      onBedNameCommitted: (bed, input) => {
        const cleaned = input.value.trim();
        if (!cleaned) {
          input.value = bed.name;
          return;
        }
        if (cleaned !== bed.name) {
          bed.name = cleaned;
          this.queueSave(bed);
        }
        input.value = bed.name;
        void this.plugin.reloadViewBeds();
      },
      onOpenBed: (bedId) => {
        void this.openBed(bedId);
      },
      onCellInput: (bed) => this.onCellInput(bed),
      resizeArea: (area) => resizeArea(area),
    });
    this.lastValues.clear();
    for (const bed of this.beds) {
      const refs = this.rows.get(bed.id);
      if (!refs) continue;
      this.lastValues.set(this.historyKey(bed.id, "name"), refs.nameInput.value);
      for (const key of Object.keys(refs.cells) as HandoffCellKey[]) {
        this.lastValues.set(this.historyKey(bed.id, key), refs.cells[key]?.value ?? "");
      }
    }
    this.updateSummary();
    this.resizeAllCells();
  }

  private historyKey(bedId: string, field: HandoffCellKey | "name"): string {
    return `${bedId}:${field}`;
  }

  private updateHistoryButtons(): void {
    if (this.undoBtn) this.undoBtn.disabled = this.undoStack.length === 0;
    if (this.redoBtn) this.redoBtn.disabled = this.redoStack.length === 0;
  }

  private recordEdit(bedId: string, field: HandoffCellKey | "name", before: string, after: string): void {
    if (this.applyingHistory || before === after) return;
    const last = this.undoStack[this.undoStack.length - 1];
    if (last && last.bedId === bedId && last.field === field && last.after === before) {
      last.after = after;
    } else {
      this.undoStack.push({ bedId, field, before, after });
      if (this.undoStack.length > 200) this.undoStack.shift();
    }
    this.redoStack = [];
    this.updateHistoryButtons();
  }

  private applyHistoryEntry(
    entry: { bedId: string; field: HandoffCellKey | "name"; before: string; after: string },
    value: string,
  ): void {
    const bed = this.beds.find((item) => item.id === entry.bedId);
    const refs = this.rows.get(entry.bedId);
    if (!bed || !refs) return;
    this.applyingHistory = true;
    try {
      this.lastValues.set(this.historyKey(entry.bedId, entry.field), value);
      if (entry.field === "name") {
        refs.nameInput.value = value;
        bed.name = value;
        this.queueSave(bed);
        void this.plugin.reloadViewBeds();
      } else {
        const cell = refs.cells[entry.field];
        if (!cell) return;
        cell.value = value;
        if (entry.field === "laboratorio") {
          if (refs.labEl) renderLaboratorioChips(refs.labEl, value);
        } else {
          resizeArea(cell);
        }
        this.commitCellValues(bed, refs);
      }
    } finally {
      this.applyingHistory = false;
    }
  }

  private undoEdit(): void {
    const entry = this.undoStack.pop();
    if (!entry) return;
    this.applyHistoryEntry(entry, entry.before);
    this.redoStack.push(entry);
    this.updateHistoryButtons();
  }

  private redoEdit(): void {
    const entry = this.redoStack.pop();
    if (!entry) return;
    this.applyHistoryEntry(entry, entry.after);
    this.undoStack.push(entry);
    this.updateHistoryButtons();
  }

  private onCellInput(bed: BedRecord): void {
    const refs = this.rows.get(bed.id);
    if (!refs) return;
    for (const key of Object.keys(refs.cells) as HandoffCellKey[]) {
      const cell = refs.cells[key];
      if (!cell) continue;
      const mapKey = this.historyKey(bed.id, key);
      const before = this.lastValues.has(mapKey) ? (this.lastValues.get(mapKey) ?? "") : cell.value;
      this.recordEdit(bed.id, key, before, cell.value);
      this.lastValues.set(mapKey, cell.value);
    }
    this.commitCellValues(bed, refs);
  }

  private commitCellValues(bed: BedRecord, refs: RowRefs): void {
    const previous = bed.handoff;
    const currentBlock = handoffPendingBlockFor(bed);
    const pendingBlock =
      previous?.pendingBlock ??
      (currentBlock && refs.cells.planes.value.endsWith(currentBlock) ? currentBlock : "");
    const afiliacion = refs.cells.afiliacion.value;
    const diagnosticos = refs.cells.diagnosticos.value;
    const planBase = stripPendingBlockFromPlanes(
      refs.cells.planes.value,
      pendingBlock || currentBlock,
    );
    // Linked fields share the bed record: edits here update the main panel too.
    const patient = syncPatientWithAfiliacion(bed.patient, afiliacion);
    if (patient !== bed.patient) bed.patient = patient;
    if (bed.columns.diagnostico !== diagnosticos) bed.columns.diagnostico = diagnosticos;
    if (bed.columns.plan !== planBase) bed.columns.plan = planBase;
    const next: HandoffData = {
      afiliacion: syncAfiliacionWithPatient(afiliacion, bed.patient),
      diagnosticos,
      tratamiento: refs.cells.tratamiento.value,
      laboratorio: refs.cells.laboratorio.value,
      planes: refs.cells.planes.value,
      updatedAt: Date.now(),
      sourceSig: handoffSignature(bed),
      pendingBlock,
    };
    bed.handoff = next;
    this.queueSave(bed);
    this.plugin.notifyMainViewsBed(bed);
    this.updateSummary();
  }

  /** Applies a main-panel edit to this handoff row without stealing focus from an edited cell. */
  applyExternalBed(bed: BedRecord): void {
    const index = this.beds.findIndex((item) => item.id === bed.id);
    if (index < 0) return;
    this.beds[index] = bed;
    const refs = this.rows.get(bed.id);
    if (!refs) return;
    const data = handoffRowData(bed);
    const keys: HandoffCellKey[] = ["afiliacion", "diagnosticos", "tratamiento", "planes"];
    for (const key of keys) {
      const cell = refs.cells[key];
      if (!cell || document.activeElement === cell) continue;
      const next = data[key] ?? "";
      if (cell.value !== next) {
        cell.value = next;
        this.lastValues.set(this.historyKey(bed.id, key), next);
        if (key === "laboratorio") {
          if (refs.labEl) renderLaboratorioChips(refs.labEl, next);
        } else {
          resizeArea(cell);
        }
      }
    }
    this.updateSummary();
  }

  private onBedNameInput(bed: BedRecord, input: HTMLInputElement): void {
    const cleaned = input.value.trim();
    if (!cleaned) return;
    const mapKey = this.historyKey(bed.id, "name");
    const before = this.lastValues.has(mapKey) ? (this.lastValues.get(mapKey) ?? "") : bed.name;
    this.recordEdit(bed.id, "name", before, cleaned);
    this.lastValues.set(mapKey, cleaned);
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
      if (target) {
        void saveBed(target);
        void this.plugin.syncBedNote(target);
      }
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
          laboratorio: refs.cells.laboratorio.value,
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
          if (!hasUsableHandoff(data)) {
            throw new Error(
              tr("La IA devolvió una entrega vacía; se muestran los datos locales. Probá de nuevo o revisá el modelo."),
            );
          }
          bed.handoff = data;
          await saveBed(bed);
        } catch (error) {
          errors.push(tf("{name}: {error}", { name: bed.name, error: error instanceof Error ? error.message : String(error) }));
        }
      }
      // Clear busy before reload: reload() refuses to run while a generation is in flight.
      // Refresh the main view's in-memory beds first so its flush on reload cannot overwrite
      // the handoff rows that were just saved for the active bed.
      this.setBusy(false);
      await this.plugin.reloadViewBeds();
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
    this.layout.exitIfFullscreen();
    await this.flushPending();
    await this.plugin.activateView();
  }

  private async openBed(bedId: string): Promise<void> {
    if (this.busy) return;
    this.closeMoreMenu();
    this.layout.exitIfFullscreen();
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
        void this.app.workspace.getLeaf(true).openFile(file);
      });
      new Notice(tf("Entrega guardada: {path}", { path: file.path }), 5000);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus(tf("No se pudo guardar la nota: {message}", { message }), true);
      new Notice(message, 6000);
    }
  }
}
