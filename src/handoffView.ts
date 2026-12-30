import { ItemView, Notice, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type EvolucionPlugin from "./main";
import type { BedRecord } from "./draft";
import { listBeds, saveBed } from "./draft";
import {
  buildHandoffMarkdown,
  buildHandoffPlainText,
  fallbackHandoff,
  handoffSignature,
  type HandoffData,
  type HandoffRowText,
} from "./handoff";
import { formatDayLabel, stripAccents, whatsAppDashes } from "./core";
import { saveHandoffNote } from "./notes";

export const VIEW_TYPE_ENTREGA = "evolucion-ai-entrega";

type HandoffCellKey = "afiliacion" | "diagnosticos" | "tratamiento" | "planes";

const FONT_SCALES = [1, 1.2, 1.4];
const FONT_SCALE_LABELS = ["normal", "grande", "máxima"];
const FONT_SCALE_KEY = "evolucion-handoff-font-scale";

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

function copyText(text: string): Promise<boolean> {
  const fallback = (): boolean => {
    try {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(helper);
      return ok;
    } catch {
      return false;
    }
  };
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallback());
  }
  return Promise.resolve(fallback());
}

const WHATSAPP_PATH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z";

function whatsappIconSvg(): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", WHATSAPP_PATH);
  svg.appendChild(path);
  return svg;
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
  return fallbackHandoff({
    box: bed.name,
    patient: bed.patient,
    columns: bed.columns,
  });
}

function resizeArea(area: HTMLTextAreaElement): void {
  area.style.height = "auto";
  const next = area.scrollHeight;
  if (next > 0) area.style.height = `${next + 2}px`;
}

