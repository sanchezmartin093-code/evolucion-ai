import { App, ItemView, Modal, Notice, TFile, WorkspaceLeaf } from "obsidian";
import type EvolucionPlugin from "./main";
import type { ColumnKey, ColumnSpec, Columns } from "./core";
import {
  COLUMN_KEYS,
  DEFAULT_COLUMNS,
  OutputError,
  bedChipLabel,
  buildAllBedsText,
  checkCompleteness,
  countUnits,
  limitStatus,
  shortPatientName,
} from "./core";
import { AIError } from "./ai";
import { MAX_IMAGES, compressImageFile, type PendingImage } from "./images";
import {
  clearBedImages,
  createBed,
  deleteBed,
  deleteDraftImage,
  listBeds,
  loadBedImages,
  nextBedName,
  saveBed,
  saveDraftImage,
  type BedRecord,
} from "./draft";
import { saveExportNote } from "./notes";

export const VIEW_TYPE_EVOLUCION = "evolucion-ai-view";

interface ColumnBox {
  titleEl: HTMLElement;
  counterEl: HTMLElement;
  textEl: HTMLTextAreaElement;
  copyBtn: HTMLButtonElement;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy copy
  }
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
}

class ImagePreviewModal extends Modal {
  private image: PendingImage;

  constructor(app: App, image: PendingImage) {
    super(app);
    this.image = image;
  }