function setButtonContent(button: HTMLButtonElement, icon: string, text: string): void {
  button.empty();
  if (icon === "whatsapp") button.appendChild(whatsappIconSvg());
  else setIcon(button, icon);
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
  private filterEl!: HTMLInputElement;
  private generateBtn!: HTMLButtonElement;
  private refreshBtn!: HTMLButtonElement;
  private copyBtn!: HTMLButtonElement;
  private waBtn!: HTMLButtonElement;
  private noteBtn!: HTMLButtonElement;
  private fontBtn!: HTMLButtonElement;
  private fullscreenBtn!: HTMLButtonElement;
  private rotateBtn!: HTMLButtonElement;
  private fontScaleIndex = 0;
  private beds: BedRecord[] = [];
  private rows = new Map<string, RowRefs>();
  private saveTimer: number | null = null;
  private pendingBed: BedRecord | null = null;
  private busy = false;
  private fullscreen = false;
  private rotated = false;
  private ready: Promise<void> = Promise.resolve();

  constructor(leaf: WorkspaceLeaf, plugin: EvolucionPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_ENTREGA;
  }

  getDisplayText(): string {
    return "Entrega de guardia";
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
    title.createSpan({ text: "ENTREGA DE GUARDIA" });
    const subrow = titles.createDiv({ cls: "evolucion-handoff-subrow" });
    this.dateEl = subrow.createDiv({ cls: "evolucion-handoff-date" });
    this.summaryEl = subrow.createDiv({ cls: "evolucion-handoff-summary" });
    const headActions = head.createDiv({ cls: "evolucion-handoff-headactions" });
    this.rotateBtn = makeButton(headActions, {
      text: "Girar",
      icon: "rotate-cw",
      title: "Girar la hoja para verla horizontal",
    });
    this.rotateBtn.addClass("evolucion-handoff-rotate-btn", "evolucion-hidden");
    this.fullscreenBtn = makeButton(headActions, {
      text: "Ampliar",
      icon: "maximize-2",
      title: "Ver la hoja a pantalla completa (en horizontal)",
    });
    this.fullscreenBtn.addClass("evolucion-handoff-fullscreen-btn");
    this.refreshBtn = headActions.createEl("button", {
      cls: "evolucion-handoff-btn evolucion-handoff-iconbtn",
      attr: {
        type: "button",
        title: "Actualizar: volver a leer las camas",
        "aria-label": "Actualizar camas",
      },
    });
    setIcon(this.refreshBtn, "rotate-cw");

    const actions = bar.createDiv({ cls: "evolucion-handoff-actions" });
    this.filterEl = actions.createEl("input", {
      cls: "evolucion-handoff-filter",
      attr: {
        type: "search",
        placeholder: "Buscar cama o paciente…",
        "aria-label": "Buscar cama o paciente",
        spellcheck: "false",
      },
    });
    this.generateBtn = makeButton(actions, {
      text: "Generar",
      icon: "sparkles",
      cls: "mod-cta evolucion-handoff-btn",
      title: "Generar con IA las filas faltantes o desactualizadas",
    });
    this.copyBtn = makeButton(actions, {
      text: "Copiar",
      icon: "copy",
      title: "Copiar la entrega como texto",
    });
    this.waBtn = makeButton(actions, {
      text: "WhatsApp",
      icon: "whatsapp",
      title: "Compartir la entrega por WhatsApp (con guiones)",
    });
    this.noteBtn = makeButton(actions, {
      text: "Nota",
      icon: "file-text",
      title: "Guardar la entrega como nota en la carpeta de evoluciones",
    });
    this.fontBtn = makeButton(actions, {
      text: "Aa",
      icon: "",
      title: "Tamaño de letra",
    });
    this.fontBtn.addClass("evolucion-handoff-font-btn", "evolucion-handoff-iconbtn");
    try {
      const stored = Number(window.localStorage.getItem(FONT_SCALE_KEY));
      if (Number.isFinite(stored) && stored >= 0 && stored < FONT_SCALES.length) {
        this.fontScaleIndex = Math.floor(stored);
      }
    } catch {
      this.fontScaleIndex = 0;
    }
    this.applyFontScale();

    this.statusEl = shell.createDiv({ cls: "evolucion-handoff-status" });

    const scroll = shell.createDiv({ cls: "evolucion-handoff-scroll" });
    this.listEl = scroll.createDiv({ cls: "evolucion-handoff-list" });
    const headRow = this.listEl.createDiv({
      cls: "evolucion-handoff-row evolucion-handoff-head",
    });
    headRow.createDiv({ cls: "evolucion-handoff-th evolucion-handoff-th-bed", text: "Cama" });
    for (const column of COLUMNS) {
      headRow.createDiv({ cls: "evolucion-handoff-th", text: column.label });
    }

    this.registerDomEvent(this.filterEl, "input", () => this.applyFilter());
    this.registerDomEvent(this.generateBtn, "click", () => {
      void this.generate();
    });
    this.registerDomEvent(this.refreshBtn, "click", () => {
      void this.reload();
    });
    this.registerDomEvent(this.fontBtn, "click", () => {
      this.cycleFontScale();
    });
    this.registerDomEvent(this.copyBtn, "click", () => {
      void this.copy();
    });
    this.registerDomEvent(this.waBtn, "click", () => {
      this.openWhatsApp();
    });
    this.registerDomEvent(this.noteBtn, "click", () => {
      void this.saveNote();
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
        setButtonContent(this.fullscreenBtn, "maximize-2", "Ampliar");
        this.updateRotateVisibility();
        this.resizeAllCells();
      }
    });
  }

  private applyFontScale(): void {
    const scale = FONT_SCALES[this.fontScaleIndex] ?? 1;
    this.shellEl?.style.setProperty("--evolucion-handoff-scale", String(scale));
    const label = FONT_SCALE_LABELS[this.fontScaleIndex] ?? "normal";
    this.fontBtn?.setAttribute("title", `Tamaño de letra: ${label} (clic para cambiar)`);
    this.fontBtn?.setAttribute("aria-label", `Tamaño de letra: ${label}`);
  }

  private cycleFontScale(): void {
    this.fontScaleIndex = (this.fontScaleIndex + 1) % FONT_SCALES.length;
    this.applyFontScale();
    try {
      window.localStorage.setItem(FONT_SCALE_KEY, String(this.fontScaleIndex));
    } catch {
      // ignore
    }
    this.resizeAllCells();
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
      this.refreshBtn,
      this.copyBtn,
      this.waBtn,
      this.noteBtn,
      this.fontBtn,
    ]) {
      if (btn) btn.disabled = busy;
    }
  }

  private async enterFullscreen(): Promise<void> {
    this.fullscreen = true;
    this.shellEl.classList.add("is-fullscreen");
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
    this.fullscreen = false;
    this.rotated = false;
    this.shellEl.classList.remove("is-fullscreen", "is-rotated");
    setButtonContent(this.fullscreenBtn, "maximize-2", "Ampliar");
    this.updateRotateVisibility();
    this.leaveFullscreenQuietly();
    this.resizeAllCells();
  }

  private toggleRotate(): void {
    if (!this.fullscreen) return;
    this.rotated = !this.rotated;
    this.shellEl.classList.toggle("is-rotated", this.rotated);
    setButtonContent(this.rotateBtn, "rotate-cw", this.rotated ? "Normal" : "Girar");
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
      setButtonContent(this.rotateBtn, "rotate-cw", "Girar");
    }
    this.updateRotateVisibility();
    this.resizeAllCells();
  }

  private resizeAllCells(): void {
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
    this.renderRows();
    if (this.dateEl) this.dateEl.setText(`HOY ${formatDayLabel(new Date())}`);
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
    chip(`${beds.length} CAMA${beds.length === 1 ? "" : "S"}`);
    if (pending) chip(`${pending} A GENERAR`, "is-pending");
    if (outdated) chip(`${outdated} DESACTUALIZADA${outdated === 1 ? "" : "S"}`, "is-outdated");
    if (withContent.length && !pending && !outdated) chip("AL DÍA", "is-ok");
  }

  private renderRows(): void {
    if (!this.listEl) return;
    this.listEl
      .querySelectorAll(".evolucion-handoff-row:not(.evolucion-handoff-head)")
      .forEach((el) => el.remove());
    this.rows.clear();
    for (const bed of this.beds) {
      const data = rowData(bed);
      const row = this.listEl.createDiv({
        cls: hasContent(bed)
          ? "evolucion-handoff-row"
          : "evolucion-handoff-row is-empty",
        attr: { "data-bed-id": bed.id },
      });

      const bedCell = row.createDiv({ cls: "evolucion-handoff-bedcell" });
      const nameInput = bedCell.createEl("input", {
        cls: "evolucion-handoff-bed-input",
        attr: {
          type: "text",
          value: bed.name,
          title: "Editar nombre de la cama",
          "aria-label": `Nombre de la cama ${bed.name}`,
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

      const cells = {} as Record<HandoffCellKey, HTMLTextAreaElement>;
      for (const column of COLUMNS) {
        const field = row.createDiv({
          cls: "evolucion-handoff-field",
          attr: { "data-field": column.key },
        });
        field.createDiv({ cls: "evolucion-handoff-label", text: column.label });
        const area = field.createEl("textarea", {
          cls: "evolucion-handoff-cell",
          attr: {
            spellcheck: "false",
            rows: "1",
            "aria-label": `${column.title} de ${bed.name}`,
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
      this.listEl.createDiv({
        cls: "evolucion-handoff-empty",
        text: "No hay camas todavía. Agregá camas en Evolución AI.",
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
      const haystack = stripAccents(`${bed.name} ${bed.patient}`.toLowerCase());
      const match = !query || haystack.includes(query);
      refs.rowEl.classList.toggle("evolucion-handoff-hidden", !match);
    }
  }

  private onCellInput(bed: BedRecord): void {
    const refs = this.rows.get(bed.id);
    if (!refs) return;
    const previous = bed.handoff;
    const next: HandoffData = {
      afiliacion: refs.cells.afiliacion.value,
      diagnosticos: refs.cells.diagnosticos.value,
      tratamiento: refs.cells.tratamiento.value,
      planes: refs.cells.planes.value,
      updatedAt: Date.now(),
      sourceSig: previous?.sourceSig ?? handoffSignature(bed),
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

  private async generate(): Promise<void> {
    if (this.busy) return;
    await this.flushPending();
    this.setBusy(true);
    try {
      await this.plugin.flushAllViews();
      const beds = await listBeds();
      const targets = beds
        .filter(hasContent)
        .filter(
          (bed) =>
            !bed.handoff ||
            (bed.handoff.sourceSig && bed.handoff.sourceSig !== handoffSignature(bed)),
        );
      if (!targets.length) {
        const message = beds.some(hasContent)
          ? "La entrega ya está al día: todas las camas tienen su fila generada."
          : "No hay camas con datos para generar.";
        this.setStatus(message);
        new Notice(message, 4000);
        return;
      }
      const errors: string[] = [];
      for (let index = 0; index < targets.length; index++) {
        const bed = targets[index];
        this.setStatus(`Generando ${bed.name} (${index + 1}/${targets.length})…`);
        try {
          const data = await this.plugin.generateHandoff(bed);
          bed.handoff = data;
          await saveBed(bed);
        } catch (error) {
          errors.push(`${bed.name}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      await this.reload();
      const ok = targets.length - errors.length;
      if (errors.length) {
        this.setStatus(
          `Entrega generada: ${ok}/${targets.length}. Errores: ${errors.join(" | ")}`,
          true,
        );
        new Notice(`Entrega generada con errores: ${errors.length}.`, 8000);
      } else {
        this.setStatus(`Entrega generada: ${ok}/${targets.length} camas.`);
        new Notice(`Entrega generada: ${ok} cama(s).`, 5000);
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
      new Notice("No se pudo copiar. Seleccioná el texto y copialo a mano.", 5000);
      return;
    }
    new Notice("Entrega copiada.", 3000);
  }

  private openWhatsApp(): void {
    void (async () => {
      await this.flushPending();
      const text = whatsAppDashes(buildHandoffPlainText(this.collectRows(), new Date()));
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    })();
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
        text: `Nota guardada: ${file.path}`,
        href: "#",
      });
      link.addEventListener("click", (event) => {
        event.preventDefault();
        void this.app.workspace.getLeaf(true).openFile(file as TFile);
      });
      new Notice(`Entrega guardada: ${file.path}`, 5000);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus(`No se pudo guardar la nota: ${message}`, true);
      new Notice(message, 6000);
    }
  }
}