  onOpen(): void {
    this.titleEl.setText(this.image.name);
    this.modalEl.addClass("evolucion-lightbox-modal");
    const body = this.contentEl.createDiv({ cls: "evolucion-lightbox" });
    const img = body.createEl("img", {
      attr: {
        src: this.image.dataUrl,
        alt: this.image.name,
        title: "Clic para ampliar o reducir",
      },
    });
    img.addEventListener("click", () => {
      img.classList.toggle("is-zoomed");
    });
    if (this.image.date) {
      body.createDiv({
        cls: "evolucion-lightbox-caption",
        text: `Fecha del estudio: ${this.image.date}`,
      });
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

class PlainTextModal extends Modal {
  private text: string;

  constructor(app: App, text: string) {
    super(app);
    this.text = text;
  }

  onOpen(): void {
    this.titleEl.setText("Texto plano para enviar");
    this.modalEl.addClass("evolucion-plain-modal");
    const body = this.contentEl.createDiv({ cls: "evolucion-plain-modal-body" });
    const area = body.createEl("textarea", {
      cls: "evolucion-plain-modal-text",
      attr: { spellcheck: "false", "aria-label": "Texto plano completo" },
    });
    area.value = this.text;
    area.readOnly = true;
    const copyBtn = body.createEl("button", {
      cls: "mod-cta",
      text: "Copiar todo",
    });
    copyBtn.addEventListener("click", () => {
      void (async () => {
        const ok = await copyText(this.text);
        if (!ok) {
          new Notice(
            "No se pudo copiar automáticamente. Selecciona el texto y copialo a mano.",
            5000,
          );
          return;
        }
        copyBtn.setText("¡Copiado!");
        new Notice("Texto plano copiado.");
        window.setTimeout(() => copyBtn.setText("Copiar todo"), 1500);
      })();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

class BedNameModal extends Modal {
  private modalTitle: string;
  private initial: string;
  private onSubmit: (value: string) => void;

  constructor(app: App, title: string, initial: string, onSubmit: (value: string) => void) {
    super(app);
    this.modalTitle = title;
    this.initial = initial;
    this.onSubmit = onSubmit;
  }

  onOpen(): void {
    this.titleEl.setText(this.modalTitle);
    this.modalEl.addClass("evolucion-bed-modal");
    const input = this.contentEl.createEl("input", {
      cls: "evolucion-patient-input",
      attr: { type: "text", "aria-label": "Nombre de la cama", spellcheck: "false" },
    });
    input.value = this.initial;
    const row = this.contentEl.createDiv({ cls: "evolucion-bed-modal-actions" });
    const save = row.createEl("button", { cls: "mod-cta", text: "Guardar" });
    const cancel = row.createEl("button", { text: "Cancelar" });
    const submit = (): void => {
      const value = input.value.trim();
      if (!value) {
        new Notice("Escribí un nombre para la cama.");
        return;
      }
      this.close();
      this.onSubmit(value);
    };
    save.addEventListener("click", () => submit());
    cancel.addEventListener("click", () => this.close());
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        submit();
      }
    });
    input.focus();
    input.select();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

class ExportAllModal extends Modal {
  private text: string;
  private onSave: (text: string) => Promise<TFile | null>;

  constructor(app: App, text: string, onSave: (text: string) => Promise<TFile | null>) {
    super(app);
    this.text = text;
    this.onSave = onSave;
  }

  onOpen(): void {
    this.titleEl.setText("Exportar todas las camas");
    this.modalEl.addClass("evolucion-export-modal");
    const body = this.contentEl.createDiv({ cls: "evolucion-export-body" });
    body.createDiv({
      cls: "evolucion-export-sub",
      text: "Todas las camas con evolución procesada, una debajo de la otra. Copiá todo o guardalo como nota .md.",
    });
    const area = body.createEl("textarea", {
      cls: "evolucion-export-text",
      attr: { spellcheck: "false", "aria-label": "Todas las camas" },
    });
    area.value = this.text;
    area.readOnly = true;

    const actions = body.createDiv({ cls: "evolucion-export-actions" });
    const copyBtn = actions.createEl("button", { cls: "mod-cta", text: "Copiar todo" });
    const saveBtn = actions.createEl("button", { text: "Guardar .md" });
    const status = body.createDiv({ cls: "evolucion-export-status" });

    copyBtn.addEventListener("click", () => {
      void (async () => {
        const ok = await copyText(this.text);
        if (!ok) {
          new Notice("No se pudo copiar automáticamente. Seleccioná el texto y copialo a mano.", 5000);
          return;
        }
        copyBtn.setText("¡Copiado!");
        new Notice("Copiado.");
        window.setTimeout(() => copyBtn.setText("Copiar todo"), 1500);
      })();
    });

    saveBtn.addEventListener("click", () => {
      void (async () => {
        saveBtn.disabled = true;
        saveBtn.setText("Guardando…");
        try {
          const file = await this.onSave(this.text);
          status.empty();
          if (file) {
            const link = status.createEl("a", { text: `Guardado en: ${file.path}`, href: "#" });
            link.addEventListener("click", (event) => {
              event.preventDefault();
              void this.app.workspace.getLeaf(true).openFile(file);
            });
            new Notice(`Exportado: ${file.path}`, 5000);
          }
        } catch (error) {
          status.setText(
            `No se pudo guardar: ${error instanceof Error ? error.message : String(error)}`,
          );
        } finally {
          saveBtn.disabled = false;
          saveBtn.setText("Guardar .md");
        }
      })();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class EvolucionView extends ItemView {
  private plugin: EvolucionPlugin;
  private inputEl!: HTMLTextAreaElement;
  private processBtn!: HTMLButtonElement;
  private shortenBtn!: HTMLButtonElement;
  private attachBtn!: HTMLButtonElement;
  private limitsToggleBtn!: HTMLButtonElement;
  private limitsPanel!: HTMLElement;
  private clearBtn!: HTMLButtonElement;
  private fileInputEl!: HTMLInputElement;
  private thumbsEl!: HTMLElement;
  private limitRows = new Map<
    ColumnKey,
    { labelEl: HTMLElement; limitEl: HTMLInputElement; unitEl: HTMLSelectElement }
  >();
  private statusEl!: HTMLElement;
  private savedEl!: HTMLElement;
  private plainTextEl!: HTMLTextAreaElement;
  private plainCopyBtn!: HTMLButtonElement;
  private plainExpandBtn!: HTMLButtonElement;
  private patientEl!: HTMLInputElement;
  private checklistEl!: HTMLElement;
  private rawDetailsEl!: HTMLDetailsElement;
  private rawPreEl!: HTMLElement;
  private boxes = new Map<ColumnKey, ColumnBox>();
  private images: PendingImage[] = [];
  private busy = false;
  private draftTimer: number | null = null;
  private beds: BedRecord[] = [];
  private activeBedId = "";
  private bedsTabsEl!: HTMLElement;
  private renameBedBtn!: HTMLButtonElement;
  private deleteBedBtn!: HTMLButtonElement;
  private exportAllBtn!: HTMLButtonElement;
  private processAllBtn!: HTMLButtonElement;
  private progressEl!: HTMLElement;
  private progressBarEl!: HTMLElement;
  private moveLeftBtn!: HTMLButtonElement;
  private moveRightBtn!: HTMLButtonElement;
  private waBtn!: HTMLButtonElement;
  private mailBtn!: HTMLButtonElement;
  private deleteBedArmed = false;
  private deleteArmTimer: number | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: EvolucionPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_EVOLUCION;
  }

  getDisplayText(): string {
    return "Evolución AI";
  }

  getIcon(): string {
    return "stethoscope";
  }

  async onOpen(): Promise<void> {
    this.plugin.addViewInstance(this);
    this.boxes.clear();
    this.images = [];

    const root = this.contentEl;
    root.empty();
    root.addClass("evolucion-root");

    this.buildBedsBar(root);

    const inputWrap = root.createDiv({ cls: "evolucion-input-wrap" });
    const intro = inputWrap.createDiv({ cls: "evolucion-intro" });
    intro.createDiv({ cls: "evolucion-heading", text: "PEGAR TODAS LAS EVOLUCIONES" });
    intro.createDiv({
      cls: "evolucion-sub",
      text: "Pega acá todo lo de días anteriores —diagnóstico, evolución y plan, de uno o más días—. Desordenado está bien.",
    });
    this.inputEl = inputWrap.createEl("textarea", {
      cls: "evolucion-input",
      attr: {
        placeholder:
          "Pega aquí todas las evoluciones, notas e informes del paciente (texto plano, desordenado está bien). También puedes adjuntar solo fotos de estudios.",
        spellcheck: "false",
      },
    });

    const toolbar = inputWrap.createDiv({ cls: "evolucion-toolbar" });
    this.processBtn = toolbar.createEl("button", {
      cls: "mod-cta",
      text: "Procesar",
    });
    this.processAllBtn = toolbar.createEl("button", { text: "Procesar todas" });
    this.processAllBtn.setAttribute("title", "Procesar en cola todas las camas con texto o fotos");
    this.shortenBtn = toolbar.createEl("button", { text: "Acortar" });
    this.attachBtn = toolbar.createEl("button", { text: "Adjuntar fotos" });
    this.limitsToggleBtn = toolbar.createEl("button", { text: "Límites de texto" });
    this.limitsToggleBtn.setAttribute("aria-expanded", "false");
    this.exportAllBtn = toolbar.createEl("button", { text: "Exportar todo" });
    this.exportAllBtn.setAttribute("title", "Ver, copiar o guardar como .md todas las camas");
    this.clearBtn = toolbar.createEl("button", { text: "Limpiar" });

    this.fileInputEl = toolbar.createEl("input", {
      cls: "evolucion-visually-hidden",
      attr: { type: "file", accept: "image/*" },
    });
    this.fileInputEl.multiple = true;

    this.buildLimitsPanel(inputWrap);

    this.thumbsEl = inputWrap.createDiv({ cls: "evolucion-thumbs" });
    this.statusEl = inputWrap.createDiv({ cls: "evolucion-status" });
    this.progressEl = inputWrap.createDiv({ cls: "evolucion-progress evolucion-hidden" });
    this.progressBarEl = this.progressEl.createDiv({ cls: "evolucion-progress-bar" });
    this.savedEl = inputWrap.createDiv({ cls: "evolucion-saved" });

    this.rawDetailsEl = inputWrap.createEl("details", {
      cls: "evolucion-raw evolucion-hidden",
    });
    this.rawDetailsEl.createEl("summary", {
      text: "Respuesta original del modelo",
    });
    this.rawPreEl = this.rawDetailsEl.createEl("pre", { cls: "evolucion-raw-pre" });

    const results = root.createDiv({ cls: "evolucion-results" });
    for (const spec of this.plugin.settings.columns) {
      const col = results.createDiv({
        cls: "evolucion-col",
        attr: { "data-column": spec.key },
      });
      const head = col.createDiv({ cls: "evolucion-col-head" });
      const titles = head.createDiv({ cls: "evolucion-col-titles" });
      const titleEl = titles.createDiv({ cls: "evolucion-col-title", text: spec.title });
      const counterEl = titles.createDiv({ cls: "evolucion-counter" });
      const copyBtn = head.createEl("button", {
        cls: "evolucion-copy",
        text: "Copiar",
      });
      const textEl = col.createEl("textarea", {
        cls: "evolucion-col-text",
        attr: {
          placeholder: "El resultado aparece acá…",
          spellcheck: "false",
        },
      });

      this.boxes.set(spec.key, { titleEl, counterEl, textEl, copyBtn });
      this.registerDomEvent(copyBtn, "click", () => {
        void this.copyColumn(spec.key);
      });
      this.registerDomEvent(textEl, "input", () => {
        this.updateCounter(spec.key);
        this.scheduleDraftSave();
      });
      this.updateCounter(spec.key);
    }

    this.checklistEl = root.createDiv({ cls: "evolucion-checklist evolucion-hidden" });

    const plain = root.createDiv({ cls: "evolucion-plain" });
    const plainHead = plain.createDiv({ cls: "evolucion-plain-head" });
    const plainTitles = plainHead.createDiv({ cls: "evolucion-col-titles" });
    plainTitles.createDiv({ cls: "evolucion-plain-title", text: "TEXTO PLANO PARA ENVIAR" });
    plainTitles.createDiv({
      cls: "evolucion-plain-sub",
      text: "Las tres columnas, una debajo de la otra, listas para copiar y pegar en el correo o WhatsApp.",
    });
    const plainActions = plainHead.createDiv({ cls: "evolucion-plain-actions" });
    this.plainCopyBtn = plainActions.createEl("button", {
      cls: "evolucion-copy",
      text: "Copiar todo",
    });
    this.plainExpandBtn = plainActions.createEl("button", {
      cls: "evolucion-copy",
      text: "Expandir",
    });
    this.plainExpandBtn.setAttribute("title", "Ver el texto plano completo");
    this.plainExpandBtn.setAttribute("aria-label", "Ver el texto plano completo");
    this.waBtn = plainActions.createEl("button", {
      cls: "evolucion-copy",
      text: "WhatsApp",
    });
    this.waBtn.setAttribute("title", "Abrir WhatsApp con el texto de esta cama listo para enviar");
    this.mailBtn = plainActions.createEl("button", {
      cls: "evolucion-copy",
      text: "Correo",
    });
    this.mailBtn.setAttribute("title", "Abrir el correo con el texto de esta cama listo para enviar");

    const patientRow = plain.createDiv({ cls: "evolucion-patient" });
    patientRow.createDiv({
      cls: "evolucion-patient-label",
      text: "PACIENTE / CAMA / SERVICIO",
    });
    this.patientEl = patientRow.createEl("input", {
      cls: "evolucion-patient-input",
      attr: {
        type: "text",
        placeholder: "Opcional: ej. PÉREZ, JUAN — CAMA 12 — CLÍNICA MÉDICA",
        "aria-label": "Paciente, cama o servicio",
        spellcheck: "false",
      },
    });
    this.registerDomEvent(this.patientEl, "input", () => {
      this.updatePlainText();
      this.updateActiveChipLabel();
      this.scheduleDraftSave();
    });

    this.plainTextEl = plain.createEl("textarea", {
      cls: "evolucion-plain-text",
      attr: {
        placeholder: "El texto plano aparece acá…",
        spellcheck: "false",
      },
    });
    this.plainTextEl.readOnly = true;

    this.registerDomEvent(this.inputEl, "input", () => {
      this.scheduleDraftSave();
    });
    this.registerDomEvent(this.plainCopyBtn, "click", () => {
      void this.copyPlain();
    });
    this.registerDomEvent(this.plainExpandBtn, "click", () => {
      new PlainTextModal(this.app, this.plainTextEl.value).open();
    });
    this.registerDomEvent(this.waBtn, "click", () => {
      this.openWhatsApp();
    });
    this.registerDomEvent(this.mailBtn, "click", () => {
      this.openMail();
    });
    this.registerDomEvent(this.processBtn, "click", () => {
      void this.process();
    });
    this.registerDomEvent(this.processAllBtn, "click", () => {
      void this.processAll();
    });
    this.registerDomEvent(this.shortenBtn, "click", () => {
      void this.shortenOverLimit();
    });
    this.registerDomEvent(this.attachBtn, "click", () => {
      this.fileInputEl.click();
    });
    this.registerDomEvent(this.exportAllBtn, "click", () => {
      void this.openExportAll();
    });
    this.registerDomEvent(this.clearBtn, "click", () => {
      this.clearAll();
    });
    this.registerDomEvent(this.fileInputEl, "change", () => {
      void this.onFilesPicked();
    });

    void this.initBeds();
  }

  async onClose(): Promise<void> {
    if (this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    if (this.deleteArmTimer !== null) {
      window.clearTimeout(this.deleteArmTimer);
      this.deleteArmTimer = null;
    }
    if (this.inputEl) this.persistDraft();
    this.plugin.removeViewInstance(this);
  }

  setInput(text: string): void {
    this.inputEl.value = text;
    this.scheduleDraftSave();
  }

  private buildBedsBar(root: HTMLElement): void {
    const bar = root.createDiv({ cls: "evolucion-beds" });
    this.bedsTabsEl = bar.createDiv({
      cls: "evolucion-beds-tabs",
      attr: { role: "tablist", "aria-label": "Camas" },
    });
    const actions = bar.createDiv({ cls: "evolucion-beds-actions" });
    this.moveLeftBtn = actions.createEl("button", {
      cls: "evolucion-bed-tool",
      text: "←",
      attr: { type: "button", title: "Mover la cama a la izquierda", "aria-label": "Mover la cama a la izquierda" },
    });
    this.moveRightBtn = actions.createEl("button", {
      cls: "evolucion-bed-tool",
      text: "→",
      attr: { type: "button", title: "Mover la cama a la derecha", "aria-label": "Mover la cama a la derecha" },
    });
    this.renameBedBtn = actions.createEl("button", {
      cls: "evolucion-bed-tool",
      text: "Renombrar",
      attr: { type: "button" },
    });
    this.deleteBedBtn = actions.createEl("button", {
      cls: "evolucion-bed-tool",
      text: "Borrar",
      attr: { type: "button" },
    });
    this.registerDomEvent(this.moveLeftBtn, "click", () => {
      this.moveBed(-1);
    });
    this.registerDomEvent(this.moveRightBtn, "click", () => {
      this.moveBed(1);
    });
    this.registerDomEvent(this.renameBedBtn, "click", () => {
      this.openRenameBed();
    });
    this.registerDomEvent(this.deleteBedBtn, "click", () => {
      this.requestDeleteBed();
    });
  }

  private renderBedTabs(): void {
    if (!this.bedsTabsEl) return;
    this.bedsTabsEl.empty();
    for (const bed of this.beds) {
      const isActive = bed.id === this.activeBedId;
      const chip = this.bedsTabsEl.createEl("button", {
        cls: isActive ? "evolucion-bed is-active" : "evolucion-bed",
        text: bedChipLabel(bed),
        attr: {
          type: "button",
          role: "tab",
          "aria-selected": isActive ? "true" : "false",
          "data-bed-id": bed.id,
        },
      });
      chip.addEventListener("click", () => {
        void this.selectBed(bed.id);
      });
    }
    const add = this.bedsTabsEl.createEl("button", {
      cls: "evolucion-bed evolucion-bed-add",
      text: "+ Cama",
      attr: { type: "button", title: "Agregar una cama nueva" },
    });
    add.addEventListener("click", () => {
      this.addBed();
    });
  }

  private activeBed(): BedRecord | undefined {
    return this.beds.find((bed) => bed.id === this.activeBedId);
  }

  async reloadBeds(): Promise<void> {
    this.beds = [];
    this.activeBedId = "";
    await this.initBeds();
  }

  private updateActiveChipLabel(): void {
    if (!this.bedsTabsEl) return;
    const bed = this.activeBed();
    if (!bed) return;
    const label = bedChipLabel({
      name: bed.name,
      patient: this.patientEl?.value ?? bed.patient,
    });
    const chips = Array.from(
      this.bedsTabsEl.querySelectorAll<HTMLButtonElement>(".evolucion-bed"),
    );
    for (const chip of chips) {
      if (chip.dataset.bedId === bed.id) {
        chip.setText(label);
        return;
      }
    }
  }

  private moveBed(delta: number): void {
    if (this.busy) return;
    const index = this.beds.findIndex((bed) => bed.id === this.activeBedId);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= this.beds.length) return;
    const list = this.beds.slice();
    const moved = list[target];
    list[target] = list[index];
    list[index] = moved;
    list.forEach((bed, position) => {
      bed.order = position + 1;
    });
    this.beds = list;
    for (const bed of list) void saveBed(bed);
    this.renderBedTabs();
  }

  private async initBeds(): Promise<void> {
    this.beds = await listBeds();
    const wanted = this.plugin.settings.activeBedId;
    this.activeBedId = this.beds.some((bed) => bed.id === wanted)
      ? wanted
      : this.beds[0].id;
    this.renderBedTabs();
    await this.loadActiveBed();
  }

  private async loadActiveBed(): Promise<void> {
    const bed = this.activeBed();
    if (!bed) return;
    const bedId = bed.id;
    this.inputEl.value = bed.input;
    this.patientEl.value = bed.patient;
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      box.textEl.value = bed.columns[key] ?? "";
      this.updateCounter(key);
    }
    this.savedEl.empty();
    this.setStatus("");
    this.showRaw(null);
    const images = await loadBedImages(bedId);
    if (this.activeBedId !== bedId) return;
    this.images = images.map((image) => ({
      id: image.id,
      name: image.name,
      dataUrl: image.dataUrl,
      date: image.date,
    }));
    this.renderThumbs();
  }

  private readDomIntoBed(bed: BedRecord): void {
    bed.input = this.inputEl?.value ?? "";
    bed.patient = this.patientEl?.value ?? "";
    bed.columns = {
      diagnostico: this.boxes.get("diagnostico")?.textEl.value ?? "",
      evolucion: this.boxes.get("evolucion")?.textEl.value ?? "",
      plan: this.boxes.get("plan")?.textEl.value ?? "",
    };
    bed.updatedAt = Date.now();
  }

  private async flushActiveBed(): Promise<void> {
    const bed = this.activeBed();
    if (!bed || !this.inputEl) return;
    this.readDomIntoBed(bed);
    await saveBed(bed);
  }

  private rememberActiveBed(): void {
    if (this.plugin.settings.activeBedId === this.activeBedId) return;
    this.plugin.settings.activeBedId = this.activeBedId;
    void this.plugin.saveSettings();
  }

  private async selectBed(id: string): Promise<void> {
    if (id === this.activeBedId || this.busy) return;
    await this.flushActiveBed();
    this.activeBedId = id;
    this.rememberActiveBed();
    this.renderBedTabs();
    await this.loadActiveBed();
  }

  private addBed(): void {
    if (this.busy) return;
    const order = this.beds.reduce((max, bed) => Math.max(max, bed.order), 0) + 1;
    const bed = createBed(nextBedName(this.beds), order);
    this.beds.push(bed);
    void saveBed(bed);
    this.renderBedTabs();
    void this.selectBed(bed.id);
  }

  private openRenameBed(): void {
    if (this.busy) return;
    const bed = this.activeBed();
    if (!bed) return;
    new BedNameModal(this.app, "Renombrar cama", bed.name, (value) => {
      bed.name = value;
      void saveBed(bed);
      this.renderBedTabs();
    }).open();
  }

  private disarmDeleteBed(): void {
    this.deleteBedArmed = false;
    if (this.deleteArmTimer !== null) {
      window.clearTimeout(this.deleteArmTimer);
      this.deleteArmTimer = null;
    }
    this.deleteBedBtn?.setText("Borrar");
    this.deleteBedBtn?.removeClass("is-armed");
  }

  private requestDeleteBed(): void {
    const bed = this.activeBed();
    if (!bed) return;
    if (this.beds.length <= 1) {
      new Notice("Tiene que quedar al menos una cama.");
      return;
    }
    if (!this.deleteBedArmed) {
      this.deleteBedArmed = true;
      this.deleteBedBtn.setText("¿Borrar cama?");
      this.deleteBedBtn.addClass("is-armed");
      this.deleteArmTimer = window.setTimeout(() => this.disarmDeleteBed(), 3000);
      return;
    }
    this.disarmDeleteBed();
    void this.deleteActiveBed();
  }

  private async deleteActiveBed(): Promise<void> {
    const bed = this.activeBed();
    if (!bed || this.beds.length <= 1) return;
    const index = this.beds.findIndex((item) => item.id === bed.id);
    this.beds = this.beds.filter((item) => item.id !== bed.id);
    await deleteBed(bed.id);
    const next = this.beds[Math.min(index, this.beds.length - 1)];
    this.activeBedId = next.id;
    this.rememberActiveBed();
    this.renderBedTabs();
    await this.loadActiveBed();
    new Notice(`Cama borrada: ${bed.name}`, 4000);
  }

  private async openExportAll(): Promise<void> {
    if (this.busy) return;
    this.persistDraft();
    const text = buildAllBedsText(
      this.beds.map((bed) => ({
        name: bed.name,
        patient: bed.patient,
        columns: bed.columns,
      })),
      this.plugin.settings.columns,
    );
    if (!text.trim()) {
      new Notice("No hay evoluciones procesadas para exportar.");
      return;
    }
    new ExportAllModal(this.app, text, async (content) => {
      const saved = await saveExportNote(this.app, {
        notesFolder: this.plugin.settings.notesFolder,
        createdAt: new Date(),
        text: content,
      });
      return saved.file;
    }).open();
  }

  private persistDraft(): void {
    const bed = this.activeBed();
    if (!bed || !this.inputEl) return;
    this.readDomIntoBed(bed);
    void saveBed(bed);
  }

  private scheduleDraftSave(): void {
    if (this.draftTimer !== null) window.clearTimeout(this.draftTimer);
    this.draftTimer = window.setTimeout(() => {
      this.draftTimer = null;
      this.persistDraft();
    }, 500);
  }

  refreshFromSettings(): void {
    if (!this.boxes.size) return;
    const settings = this.plugin.settings;
    for (const spec of settings.columns) {
      const box = this.boxes.get(spec.key);
      if (!box) continue;
      box.titleEl.setText(spec.title);
      const controls = this.limitRows.get(spec.key);
      if (controls) {
        controls.labelEl.setText(spec.title);
        if (document.activeElement !== controls.limitEl) {
          controls.limitEl.value = String(spec.limit);
        }
        if (document.activeElement !== controls.unitEl) {
          controls.unitEl.value = spec.unit;
        }
      }
      this.updateCounter(spec.key);
    }
  }

  private buildLimitsPanel(container: HTMLElement): void {
    this.limitRows.clear();
    this.limitsPanel = container.createDiv({ cls: "evolucion-limits" });
    const head = this.limitsPanel.createDiv({ cls: "evolucion-limits-head" });
    head.createDiv({
      cls: "evolucion-limits-title",
      text: "LÍMITES DE TEXTO POR COLUMNA",
    });
    const resetBtn = head.createEl("button", {
      cls: "evolucion-limits-reset",
      text: "Restaurar",
      attr: { type: "button" },
    });
    const grid = this.limitsPanel.createDiv({ cls: "evolucion-limits-grid" });

    for (const column of this.plugin.settings.columns) {
      const key = column.key;
      const row = grid.createDiv({ cls: "evolucion-limit-row" });
      const labelEl = row.createEl("span", {
        cls: "evolucion-limit-name",
        text: column.title,
      });
      const limitEl = row.createEl("input", {
        cls: "evolucion-limit-input",
        attr: {
          type: "number",
          min: "0",
          step: "1",
          "aria-label": `Límite de ${column.title}`,
        },
      });
      limitEl.value = String(column.limit);
      const unitEl = row.createEl("select", {
        cls: "evolucion-limit-unit",
        attr: { "aria-label": `Unidad del límite de ${column.title}` },
      });
      unitEl.createEl("option", { text: "caracteres", attr: { value: "chars" } });
      unitEl.createEl("option", { text: "palabras", attr: { value: "words" } });
      unitEl.value = column.unit;
      this.limitRows.set(key, { labelEl, limitEl, unitEl });

      const applyLimit = async (): Promise<void> => {
        const target = this.spec(key);
        const parsed = Number.parseInt(limitEl.value, 10);
        target.limit = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
        target.unit = unitEl.value === "words" ? "words" : "chars";
        this.updateCounter(key);
        await this.plugin.saveSettings();
      };
      this.registerDomEvent(limitEl, "input", () => {
        void applyLimit();
      });
      this.registerDomEvent(unitEl, "change", () => {
        void applyLimit();
      });
    }

    this.limitsPanel.createDiv({
      cls: "evolucion-limits-hint",
      text: "0 = sin límite. Se aplica al instante; si una columna queda por encima, usá Acortar.",
    });

    this.registerDomEvent(this.limitsToggleBtn, "click", () => {
      const open = this.limitsPanel.classList.toggle("is-open");
      this.limitsToggleBtn.classList.toggle("is-active", open);
      this.limitsToggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });

    this.registerDomEvent(resetBtn, "click", () => {
      void (async () => {
        for (const column of this.plugin.settings.columns) {
          const fallback = DEFAULT_COLUMNS.find((item) => item.key === column.key);
          if (!fallback) continue;
          column.limit = fallback.limit;
          column.unit = fallback.unit;
          const controls = this.limitRows.get(column.key);
          if (controls) {
            controls.limitEl.value = String(fallback.limit);
            controls.unitEl.value = fallback.unit;
          }
          this.updateCounter(column.key);
        }
        await this.plugin.saveSettings();
        new Notice("Límites restaurados: 500 / 2.500 / 1.000 caracteres.", 4000);
      })();
    });
  }

  private spec(key: ColumnKey): ColumnSpec {
    return this.plugin.columnSpec(key);
  }

  private updateCounter(key: ColumnKey): void {
    const box = this.boxes.get(key);
    if (!box) return;
    const spec = this.spec(key);
    const unitLabel = spec.unit === "words" ? "palabras" : "caracteres";
    const status = limitStatus(box.textEl.value, spec.limit, spec.unit);
    const counter = box.counterEl;
    counter.removeClass("is-ok", "is-warn", "is-over");

    if (!spec.limit || spec.limit <= 0) {
      counter.setText(`${status.count} ${unitLabel} · sin límite`);
      counter.addClass("is-ok");
    } else if (status.over > 0) {
      counter.setText(
        `${status.count} / ${spec.limit} ${unitLabel} · SOBRAN ${status.over}`,
      );
      counter.addClass("is-over");
    } else {
      counter.setText(
        `${status.count} / ${spec.limit} ${unitLabel} · FALTAN ${status.remaining}`,
      );
      const warnThreshold = Math.max(1, Math.ceil(spec.limit * 0.1));
      counter.addClass(status.remaining <= warnThreshold ? "is-warn" : "is-ok");
    }
    this.updatePlainText();
    this.updateChecklist();
  }

  private buildPlainText(): string {
    const parts: string[] = [];
    for (const spec of this.plugin.settings.columns) {
      const box = this.boxes.get(spec.key);
      const text = box?.textEl.value.trim() ?? "";
      if (!text) continue;
      parts.push(`${spec.title.toUpperCase()}\n${text}`);
    }
    if (!parts.length) return "";
    const patient = this.patientEl?.value.trim().toUpperCase() ?? "";
    const body = parts.join("\n\n");
    return patient ? `PACIENTE: ${patient}\n\n${body}` : body;
  }

  private updatePlainText(): void {
    if (!this.plainTextEl) return;
    this.plainTextEl.value = this.buildPlainText();
  }

  private updateChecklist(): void {
    if (!this.checklistEl) return;
    const columns: Columns = {
      diagnostico: this.boxes.get("diagnostico")?.textEl.value ?? "",
      evolucion: this.boxes.get("evolucion")?.textEl.value ?? "",
      plan: this.boxes.get("plan")?.textEl.value ?? "",
    };
    const hasContent = Boolean(
      columns.diagnostico.trim() || columns.evolucion.trim() || columns.plan.trim(),
    );
    const warnings = hasContent ? checkCompleteness(columns) : [];

    this.checklistEl.empty();
    this.checklistEl.removeClass("is-ok", "is-warn", "evolucion-hidden");

    if (!hasContent) {
      this.checklistEl.addClass("evolucion-hidden");
      return;
    }
    if (!warnings.length) {
      this.checklistEl.addClass("is-ok");
      this.checklistEl.createDiv({
        cls: "evolucion-checklist-title",
        text: "PARA REVISAR ANTES DE ENVIAR",
      });
      this.checklistEl.createDiv({
        cls: "evolucion-checklist-ok",
        text: "Sin observaciones automáticas.",
      });
      return;
    }
    this.checklistEl.addClass("is-warn");
    this.checklistEl.createDiv({
      cls: "evolucion-checklist-title",
      text: `PARA REVISAR ANTES DE ENVIAR (${warnings.length})`,
    });
    const list = this.checklistEl.createEl("ul", { cls: "evolucion-checklist-list" });
    for (const warning of warnings) list.createEl("li", { text: warning });
  }

  private flashCopied(button: HTMLButtonElement, original: string): void {
    button.setText("¡Copiado!");
    button.addClass("is-copied");
    window.setTimeout(() => {
      button.setText(original);
      button.removeClass("is-copied");
    }, 1500);
  }

  private async copyPlain(): Promise<void> {
    const text = this.plainTextEl.value;
    if (!text.trim()) {
      new Notice("No hay texto para copiar todavía.");
      return;
    }
    const ok = await copyText(text);
    if (!ok) {
      new Notice(
        "No se pudo copiar automáticamente. Selecciona el texto y copialo a mano.",
        5000,
      );
      return;
    }
    this.flashCopied(this.plainCopyBtn, "Copiar todo");
    new Notice("Texto plano copiado.");
  }

  private openWhatsApp(): void {
    const text = this.plainTextEl.value.trim();
    if (!text) {
      new Notice("No hay texto para enviar todavía.");
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  private openMail(): void {
    const text = this.plainTextEl.value.trim();
    if (!text) {
      new Notice("No hay texto para enviar todavía.");
      return;
    }
    const bed = this.activeBed();
    const short = shortPatientName(this.patientEl.value).toUpperCase();
    const subject = [bed?.name, short].filter(Boolean).join(" — ") || "Evolución";
    const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.processBtn.disabled = busy;
    this.processAllBtn.disabled = busy;
    this.shortenBtn.disabled = busy;
    this.attachBtn.disabled = busy;
    this.exportAllBtn.disabled = busy;
    this.clearBtn.disabled = busy;
    this.processBtn.setText(busy ? "Procesando…" : "Procesar");
  }

  private setProgress(done: number | null, total = 0): void {
    if (done === null || total <= 0) {
      this.progressEl.classList.add("evolucion-hidden");
      this.progressBarEl.style.width = "0%";
      return;
    }
    this.progressEl.classList.remove("evolucion-hidden");
    const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
    this.progressBarEl.style.width = `${pct}%`;
  }

  private setStatus(message: string, isError = false): void {
    this.statusEl.setText(message);
    this.statusEl.classList.toggle("is-error", Boolean(message) && isError);
  }

  private showRaw(detail: string | null): void {
    const hasDetail = Boolean(detail && detail.trim());
    this.rawDetailsEl.classList.toggle("evolucion-hidden", !hasDetail);
    this.rawPreEl.setText(hasDetail ? detail!.trim() : "");
    if (hasDetail) this.rawDetailsEl.open = true;
  }

  private setColumns(columns: Columns): void {
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      box.textEl.value = columns[key] ?? "";
      this.updateCounter(key);
    }
  }

  private showSaved(file: TFile): void {
    this.savedEl.empty();
    const link = this.savedEl.createEl("a", {
      text: `Nota guardada: ${file.path}`,
      href: "#",
    });
    link.addEventListener("click", (event) => {
      event.preventDefault();
      void this.app.workspace.getLeaf(true).openFile(file);
    });
  }

  private clearAll(): void {
    if (this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    this.inputEl.value = "";
    this.patientEl.value = "";
    this.images = [];
    this.renderThumbs();
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      box.textEl.value = "";
      this.updateCounter(key);
    }
    this.savedEl.empty();
    this.setStatus("");
    this.showRaw(null);
    this.persistDraft();
    void clearBedImages(this.activeBedId);
  }

  private renderThumbs(): void {
    this.thumbsEl.empty();
    for (const image of this.images) {
      const card = this.thumbsEl.createDiv({ cls: "evolucion-thumb" });
      const photo = card.createDiv({ cls: "evolucion-thumb-photo" });
      photo.createEl("img", { attr: { src: image.dataUrl, alt: image.name } });
      photo.setAttribute("title", "Clic para ampliar la foto");
      photo.addEventListener("click", () => {
        new ImagePreviewModal(this.app, image).open();
      });
      const removeBtn = card.createEl("button", {
        cls: "evolucion-thumb-remove",
        text: "×",
        attr: { "aria-label": "Quitar imagen", type: "button" },
      });
      removeBtn.addEventListener("click", () => {
        this.images = this.images.filter((item) => item.id !== image.id);
        this.renderThumbs();
        void deleteDraftImage(image.id);
      });
      card.createDiv({ cls: "evolucion-thumb-name", text: image.name });
      card.createDiv({
        cls: "evolucion-thumb-label",
        text: "Fecha del estudio",
      });
      const dateEl = card.createEl("input", {
        attr: {
          type: "date",
          "aria-label": "Fecha de realización del estudio",
        },
      });
      dateEl.value = image.date;
      dateEl.addEventListener("change", () => {
        image.date = dateEl.value;
        void saveDraftImage(this.activeBedId, image);
      });
    }
  }

  private async onFilesPicked(): Promise<void> {
    const files = Array.from(this.fileInputEl.files ?? []);
    this.fileInputEl.value = "";
    if (!files.length) return;

    let added = 0;
    for (const file of files) {
      if (this.images.length >= MAX_IMAGES) {
        new Notice(`Máximo ${MAX_IMAGES} imágenes por procesamiento.`, 5000);
        break;
      }
      try {
        const dataUrl = await compressImageFile(file);
        const image: PendingImage = {
          id: `${Date.now().toString(36).padStart(8, "0")}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name || "imagen",
          dataUrl,
          date: "",
        };
        this.images.push(image);
        void saveDraftImage(this.activeBedId, image);
        added++;
      } catch (error) {
        new Notice(
          `No se pudo leer ${file.name}: ${error instanceof Error ? error.message : String(error)}`,
          5000,
        );
      }
    }
    if (added) this.renderThumbs();
  }

  async process(): Promise<void> {
    if (this.busy) return;
    const text = this.inputEl.value.trim();
    if (!text && this.images.length === 0) {
      new Notice("Pega el texto o adjunta al menos una foto de estudio.");
      return;
    }

    this.setBusy(true);
    this.setStatus("");
    this.showRaw(null);
    this.savedEl.empty();
    const model = this.plugin.settings.model;
    this.setStatus(
      this.images.length
        ? `Procesando con ${model} (texto + ${this.images.length} imagen(es))…`
        : `Procesando con ${model}…`,
    );

    try {
      const result = await this.plugin.runPipeline(
        text,
        this.images,
        this.patientEl.value.trim(),
        this.activeBed()?.name ?? "",
      );
      this.setColumns(result.columns);
      this.persistDraft();
      this.setStatus("");
      if (result.savedFile) this.showSaved(result.savedFile);

      const parts: string[] = ["Evolución lista."];
      if (result.shortened.length) {
        parts.push(
          `Se acortó: ${result.shortened.map((key) => this.spec(key).title).join(", ")}.`,
        );
      }
      if (result.remainingOver.length) {
        parts.push(
          `Sigue excediendo el límite: ${result.remainingOver.map((key) => this.spec(key).title).join(", ")}. Probá "Acortar" o editá a mano.`,
        );
      }
      new Notice(parts.join(" "), 5000);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus(message, true);
      if (error instanceof AIError && error.detail) this.showRaw(error.detail);
      if (error instanceof OutputError) this.showRaw(error.raw);
      new Notice(message, 8000);
    } finally {
      this.setBusy(false);
    }
  }

  async processAll(): Promise<void> {
    if (this.busy) return;
    this.disarmDeleteBed();
    await this.flushActiveBed();

    const targets: BedRecord[] = [];
    for (const bed of this.beds) {
      const images = await loadBedImages(bed.id);
      if (bed.input.trim() || images.length) targets.push(bed);
    }
    if (!targets.length) {
      new Notice("No hay camas con texto o fotos para procesar.");
      return;
    }

    this.setBusy(true);
    this.showRaw(null);
    this.savedEl.empty();
    const errors: string[] = [];
    let processed = 0;
    this.setProgress(0, targets.length);
    try {
      for (const bed of targets) {
        this.setStatus(
          `Procesando ${bedChipLabel(bed)} (${processed + errors.length + 1}/${targets.length})…`,
        );
        try {
          const images = (await loadBedImages(bed.id)).map((image) => ({
            id: image.id,
            name: image.name,
            dataUrl: image.dataUrl,
            date: image.date,
          }));
          const result = await this.plugin.runPipeline(
            bed.input,
            images,
            bed.patient.trim(),
            bed.name,
          );
          bed.columns = { ...result.columns };
          bed.updatedAt = Date.now();
          await saveBed(bed);
          processed++;
        } catch (error) {
          errors.push(`${bed.name}: ${error instanceof Error ? error.message : String(error)}`);
        }
        this.setProgress(processed + errors.length, targets.length);
      }
    } finally {
      this.setProgress(null);
      this.setStatus("");
      await this.loadActiveBed();
      this.setBusy(false);
    }

    const summary = [`Procesadas ${processed} de ${targets.length} camas.`];
    if (errors.length) summary.push(`Con error: ${errors.join(" · ")}`);
    new Notice(summary.join(" "), errors.length ? 10000 : 5000);
  }

  async shortenOverLimit(): Promise<void> {
    if (this.busy) return;
    const keys = COLUMN_KEYS.filter((key) => {
      const spec = this.spec(key);
      const box = this.boxes.get(key);
      if (!box || !spec.limit || spec.limit <= 0) return false;
      return limitStatus(box.textEl.value, spec.limit, spec.unit).over > 0;
    });
    if (!keys.length) {
      new Notice("Ninguna columna supera su límite.");
      return;
    }

    this.setBusy(true);
    this.setStatus("");
    this.showRaw(null);
    try {
      for (const key of keys) {
        const box = this.boxes.get(key);
        if (!box) continue;
        const spec = this.spec(key);
        this.setStatus(`Acortando ${spec.title}…`);
        const current = box.textEl.value;
        const next = await this.plugin.shortenText(key, current);
        if (
          next &&
          countUnits(next, spec.unit) < countUnits(current, spec.unit)
        ) {
          box.textEl.value = next;
          this.updateCounter(key);
        }
      }
      this.setStatus("");
      this.persistDraft();
      new Notice("Acortado. Revisá el resultado antes de copiar.", 5000);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus(message, true);
      if (error instanceof AIError && error.detail) this.showRaw(error.detail);
      if (error instanceof OutputError) this.showRaw(error.raw);
      new Notice(message, 8000);
    } finally {
      this.setBusy(false);
    }
  }

  private async copyColumn(key: ColumnKey): Promise<void> {
    const box = this.boxes.get(key);
    if (!box) return;
    const text = box.textEl.value;
    if (!text.trim()) {
      new Notice("No hay texto para copiar todavía.");
      return;
    }
    const ok = await copyText(text);
    if (!ok) {
      new Notice(
        "No se pudo copiar automáticamente. Selecciona el texto y copialo a mano.",
        5000,
      );
      return;
    }
    this.flashCopied(box.copyBtn, "Copiar");
    new Notice("Copiado.");
  }
}
