import { App, ItemView, Menu, Modal, Notice, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type EvolucionPlugin from "./main";
import type { ColumnKey, ColumnSpec, Columns } from "./core";
import {
  COLUMN_KEYS,
  DEFAULT_COLUMNS,
  OutputError,
  bedChipLabel,
  bedStatus,
  buildAllBedsText,
  buildNextDayInput,
  checkCompleteness,
  countUnits,
  formatDayLabel,
  isBedPending,
  limitStatus,
  parsePlainText,
  processingSignature,
  providerIdFor,
  shortPatientName,
  whatsAppDashes,
} from "./core";
import {
  AIError,
  QUICK_MODELS,
  estimateRequestTokens,
  isLocalEndpoint,
  listModels,
  modelInfoFor,
  type ModelInfo,
} from "./ai";
import { formatTokenCount, providerKeyFor } from "./settings";
import type { ClinicalTemplate } from "./templates";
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
  type DraftImage,
} from "./draft";
import { groundingViolations, guardianWarnings, type GuardianViolation } from "./guardians";
import {
  WHATSAPP_TEXT_LIMIT,
  copyText,
  longTextNotice,
  shareTextNative,
  whatsappIconSvg,
} from "./uiUtils";

export const VIEW_TYPE_EVOLUCION = "evolucion-ai-view";

type Stage = "cargar" | "resultado";
type ResultTab = ColumnKey | "todo";
type NavTab = "entrada" | ColumnKey | "todo";
type ShareState = "" | "ok" | "warn" | "over";

interface ColumnBox {
  colEl: HTMLElement;
  titleEl: HTMLElement;
  counterEl: HTMLElement;
  textEl: HTMLTextAreaElement;
  copyBtn: HTMLButtonElement;
}

class ConfirmModal extends Modal {
  private modalTitle: string;
  private message: string;
  private confirmLabel: string;
  private onConfirm: () => void;
  private onCancel?: () => void;
  private confirmed = false;

  constructor(
    app: App,
    title: string,
    message: string,
    confirmLabel: string,
    onConfirm: () => void,
    onCancel?: () => void,
  ) {
    super(app);
    this.modalTitle = title;
    this.message = message;
    this.confirmLabel = confirmLabel;
    this.onConfirm = onConfirm;
    this.onCancel = onCancel;
  }

  onOpen(): void {
    this.titleEl.setText(this.modalTitle);
    this.modalEl.addClass("evolucion-bed-modal");
    this.contentEl.createEl("p", { cls: "evolucion-confirm-text", text: this.message });
    const row = this.contentEl.createDiv({ cls: "evolucion-bed-modal-actions" });
    const confirm = row.createEl("button", { cls: "mod-warning", text: this.confirmLabel });
    const cancel = row.createEl("button", { text: "Cancelar" });
    confirm.addEventListener("click", () => {
      this.confirmed = true;
      this.close();
      this.onConfirm();
    });
    cancel.addEventListener("click", () => this.close());
    cancel.focus();
  }

  onClose(): void {
    const cancelled = !this.confirmed;
    this.contentEl.empty();
    if (cancelled) this.onCancel?.();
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
  private onApply?: (text: string) => void;
  private area?: HTMLTextAreaElement;

  constructor(app: App, text: string, onApply?: (text: string) => void) {
    super(app);
    this.text = text;
    this.onApply = onApply;
  }

  onOpen(): void {
    this.titleEl.setText("Texto plano editable");
    this.modalEl.addClass("evolucion-plain-modal");
    const body = this.contentEl.createDiv({ cls: "evolucion-plain-modal-body" });
    const area = body.createEl("textarea", {
      cls: "evolucion-plain-modal-text",
      attr: { spellcheck: "false", "aria-label": "Texto plano completo editable" },
    });
    area.value = this.text;
    this.area = area;
    body.createDiv({
      cls: "evolucion-plain-modal-hint",
      text: "Podés editar acá: al cerrar se actualizan las columnas.",
    });
    const row = body.createDiv({ cls: "evolucion-plain-modal-actions" });
    const copyBtn = row.createEl("button", {
      cls: "mod-cta",
      text: "Copiar todo",
    });
    const shareBtn = row.createEl("button", { text: "Compartir" });
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      shareBtn.addClass("evolucion-hidden");
    }
    shareBtn.addEventListener("click", () => {
      void shareTextNative(area.value, "Evolución").then((ok) => {
        if (!ok) new Notice("No se pudo abrir el menú de compartir.", 4000);
      });
    });
    copyBtn.addEventListener("click", () => {
      void (async () => {
        const ok = await copyText(area.value);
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
    const next = this.area?.value ?? this.text;
    this.area = undefined;
    this.contentEl.empty();
    if (next !== this.text) this.onApply?.(next);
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

  constructor(app: App, text: string) {
    super(app);
    this.text = text;
  }

  onOpen(): void {
    this.titleEl.setText("Exportar todas las camas");
    this.modalEl.addClass("evolucion-export-modal");
    const body = this.contentEl.createDiv({ cls: "evolucion-export-body" });
    body.createDiv({
      cls: "evolucion-export-sub",
      text: "Todas las camas con evolución procesada, una debajo de la otra. Copiá todo, compartí o mandá por WhatsApp.",
    });
    const area = body.createEl("textarea", {
      cls: "evolucion-export-text",
      attr: { spellcheck: "false", "aria-label": "Todas las camas" },
    });
    area.value = this.text;
    area.readOnly = true;

    const actions = body.createDiv({ cls: "evolucion-export-actions" });
    const copyBtn = actions.createEl("button", { cls: "mod-cta", text: "Copiar todo" });
    const waBtn = actions.createEl("button", {
      cls: "evolucion-wa-btn",
      attr: { type: "button", title: "Compartir todas las camas por WhatsApp" },
    });
    waBtn.appendChild(whatsappIconSvg());
    waBtn.createSpan({ text: "WhatsApp" });
    const shareBtn = actions.createEl("button", { text: "Compartir" });
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      shareBtn.addClass("evolucion-hidden");
    }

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

    waBtn.addEventListener("click", () => {
      void (async () => {
        const text = whatsAppDashes(this.text.trim());
        if (!text) return;
        if (text.length > WHATSAPP_TEXT_LIMIT) {
          if (await shareTextNative(text, "Evoluciones")) return;
          const copied = await copyText(text);
          new Notice(longTextNotice(copied), 7000);
          return;
        }
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
      })();
    });

    shareBtn.addEventListener("click", () => {
      void (async () => {
        try {
          await navigator.share({ title: "Evoluciones", text: this.text });
        } catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            new Notice("No se pudo abrir el menú de compartir.", 4000);
          }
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
  private shellEl!: HTMLElement;
  private keyBannerEl!: HTMLElement;
  private inputEl!: HTMLTextAreaElement;
  private processBtn!: HTMLButtonElement;
  private shortenBtn!: HTMLButtonElement;
  private attachBtn!: HTMLButtonElement;
  private pasteBtn!: HTMLButtonElement;
  private limitsToggleBtn!: HTMLButtonElement;
  private limitsPanel!: HTMLElement;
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
  private plainShareBtn!: HTMLButtonElement;
  private patientEl!: HTMLInputElement;
  private checklistEl!: HTMLElement;
  private emptyStateEl!: HTMLElement;
  private rawDetailsEl!: HTMLDetailsElement;
  private rawPreEl!: HTMLElement;
  private boxes = new Map<ColumnKey, ColumnBox>();
  private images: PendingImage[] = [];
  private busy = false;
  private draftTimer: number | null = null;
  private noteSyncTimer: number | null = null;
  private beds: BedRecord[] = [];
  private activeBedId = "";
  private bedsTabsEl!: HTMLElement;
  private bedsEl!: HTMLElement;
  private bedMenuBtn!: HTMLButtonElement;
  private roundMenuBtn!: HTMLButtonElement;
  private exportAllBtn!: HTMLButtonElement;
  private handoffToolbarBtn!: HTMLButtonElement;
  private processAllBtn!: HTMLButtonElement;
  private progressEl!: HTMLElement;
  private progressBarEl!: HTMLElement;
  private waBtn!: HTMLButtonElement;
  private mailBtn!: HTMLButtonElement;
  private navBtns = new Map<NavTab, HTMLButtonElement>();
  private quickModelBtn!: HTMLButtonElement;
  private quickTemplateBtn!: HTMLButtonElement;
  private quickHandoffBtn!: HTMLButtonElement;
  private quickMetaEl!: HTMLElement;
  private mobileModelBtn!: HTMLButtonElement;
  private mobileTemplateBtn!: HTMLButtonElement;
  private tokenChipEl!: HTMLElement;
  private reviewChipEl!: HTMLButtonElement;
  private reviewChipTextEl!: HTMLElement;
  private reviewBodyEl!: HTMLElement;
  private reviewOpen = false;
  private plainEditTimer: number | null = null;
  private skipPlainSync = false;
  private barHandoffBtn!: HTMLButtonElement;
  private barPasteBtn!: HTMLButtonElement;
  private barAttachBtn!: HTMLButtonElement;
  private barProcessBtn!: HTMLButtonElement;
  private barShortenBtn!: HTMLButtonElement;
  private barCopyBtn!: HTMLButtonElement;
  private barShareBtn!: HTMLButtonElement;
  private stopBtns: HTMLButtonElement[] = [];
  private stage: Stage = "cargar";
  private resultTab: ResultTab = "evolucion";
  private copiedKeys = new Set<ColumnKey>();
  private bedsWithImages = new Set<string>();
  private pendingIds = new Set<string>();
  private queueRunning = false;
  private stopRequested = false;
  private ready: Promise<void> = Promise.resolve();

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
    this.stopBtns = [];
    this.navBtns.clear();
    this.reviewOpen = false;
    this.copiedKeys.clear();
    this.pendingIds.clear();

    const root = this.contentEl;
    root.empty();
    root.addClass("evolucion-root");
    const shell = root.createDiv({ cls: "evolucion-shell" });
    this.shellEl = shell;

    const nativeActions = [
      this.addAction("layout-template", "Plantilla de esta cama", (event) =>
        this.openTemplateMenu(event, true),
      ),
      this.addAction("more-horizontal", "Ronda", (event) => this.openRoundMenu(event)),
      this.addAction("settings", "Ajustes de Evolución AI", () => this.plugin.openSettings()),
    ];
    for (const action of nativeActions) action?.addClass("evolucion-native-action");

    this.buildKeyBanner(shell);
    const topbar = shell.createDiv({ cls: "evolucion-topbar" });
    this.buildBedsBar(topbar);
    this.buildNav(topbar);
    this.buildQuickBar(shell);
    const feedback = shell.createDiv({ cls: "evolucion-feedback" });
    this.statusEl = feedback.createDiv({ cls: "evolucion-status" });
    this.progressEl = feedback.createDiv({ cls: "evolucion-progress evolucion-hidden" });
    this.progressBarEl = this.progressEl.createDiv({ cls: "evolucion-progress-bar" });
    const stopInline = feedback.createEl("button", {
      cls: "evolucion-stop-btn evolucion-hidden",
      text: "Detener",
      attr: { type: "button", title: "Detener la cola al terminar la cama actual" },
    });
    this.stopBtns.push(stopInline);
    this.registerDomEvent(stopInline, "click", () => this.requestStopAll());
    this.savedEl = feedback.createDiv({ cls: "evolucion-saved" });
    this.rawDetailsEl = feedback.createEl("details", {
      cls: "evolucion-raw evolucion-hidden",
    });
    this.rawDetailsEl.createEl("summary", {
      text: "Respuesta original del modelo",
    });
    this.rawPreEl = this.rawDetailsEl.createEl("pre", { cls: "evolucion-raw-pre" });

    const inputWrap = shell.createDiv({ cls: "evolucion-input-wrap" });

    const intro = inputWrap.createDiv({ cls: "evolucion-intro" });
    intro.createDiv({ cls: "evolucion-heading", text: "PEGAR TODAS LAS EVOLUCIONES" });
    intro.createDiv({
      cls: "evolucion-sub",
      text: "Pega acá todo lo de días anteriores —diagnóstico, evolución y plan, de uno o más días—. Desordenado está bien.",
    });

    const patientRow = inputWrap.createDiv({ cls: "evolucion-patient" });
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

    const mobileContext = inputWrap.createDiv({ cls: "evolucion-mobile-context" });
    this.mobileModelBtn = mobileContext.createEl("button", {
      cls: "evolucion-mobile-context-btn",
      attr: { type: "button", title: "Cambiar modelo de IA" },
    });
    this.mobileTemplateBtn = mobileContext.createEl("button", {
      cls: "evolucion-mobile-context-btn",
      attr: { type: "button", title: "Cambiar plantilla clínica" },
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
    this.pasteBtn = toolbar.createEl("button", { text: "+ Pegar" });
    this.pasteBtn.setAttribute("title", "Pegar el portapapeles al final del texto");
    this.attachBtn = toolbar.createEl("button", { text: "Adjuntar fotos" });
    this.shortenBtn = toolbar.createEl("button", { text: "Acortar" });
    this.processAllBtn = toolbar.createEl("button", { text: "Procesar todas" });
    this.processAllBtn.setAttribute("title", "Procesar en cola las camas pendientes");
    this.exportAllBtn = toolbar.createEl("button", { text: "Exportar todo" });
    this.exportAllBtn.setAttribute("title", "Ver, copiar o guardar como .md todas las camas");
    this.handoffToolbarBtn = toolbar.createEl("button", { text: "Entrega de guardia" });
    this.handoffToolbarBtn.setAttribute(
      "title",
      "Abrir la entrega de guardia (resumen de todas las camas)",
    );
    this.limitsToggleBtn = toolbar.createEl("button", { text: "Límites de texto" });
    this.limitsToggleBtn.setAttribute("aria-expanded", "false");

    this.fileInputEl = toolbar.createEl("input", {
      cls: "evolucion-visually-hidden",
      attr: { type: "file", accept: "image/*" },
    });
    this.fileInputEl.multiple = true;

    this.buildLimitsPanel(inputWrap);

    this.thumbsEl = inputWrap.createDiv({ cls: "evolucion-thumbs" });
    this.tokenChipEl = inputWrap.createDiv({ cls: "evolucion-token-chip" });

    const output = shell.createDiv({ cls: "evolucion-output" });
    this.emptyStateEl = output.createDiv({ cls: "evolucion-empty-state" });
    this.emptyStateEl.createDiv({
      cls: "evolucion-empty-title",
      text: "Todavía no procesaste esta cama",
    });
    this.emptyStateEl.createDiv({
      cls: "evolucion-empty-sub",
      text: "Cargá el texto o las fotos y tocá Procesar; o volvé a Datos para completarlos.",
    });
    const emptyActions = this.emptyStateEl.createDiv({ cls: "evolucion-empty-actions" });
    const emptyProcess = emptyActions.createEl("button", {
      cls: "mod-cta",
      text: "Procesar ahora",
      attr: { type: "button" },
    });
    const emptyData = emptyActions.createEl("button", {
      text: "Ir a Datos",
      attr: { type: "button" },
    });
    this.registerDomEvent(emptyProcess, "click", () => {
      void this.process();
    });
    this.registerDomEvent(emptyData, "click", () => this.setStage("cargar"));

    const results = output.createDiv({ cls: "evolucion-results" });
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

      this.boxes.set(spec.key, { colEl: col, titleEl, counterEl, textEl, copyBtn });
      this.registerDomEvent(copyBtn, "click", () => {
        void this.copyColumn(spec.key);
      });
      this.registerDomEvent(textEl, "input", () => {
        this.markCopied(spec.key, false);
        this.updateCounter(spec.key);
        this.scheduleDraftSave();
      });
      this.updateCounter(spec.key);
    }

    this.checklistEl = output.createDiv({ cls: "evolucion-checklist evolucion-hidden" });
    this.reviewChipEl = this.checklistEl.createEl("button", {
      cls: "evolucion-review-chip",
      attr: { type: "button", "aria-expanded": "false" },
    });
    this.reviewChipTextEl = this.reviewChipEl.createSpan({ cls: "evolucion-review-text" });
    this.reviewChipEl.createSpan({ cls: "evolucion-review-caret", text: "▾" });
    this.reviewBodyEl = this.checklistEl.createDiv({
      cls: "evolucion-review-body evolucion-hidden",
    });
    this.registerDomEvent(this.reviewChipEl, "click", () => {
      this.reviewOpen = !this.reviewOpen;
      this.applyReviewOpen();
    });

    const plain = output.createDiv({ cls: "evolucion-plain" });
    const plainHead = plain.createDiv({ cls: "evolucion-plain-head" });
    const plainActions = plainHead.createDiv({ cls: "evolucion-plain-actions" });
    this.plainCopyBtn = plainActions.createEl("button", {
      cls: "evolucion-copy evolucion-plain-copy-all",
      text: "Copiar todo",
      attr: { type: "button" },
    });
    this.plainShareBtn = plainActions.createEl("button", {
      cls: "evolucion-copy evolucion-icon-action",
      attr: {
        type: "button",
        title: "Compartir con las apps del teléfono",
        "aria-label": "Compartir",
      },
    });
    setIcon(this.plainShareBtn, "share-2");
    this.plainExpandBtn = plainActions.createEl("button", {
      cls: "evolucion-copy evolucion-icon-action",
      attr: {
        type: "button",
        title: "Ver el texto plano completo",
        "aria-label": "Ver el texto plano completo",
      },
    });
    setIcon(this.plainExpandBtn, "maximize-2");
    this.waBtn = plainActions.createEl("button", {
      cls: "evolucion-copy evolucion-icon-action",
      attr: {
        type: "button",
        title: "Compartir por WhatsApp",
        "aria-label": "Compartir por WhatsApp",
      },
    });
    this.waBtn.appendChild(whatsappIconSvg());
    this.mailBtn = plainActions.createEl("button", {
      cls: "evolucion-copy evolucion-icon-action",
      attr: {
        type: "button",
        title: "Compartir por correo",
        "aria-label": "Compartir por correo",
      },
    });
    setIcon(this.mailBtn, "mail");

    this.plainTextEl = plain.createEl("textarea", {
      cls: "evolucion-plain-text",
      attr: {
        placeholder: "Acá aparece el texto plano; podés editarlo y se actualizan las columnas…",
        spellcheck: "false",
        "aria-label": "Texto plano editable",
      },
    });

    this.buildMobileBar(shell);

    this.registerDomEvent(this.patientEl, "input", () => {
      this.updatePlainText();
      this.updateActiveChipLabel();
      this.scheduleDraftSave();
    });
    this.registerDomEvent(this.inputEl, "input", () => {
      this.updateActiveChipLabel();
      this.updateTokenChip();
      this.scheduleDraftSave();
    });
    this.registerDomEvent(this.plainCopyBtn, "click", () => {
      void this.copyPlain();
    });
    this.registerDomEvent(this.plainShareBtn, "click", () => {
      void this.sharePlain();
    });
    this.registerDomEvent(this.plainTextEl, "input", () => {
      this.schedulePlainSync();
    });
    this.registerDomEvent(this.plainTextEl, "blur", () => {
      if (this.plainEditTimer !== null) {
        window.clearTimeout(this.plainEditTimer);
        this.plainEditTimer = null;
      }
      this.syncPlainToColumns();
      this.updatePlainText();
    });
    this.registerDomEvent(this.plainExpandBtn, "click", () => {
      new PlainTextModal(this.app, this.buildPlainText(), (text) => {
        this.plainTextEl.value = text;
        this.syncPlainToColumns();
        this.updatePlainText();
      }).open();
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
    this.registerDomEvent(this.pasteBtn, "click", () => {
      void this.pasteFromClipboard();
    });
    this.registerDomEvent(this.attachBtn, "click", () => {
      this.fileInputEl.click();
    });
    this.registerDomEvent(this.shortenBtn, "click", () => {
      void this.shortenOverLimit();
    });
    this.registerDomEvent(this.processAllBtn, "click", () => {
      void this.processAll("pending");
    });
    this.registerDomEvent(this.exportAllBtn, "click", () => {
      void this.openExportAll();
    });
    this.registerDomEvent(this.handoffToolbarBtn, "click", () => {
      void this.plugin.activateHandoffView();
    });
    this.registerDomEvent(this.mobileModelBtn, "click", (event) => this.openModelMenu(event));
    this.registerDomEvent(this.mobileTemplateBtn, "click", (event) =>
      this.openTemplateMenu(event, true),
    );
    this.registerDomEvent(this.fileInputEl, "change", () => {
      void this.onFilesPicked();
    });

    this.setStage("cargar");
    this.setResultTab("evolucion");
    this.applyShareVisibility();
    this.updateQuickBar();
    this.updateTokenChip();

    this.ready = this.initBeds();
    await this.ready;
  }

  async onClose(): Promise<void> {
    if (this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    if (this.noteSyncTimer !== null) {
      window.clearTimeout(this.noteSyncTimer);
      this.noteSyncTimer = null;
    }
    if (this.plainEditTimer !== null) {
      window.clearTimeout(this.plainEditTimer);
      this.plainEditTimer = null;
    }
    if (this.inputEl) this.persistDraft();
    this.plugin.removeViewInstance(this);
  }

  async setInput(text: string): Promise<void> {
    await this.ready;
    this.inputEl.value = text;
    this.updateActiveChipLabel();
    this.setStage("cargar");
    this.scheduleDraftSave();
  }

  async flushNow(): Promise<void> {
    if (this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    await this.flushActiveBed();
  }

  async openBed(id: string): Promise<void> {
    await this.ready;
    if (this.busy) return;
    if (!this.beds.some((bed) => bed.id === id)) return;
    if (this.activeBedId !== id) await this.selectBed(id);
    const bed = this.activeBed();
    if (bed && COLUMN_KEYS.some((key) => (bed.columns[key] ?? "").trim().length > 0)) {
      this.setResultTab("evolucion");
      this.setStage("resultado");
    } else {
      this.setStage("cargar");
    }
  }

  /* ---------- Construcción de la interfaz ---------- */

  private buildKeyBanner(parent: HTMLElement): void {
    const banner = parent.createDiv({ cls: "evolucion-key-banner evolucion-hidden" });
    this.keyBannerEl = banner;
    banner.createDiv({
      cls: "evolucion-key-text",
      text: "Falta configurar la API key para procesar.",
    });
    const btn = banner.createEl("button", {
      cls: "evolucion-key-btn",
      text: "Configurar API key",
      attr: { type: "button" },
    });
    this.registerDomEvent(btn, "click", () => this.plugin.openSettings());
    this.updateKeyBanner();
  }

  private buildBedsBar(root: HTMLElement): void {
    const bar = root.createDiv({ cls: "evolucion-beds" });
    this.bedsEl = bar;
    this.bedsTabsEl = bar.createDiv({
      cls: "evolucion-beds-tabs",
      attr: { role: "tablist", "aria-label": "Camas" },
    });
    const actions = bar.createDiv({ cls: "evolucion-beds-actions" });
    this.bedMenuBtn = actions.createEl("button", {
      cls: "evolucion-icon-btn evolucion-bed-menu-btn",
      text: "Cama ▾",
      attr: {
        type: "button",
        title: "Menú de la cama: plantilla, renombrar, mover, nuevo día, limpiar, borrar",
        "aria-label": "Menú de la cama",
      },
    });
    this.roundMenuBtn = actions.createEl("button", {
      cls: "evolucion-icon-btn evolucion-round-btn",
      text: "Ronda ▾",
      attr: {
        type: "button",
        title: "Menú de la ronda: plantilla, modelo, procesar pendientes, exportar, límites, ajustes",
        "aria-label": "Menú de la ronda",
      },
    });
    this.registerDomEvent(this.bedMenuBtn, "click", (event) => this.openBedMenu(event));
    this.registerDomEvent(this.roundMenuBtn, "click", (event) => this.openRoundMenu(event));
  }

  private buildNav(parent: HTMLElement): void {
    const nav = parent.createDiv({
      cls: "evolucion-nav",
      attr: { role: "tablist", "aria-label": "Navegación de Evolución AI" },
    });
    const items: Array<[NavTab, string, string]> = [
      ["entrada", "Datos", "Carga de datos: pegar notas y fotos"],
      ["diagnostico", "DX", "Diagnóstico"],
      ["evolucion", "EVO", "Evolución"],
      ["plan", "PLAN", "Plan"],
      ["todo", "Enviar", "Para revisar y texto plano"],
    ];
    for (const [id, label, title] of items) {
      const btn = nav.createEl("button", {
        cls: "evolucion-nav-btn",
        attr: { type: "button", role: "tab", title, "aria-label": title, "data-nav": id },
      });
      btn.createSpan({ cls: "evolucion-nav-label", text: label });
      if (id !== "entrada") btn.createSpan({ cls: "evolucion-tab-dot" });
      this.registerDomEvent(btn, "click", () => this.onNavClick(id));
      this.navBtns.set(id, btn);
    }
  }

  private buildQuickBar(parent: HTMLElement): void {
    const bar = parent.createDiv({ cls: "evolucion-quickbar" });
    this.quickModelBtn = bar.createEl("button", {
      cls: "evolucion-quick-btn",
      attr: { type: "button", title: "Cambiar modelo de IA" },
    });
    this.quickTemplateBtn = bar.createEl("button", {
      cls: "evolucion-quick-btn",
      attr: { type: "button", title: "Cambiar plantilla clínica" },
    });
    this.quickHandoffBtn = bar.createEl("button", {
      cls: "evolucion-quick-btn",
      text: "Entrega de guardia ↗",
      attr: {
        type: "button",
        title: "Abrir la entrega de guardia (resumen de todas las camas)",
      },
    });
    this.quickMetaEl = bar.createSpan({ cls: "evolucion-quick-meta" });
    this.registerDomEvent(this.quickModelBtn, "click", (event) => this.openModelMenu(event));
    this.registerDomEvent(this.quickTemplateBtn, "click", (event) =>
      this.openTemplateMenu(event, true),
    );
    this.registerDomEvent(this.quickHandoffBtn, "click", () => {
      void this.plugin.activateHandoffView();
    });
  }

  private buildMobileBar(parent: HTMLElement): void {
    const bar = parent.createDiv({
      cls: "evolucion-mobile-bar",
      attr: { role: "toolbar", "aria-label": "Acciones" },
    });
    const cargar = bar.createDiv({ cls: "evolucion-bar-group evolucion-bar-cargar" });
    this.barPasteBtn = cargar.createEl("button", {
      cls: "evolucion-bar-btn",
      text: "+ Pegar",
      attr: { type: "button" },
    });
    this.barAttachBtn = cargar.createEl("button", {
      cls: "evolucion-bar-btn",
      text: "Fotos",
      attr: { type: "button", title: "Adjuntar fotos de estudios" },
    });
    this.barProcessBtn = cargar.createEl("button", {
      cls: "evolucion-bar-btn mod-cta",
      text: "Procesar",
      attr: { type: "button" },
    });
    const resultado = bar.createDiv({ cls: "evolucion-bar-group evolucion-bar-resultado" });
    this.barShortenBtn = resultado.createEl("button", {
      cls: "evolucion-bar-btn",
      text: "Acortar",
      attr: { type: "button" },
    });
    this.barCopyBtn = resultado.createEl("button", {
      cls: "evolucion-bar-btn mod-cta",
      text: "Copiar",
      attr: { type: "button" },
    });
    this.barShareBtn = resultado.createEl("button", {
      cls: "evolucion-bar-btn",
      text: "Compartir",
      attr: { type: "button" },
    });
    this.barHandoffBtn = bar.createEl("button", {
      cls: "evolucion-bar-btn evolucion-bar-handoff",
      text: "Entrega",
      attr: {
        type: "button",
        title: "Abrir la entrega de guardia (resumen de todas las camas)",
        "aria-label": "Entrega de guardia",
      },
    });
    this.registerDomEvent(this.barHandoffBtn, "click", () => {
      void this.plugin.activateHandoffView();
    });
    const stop = bar.createEl("button", {
      cls: "evolucion-bar-btn evolucion-stop-btn evolucion-hidden",
      text: "Detener",
      attr: { type: "button" },
    });
    this.stopBtns.push(stop);
    this.registerDomEvent(stop, "click", () => this.requestStopAll());

    this.registerDomEvent(this.barPasteBtn, "click", () => {
      void this.pasteFromClipboard();
    });
    this.registerDomEvent(this.barAttachBtn, "click", () => {
      this.fileInputEl.click();
    });
    this.registerDomEvent(this.barProcessBtn, "click", () => {
      void this.process();
    });
    this.registerDomEvent(this.barCopyBtn, "click", () => {
      void this.copyActiveColumnOrPlain();
    });
    this.registerDomEvent(this.barShareBtn, "click", () => {
      void this.sharePlain();
    });
    this.registerDomEvent(this.barShortenBtn, "click", () => {
      void this.shortenOverLimit();
    });
  }

  private applyShareVisibility(): void {
    const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
    this.plainShareBtn?.classList.toggle("evolucion-hidden", !canShare);
    this.barShareBtn?.classList.toggle("evolucion-hidden", !canShare);
  }

  /* ---------- Menús ---------- */

  private showMenu(event: MouseEvent, build: (menu: Menu) => void): void {
    const menu = new Menu();
    build(menu);
    if (event.clientX || event.clientY) {
      menu.showAtMouseEvent(event);
      return;
    }
    const rect = (event.currentTarget as HTMLElement | null)?.getBoundingClientRect();
    menu.showAtPosition({ x: rect ? rect.left : 0, y: rect ? rect.bottom + 4 : 0 });
  }

  private openBedMenu(event: MouseEvent): void {
    const bed = this.activeBed();
    if (!bed) return;
    const index = this.beds.findIndex((item) => item.id === bed.id);
    this.showMenu(event, (menu) => {
      menu.addItem((item) =>
        item
          .setTitle("Renombrar cama")
          .setIcon("pencil")
          .setDisabled(this.busy)
          .onClick(() => this.openRenameBed()),
      );
      menu.addItem((item) =>
        item
          .setTitle("Plantilla de esta cama…")
          .setIcon("layout-template")
          .onClick((evt) => this.openTemplateMenu(evt as MouseEvent, true)),
      );
      menu.addItem((item) =>
        item
          .setTitle("Mover a la izquierda")
          .setIcon("arrow-left")
          .setDisabled(this.busy || index <= 0)
          .onClick(() => this.moveBed(-1)),
      );
      menu.addItem((item) =>
        item
          .setTitle("Mover a la derecha")
          .setIcon("arrow-right")
          .setDisabled(this.busy || index < 0 || index >= this.beds.length - 1)
          .onClick(() => this.moveBed(1)),
      );
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle("Nuevo día")
          .setIcon("sunrise")
          .setDisabled(this.busy)
          .onClick(() => this.startNewDay()),
      );
      menu.addItem((item) =>
        item
          .setTitle("Limpiar cama")
          .setIcon("eraser")
          .setDisabled(this.busy)
          .onClick(() => this.requestClearBed()),
      );
      menu.addItem((item) =>
        item
          .setTitle("Borrar cama")
          .setIcon("trash")
          .setDisabled(this.busy)
          .onClick(() => this.requestDeleteBed()),
      );
    });
  }

  private openRoundMenu(event: MouseEvent): void {
    this.showMenu(event, (menu) => {
      menu.addItem((item) =>
        item
          .setTitle("Entrega de guardia")
          .setIcon("clipboard-list")
          .onClick(() => {
            void this.plugin.activateHandoffView();
          }),
      );
      menu.addItem((item) =>
        item
          .setTitle("Plantilla clínica…")
          .setIcon("layout-template")
          .onClick((evt) => this.openTemplateMenu(evt as MouseEvent, false)),
      );
      menu.addItem((item) =>
        item
          .setTitle("Modelo de IA…")
          .setIcon("cpu")
          .onClick((evt) => this.openModelMenu(evt as MouseEvent)),
      );
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle("Procesar pendientes")
          .setIcon("play")
          .setDisabled(this.busy)
          .onClick(() => {
            void this.processAll("pending");
          }),
      );
      menu.addItem((item) =>
        item
          .setTitle("Procesar todas de nuevo")
          .setIcon("refresh-cw")
          .setDisabled(this.busy)
          .onClick(() => {
            void this.processAll("all");
          }),
      );
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle("Exportar todo")
          .setIcon("file-output")
          .setDisabled(this.busy)
          .onClick(() => {
            void this.openExportAll();
          }),
      );
      menu.addItem((item) =>
        item
          .setTitle("Límites de texto")
          .setIcon("sliders-horizontal")
          .onClick(() => this.openLimitsFromMenu()),
      );
      menu.addItem((item) =>
        item
          .setTitle("Nuevo día en esta cama")
          .setIcon("sunrise")
          .setDisabled(this.busy)
          .onClick(() => this.startNewDay()),
      );
      menu.addSeparator();
      if (this.needsKey()) {
        menu.addItem((item) =>
          item
            .setTitle("Configurar API key")
            .setIcon("key")
            .onClick(() => this.plugin.openSettings()),
        );
      }
      menu.addItem((item) =>
        item
          .setTitle("Ajustes del plugin")
          .setIcon("settings")
          .onClick(() => this.plugin.openSettings()),
      );
    });
  }

  private openModelMenu(event: MouseEvent): void {
    const settings = this.plugin.settings;
    const provider = this.providerId();
    const cache = settings.modelCache;
    const fromCache = cache && cache.providerId === provider ? cache.models : [];
    const quick = QUICK_MODELS[provider] ?? [];
    const ids: string[] = [];
    for (const id of [settings.model, ...quick, ...fromCache.map((model) => model.id)]) {
      if (id && !ids.includes(id)) ids.push(id);
    }
    const info = this.currentModelInfo();
    this.showMenu(event, (menu) => {
      menu.addItem((item) =>
        item
          .setTitle(
            `Actual: ${settings.model}${info.contextWindow ? ` · ${formatTokenCount(info.contextWindow)} ctx` : ""}`,
          )
          .setDisabled(true),
      );
      menu.addSeparator();
      for (const id of ids.slice(0, 40)) {
        const model = fromCache.find((entry) => entry.id === id) ?? modelInfoFor(provider, id);
        const suffix = model.contextWindow
          ? ` · ${formatTokenCount(model.contextWindow)} ctx${model.vision ? " · 👁" : ""}`
          : model.vision
            ? " · 👁"
            : "";
        menu.addItem((item) =>
          item
            .setTitle(`${id}${suffix}`)
            .setChecked(id === settings.model)
            .onClick(async () => {
              settings.model = id;
              await this.plugin.saveSettings();
              this.updateQuickBar();
              this.updateTokenChip();
            }),
        );
      }
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle("Actualizar lista de modelos")
          .setIcon("refresh-cw")
          .onClick(() => {
            void this.refreshModelsQuick();
          }),
      );
      menu.addItem((item) =>
        item
          .setTitle("API, cuota y tokens…")
          .setIcon("key")
          .onClick(() => this.plugin.openSettings()),
      );
    });
  }

  private openTemplateMenu(event: MouseEvent, bedScoped = false): void {
    const settings = this.plugin.settings;
    const bed = this.activeBed();
    const activeId = bedScoped
      ? (bed?.templateId ?? settings.templateId)
      : settings.templateId;
    this.showMenu(event, (menu) => {
      menu.addItem((item) =>
        item
          .setTitle(bedScoped ? "Plantilla de esta cama" : "Plantilla clínica global")
          .setDisabled(true),
      );
      menu.addSeparator();
      if (bedScoped) {
        menu.addItem((item) =>
          item
            .setTitle(`Usar la global (${this.plugin.templateFor(settings.templateId).name})`)
            .setChecked(!bed?.templateId)
            .onClick(async () => {
              if (!bed) return;
              bed.templateId = undefined;
              await saveBed(bed);
              this.updateQuickBar();
              this.updateChecklist();
              new Notice(`Esta cama usa la plantilla global: ${this.plugin.templateFor().name}`);
            }),
        );
      }
      for (const template of this.plugin.templates) {
        menu.addItem((item) =>
          item
            .setTitle(`${template.name}${template.source === "vault" ? " (vault)" : ""}`)
            .setChecked(template.id === activeId)
            .onClick(async () => {
              if (bedScoped && bed) {
                bed.templateId = template.id;
                await saveBed(bed);
                new Notice(`Plantilla de ${bed.name}: ${template.name}`);
              } else {
                settings.templateId = template.id;
                await this.plugin.saveSettings();
              }
              this.updateQuickBar();
              this.updateChecklist();
            }),
        );
      }
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle("Administrar plantillas…")
          .setIcon("settings")
          .onClick(() => this.plugin.openSettings()),
      );
    });
  }

  private async refreshModelsQuick(): Promise<void> {
    const settings = this.plugin.settings;
    const provider = this.providerId();
    const notice = new Notice("Actualizando modelos…", 10_000);
    try {
      const models = await listModels({
        baseUrl: settings.baseUrl,
        apiKey: providerKeyFor(settings, provider),
      });
      settings.modelCache = {
        providerId: provider,
        fetchedAt: new Date().toISOString(),
        models: models.slice(0, 300),
      };
      await this.plugin.saveSettings();
      notice.hide();
      new Notice(`Modelos actualizados: ${models.length}.`, 4000);
      if (!models.some((model) => model.id === settings.model) && models.length) {
        // Keep the current model; the user can pick another from the menu.
      }
    } catch (error) {
      notice.hide();
      new Notice(error instanceof Error ? error.message : String(error), 8000);
    }
  }

  private providerId(): string {
    return providerIdFor(this.plugin.settings.baseUrl);
  }

  private activeTemplate(): ClinicalTemplate {
    const bed = this.activeBed();
    return this.plugin.templateFor(bed?.templateId ?? this.plugin.settings.templateId);
  }

  private updateQuickBar(): void {
    if (!this.quickModelBtn) return;
    const settings = this.plugin.settings;
    const template = this.activeTemplate();
    this.quickModelBtn.setText(`Modelo: ${settings.model || "—"} ▾`);
    this.quickTemplateBtn.setText(`Plantilla: ${template.name} ▾`);
    this.mobileModelBtn?.setText(`${settings.model || "—"} ▾`);
    this.mobileModelBtn?.setAttribute("aria-label", `Modelo de IA: ${settings.model || "—"}`);
    this.mobileTemplateBtn?.setText(`Plantilla: ${template.name} ▾`);
    this.mobileTemplateBtn?.setAttribute("aria-label", `Plantilla clínica: ${template.name}`);
    const today = new Date().toISOString().slice(0, 10);
    const usage = settings.usage[this.providerId()];
    const used = usage && usage.date === today ? usage.promptTokens + usage.completionTokens : 0;
    this.quickMetaEl.setText(used ? `Hoy: ${formatTokenCount(used)} tokens` : "");
  }

  private updateTokenChip(): void {
    if (!this.tokenChipEl || !this.inputEl) return;
    const text = this.inputEl.value;
    const images = this.images.length;
    const approx = estimateRequestTokens(text, images);
    if (!text.trim() && !images) {
      this.tokenChipEl.setText("");
      return;
    }
    const info = this.currentModelInfo();
    const ctx = info.contextWindow
      ? ` · ${((approx / info.contextWindow) * 100).toFixed(1).replace(".", ",")} % de ${formatTokenCount(info.contextWindow)}`
      : "";
    const warnings: string[] = [];
    if (info.contextWindow && approx > info.contextWindow * 0.8) {
      warnings.push("cerca del límite de contexto del modelo");
    }
    if (images > 0 && info.vision === false) {
      warnings.push("este modelo no lee fotos");
    }
    const warn = warnings.length ? ` · ⚠ ${warnings.join(" · ")}` : "";
    this.tokenChipEl.setText(`≈ ${formatTokenCount(approx)} tokens de entrada (estimado)${ctx}${warn}`);
  }

  /** Model info from the last "Actualizar modelos" cache (Ollama /api/show, OpenRouter, etc.), else curated. */
  private currentModelInfo(): ModelInfo {
    const settings = this.plugin.settings;
    const provider = this.providerId();
    const cache = settings.modelCache;
    if (cache && cache.providerId === provider) {
      const found = cache.models.find((model) => model.id === settings.model);
      if (found) return found;
    }
    return modelInfoFor(provider, settings.model);
  }

  private applyReviewOpen(): void {
    this.checklistEl?.classList.toggle("is-open", this.reviewOpen);
    this.reviewBodyEl?.classList.toggle("evolucion-hidden", !this.reviewOpen);
    this.reviewChipEl?.setAttribute("aria-expanded", this.reviewOpen ? "true" : "false");
  }

  private openLimitsFromMenu(): void {
    this.setStage("cargar");
    this.setLimitsOpen(true);
    this.limitsPanel?.scrollIntoView({ block: "nearest" });
  }

  /* ---------- Etapas y pestañas (móvil) ---------- */

  private setStage(stage: Stage): void {
    this.stage = stage;
    if (!this.shellEl) return;
    this.shellEl.dataset.stage = stage;
    this.syncNav();
    this.updateEmptyState();
  }

  private setResultTab(tab: ResultTab): void {
    this.resultTab = tab;
    if (!this.shellEl) return;
    this.shellEl.dataset.resultTab = tab;
    this.syncNav();
    this.updateEmptyState();
  }

  private updateEmptyState(): void {
    if (!this.shellEl) return;
    const hasColumns = COLUMN_KEYS.some(
      (key) => (this.boxes.get(key)?.textEl.value ?? "").trim().length > 0,
    );
    this.shellEl.classList.toggle(
      "is-result-empty",
      this.stage === "resultado" && !hasColumns,
    );
  }

  private syncNav(): void {
    const active: NavTab = this.stage === "cargar" ? "entrada" : this.resultTab;
    for (const [id, btn] of this.navBtns) {
      const on = id === active;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    }
  }

  private onNavClick(tab: NavTab): void {
    if (tab === "entrada") {
      this.setStage("cargar");
      return;
    }
    this.setResultTab(tab);
    this.setStage("resultado");
  }

  private setTabStatus(tab: ResultTab, status: ShareState): void {
    const btn = this.navBtns.get(tab);
    if (!btn) return;
    if (status) btn.dataset.status = status;
    else delete btn.dataset.status;
  }

  private needsKey(): boolean {
    const settings = this.plugin.settings;
    if (!settings.baseUrl.trim() || !settings.model.trim()) return true;
    if (isLocalEndpoint(settings.baseUrl)) return false;
    return !providerKeyFor(settings).trim();
  }

  private updateKeyBanner(): void {
    this.keyBannerEl?.classList.toggle("evolucion-hidden", !this.needsKey());
  }

  /* ---------- Camas ---------- */

  private renderBedTabs(): void {
    if (!this.bedsTabsEl) return;
    this.bedsTabsEl.empty();
    const specs = this.plugin.settings.columns;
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
      let status = bedStatus(bed, specs, this.bedsWithImages.has(bed.id));
      if (this.pendingIds.has(bed.id) && status !== "over") status = "pending";
      if (status !== "empty") chip.dataset.status = status;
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
    if (this.busy) return;
    this.beds = [];
    this.activeBedId = "";
    this.bedsWithImages = new Set();
    this.pendingIds = new Set();
    await this.initBeds();
    if (this.stage === "resultado") {
      const bed = this.activeBed();
      const hasColumns = bed
        ? COLUMN_KEYS.some((key) => (bed.columns[key] ?? "").trim().length > 0)
        : false;
      if (!hasColumns) this.setStage("cargar");
    }
  }

  private currentColumns(): Columns {
    return {
      diagnostico: this.boxes.get("diagnostico")?.textEl.value ?? "",
      evolucion: this.boxes.get("evolucion")?.textEl.value ?? "",
      plan: this.boxes.get("plan")?.textEl.value ?? "",
    };
  }

  private updateActiveChipLabel(): void {
    if (!this.bedsTabsEl) return;
    const bed = this.activeBed();
    if (!bed) return;
    const patient = this.patientEl?.value ?? bed.patient;
    const label = bedChipLabel({ name: bed.name, patient });
    const input = this.inputEl?.value ?? bed.input;
    const columns = this.currentColumns();
    const pending = isBedPending(
      { ...bed, patient, input, columns },
      this.images.map((image) => ({ id: image.id, date: image.date })),
    );
    if (pending) this.pendingIds.add(bed.id);
    else this.pendingIds.delete(bed.id);
    const status = bedStatus(
      { ...bed, patient, input, columns },
      this.plugin.settings.columns,
      this.bedsWithImages.has(bed.id),
    );
    const shownStatus = pending && status !== "over" ? "pending" : status;
    const chips = Array.from(
      this.bedsTabsEl.querySelectorAll<HTMLButtonElement>(".evolucion-bed"),
    );
    for (const chip of chips) {
      if (chip.dataset.bedId !== bed.id) continue;
      chip.setText(label);
      if (shownStatus === "empty") delete chip.dataset.status;
      else chip.dataset.status = shownStatus;
      return;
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
    this.bedsWithImages = new Set();
    this.pendingIds = new Set();
    for (const bed of this.beds) {
      const images = await loadBedImages(bed.id);
      if (images.length) this.bedsWithImages.add(bed.id);
      const hasColumns = COLUMN_KEYS.some(
        (key) => (bed.columns[key] ?? "").trim().length > 0,
      );
      if (hasColumns && !bed.processedSig) {
        bed.processedSig = processingSignature(bed.input, bed.patient, images);
        await saveBed(bed);
      }
      if (isBedPending(bed, images)) this.pendingIds.add(bed.id);
    }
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
      this.markCopied(key, false);
      this.updateCounter(key);
    }
    this.savedEl.empty();
    this.setStatus("");
    this.showRaw(null);
    const images = await loadBedImages(bedId);
    if (this.activeBedId !== bedId) return;
    if (images.length) this.bedsWithImages.add(bedId);
    else this.bedsWithImages.delete(bedId);
    this.images = images.map((image) => ({
      id: image.id,
      name: image.name,
      dataUrl: image.dataUrl,
      date: image.date,
    }));
    this.renderThumbs();
    this.updateActiveChipLabel();
    this.updateTokenChip();
    this.updateQuickBar();
    this.updateChecklist();
  }

  private readDomIntoBed(bed: BedRecord): void {
    bed.input = this.inputEl?.value ?? "";
    bed.patient = this.patientEl?.value ?? "";
    bed.columns = this.currentColumns();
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
    if (this.stage === "resultado") {
      const bed = this.activeBed();
      const hasColumns = bed
        ? COLUMN_KEYS.some((key) => (bed.columns[key] ?? "").trim().length > 0)
        : false;
      if (!hasColumns) this.setStage("cargar");
    }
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

  private requestDeleteBed(): void {
    if (this.busy) return;
    const bed = this.activeBed();
    if (!bed) return;
    if (this.beds.length <= 1) {
      new Notice("Tiene que quedar al menos una cama.");
      return;
    }
    const label = bedChipLabel({
      name: bed.name,
      patient: this.patientEl?.value ?? bed.patient,
    });
    new ConfirmModal(
      this.app,
      "Borrar cama",
      `Se borra ${label} con su borrador, columnas y fotos. Esta acción no se puede deshacer.`,
      "Borrar",
      () => {
        void this.deleteActiveBed();
      },
    ).open();
  }

  private async deleteActiveBed(): Promise<void> {
    if (this.busy) return;
    const bed = this.activeBed();
    if (!bed || this.beds.length <= 1) return;
    const index = this.beds.findIndex((item) => item.id === bed.id);
    this.beds = this.beds.filter((item) => item.id !== bed.id);
    this.bedsWithImages.delete(bed.id);
    this.pendingIds.delete(bed.id);
    await deleteBed(bed.id);
    const next = this.beds[Math.min(index, this.beds.length - 1)];
    this.activeBedId = next.id;
    this.rememberActiveBed();
    this.renderBedTabs();
    await this.loadActiveBed();
    new Notice(`Cama borrada: ${bed.name}`, 4000);
  }

  private requestClearBed(): void {
    if (this.busy) return;
    const bed = this.activeBed();
    if (!bed) return;
    const label = bedChipLabel({
      name: bed.name,
      patient: this.patientEl?.value ?? bed.patient,
    });
    new ConfirmModal(
      this.app,
      "Limpiar cama",
      `Se borran el texto, el paciente, las columnas y las fotos de ${label}.`,
      "Limpiar",
      () => {
        void this.clearActiveBed();
      },
    ).open();
  }

  private async clearActiveBed(): Promise<void> {
    if (this.busy) return;
    const bed = this.activeBed();
    if (!bed) return;
    if (this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    this.inputEl.value = "";
    this.patientEl.value = "";
    this.images = [];
    this.bedsWithImages.delete(bed.id);
    this.pendingIds.delete(bed.id);
    this.renderThumbs();
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      box.textEl.value = "";
      this.markCopied(key, false);
      this.updateCounter(key);
    }
    this.savedEl.empty();
    this.setStatus("");
    this.showRaw(null);
    bed.note = undefined;
    bed.processedSig = undefined;
    this.readDomIntoBed(bed);
    await saveBed(bed);
    await clearBedImages(bed.id);
    this.updateActiveChipLabel();
    this.updateTokenChip();
    this.updateChecklist();
    this.updateEmptyState();
    new Notice(`Cama limpia: ${bed.name}.`, 3500);
  }

  private startNewDay(): void {
    if (this.busy) return;
    const bed = this.activeBed();
    if (!bed) return;
    const base = buildNextDayInput(
      this.currentColumns(),
      this.plugin.settings.columns,
      formatDayLabel(new Date()),
    );
    if (!base) {
      new Notice("Todavía no hay evolución procesada para pasar como base.");
      return;
    }
    if (this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      box.textEl.value = "";
      this.markCopied(key, false);
      this.updateCounter(key);
    }
    this.images = [];
    this.bedsWithImages.delete(bed.id);
    this.pendingIds.delete(bed.id);
    this.renderThumbs();
    void clearBedImages(bed.id);
    this.inputEl.value = base;
    this.savedEl.empty();
    this.setStatus("");
    this.showRaw(null);
    bed.note = undefined;
    bed.processedSig = undefined;
    this.readDomIntoBed(bed);
    void saveBed(bed);
    this.updateActiveChipLabel();
    this.setStage("cargar");
    this.inputEl.focus();
    const end = base.length;
    try {
      this.inputEl.setSelectionRange(end, end);
    } catch {
      // ignore
    }
    this.inputEl.scrollTop = this.inputEl.scrollHeight;
    this.updateTokenChip();
    new Notice(
      "Nuevo día: la evolución anterior quedó como base en la entrada. Agregá solo las novedades de hoy.",
      6000,
    );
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
    new ExportAllModal(this.app, text).open();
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
      const bed = this.activeBed();
      if (bed) this.scheduleNoteSync(bed);
    }, 500);
  }

  private scheduleNoteSync(bed: BedRecord): void {
    if (!bed.note) return;
    if (this.noteSyncTimer !== null) window.clearTimeout(this.noteSyncTimer);
    this.noteSyncTimer = window.setTimeout(() => {
      this.noteSyncTimer = null;
      void this.plugin.syncBedNote(bed);
    }, 1200);
  }

  refreshFromSettings(): void {
    this.updateKeyBanner();
    if (!this.boxes.size) return;
    this.updateQuickBar();
    this.updateTokenChip();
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
    this.renderBedTabs();
    this.updateChecklist();
  }

  private setLimitsOpen(open: boolean): void {
    this.limitsPanel.classList.toggle("is-open", open);
    this.limitsToggleBtn.classList.toggle("is-active", open);
    this.limitsToggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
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
      this.setLimitsOpen(!this.limitsPanel.classList.contains("is-open"));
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
    let tabStatus: ShareState = "ok";

    if (!spec.limit || spec.limit <= 0) {
      counter.setText(`${status.count} ${unitLabel} · sin límite`);
      counter.addClass("is-ok");
    } else if (status.over > 0) {
      counter.setText(
        `${status.count} / ${spec.limit} ${unitLabel} · SOBRAN ${status.over}`,
      );
      counter.addClass("is-over");
      tabStatus = "over";
    } else {
      counter.setText(
        `${status.count} / ${spec.limit} ${unitLabel} · FALTAN ${status.remaining}`,
      );
      const warnThreshold = Math.max(1, Math.ceil(spec.limit * 0.1));
      const warn = status.remaining <= warnThreshold;
      counter.addClass(warn ? "is-warn" : "is-ok");
      tabStatus = warn ? "warn" : "ok";
    }
    const hasText = box.textEl.value.trim().length > 0;
    box.colEl.classList.toggle("is-over", hasText && tabStatus === "over");
    this.setTabStatus(key, hasText ? tabStatus : "");
    this.updatePlainText();
    this.updateChecklist();
    this.updateBarShorten();
    this.updateActiveChipLabel();
    this.updateEmptyState();
  }

  private updateBarShorten(): void {
    if (!this.barShortenBtn) return;
    const over = COLUMN_KEYS.some((key) => {
      const spec = this.spec(key);
      const box = this.boxes.get(key);
      if (!box || !spec.limit || spec.limit <= 0) return false;
      return limitStatus(box.textEl.value, spec.limit, spec.unit).over > 0;
    });
    this.barShortenBtn.classList.toggle("evolucion-hidden", !over);
  }

  private buildPlainText(): string {
    const parts: string[] = [];
    for (const spec of this.plugin.settings.columns) {
      const box = this.boxes.get(spec.key);
      const text = box?.textEl.value.trim().toUpperCase() ?? "";
      if (!text) continue;
      parts.push(`${spec.title.toUpperCase()}\n${text}`);
    }
    if (!parts.length) return "";
    const patient = this.patientEl?.value.trim().toUpperCase() ?? "";
    const body = parts.join("\n\n");
    return patient ? `PACIENTE: ${patient}\n\n${body}` : body;
  }

  private updatePlainText(): void {
    if (!this.plainTextEl || this.skipPlainSync) return;
    const text = this.buildPlainText();
    if (this.plainTextEl.value !== text) this.plainTextEl.value = text;
  }

  private schedulePlainSync(): void {
    if (this.plainEditTimer !== null) window.clearTimeout(this.plainEditTimer);
    this.plainEditTimer = window.setTimeout(() => {
      this.plainEditTimer = null;
      this.syncPlainToColumns();
    }, 200);
  }

  /** Applies edits made in the plain text back to the patient and the three columns. */
  private syncPlainToColumns(): void {
    if (!this.plainTextEl || !this.patientEl) return;
    const parsed = parsePlainText(this.plainTextEl.value, this.plugin.settings.columns);
    const keys = COLUMN_KEYS.filter((key) => parsed.columns[key] !== undefined);
    if (!keys.length && parsed.patient === undefined) return;
    if (parsed.patient !== undefined && this.patientEl.value !== parsed.patient) {
      this.patientEl.value = parsed.patient;
    }
    if (!keys.length) {
      this.updateActiveChipLabel();
      this.scheduleDraftSave();
      return;
    }
    this.skipPlainSync = true;
    try {
      for (const key of keys) {
        const box = this.boxes.get(key);
        if (!box) continue;
        const value = parsed.columns[key] ?? "";
        if (box.textEl.value !== value) {
          box.textEl.value = value;
          this.markCopied(key, false);
        }
        this.updateCounter(key);
      }
      this.updateChecklist();
      this.updateActiveChipLabel();
    } finally {
      this.skipPlainSync = false;
    }
    this.scheduleDraftSave();
    const bed = this.activeBed();
    if (bed) this.scheduleNoteSync(bed);
  }

  private updateChecklist(): void {
    if (!this.checklistEl || !this.reviewChipTextEl || !this.reviewBodyEl) return;
    const columns = this.currentColumns();
    const hasContent = Boolean(
      columns.diagnostico.trim() || columns.evolucion.trim() || columns.plan.trim(),
    );
    const template = this.activeTemplate();
    const warnings = hasContent
      ? checkCompleteness(columns, {
          systems: template.systems.map((system) => system.name),
          omitEmpty: template.omitEmpty,
        })
      : [];
    if (hasContent) {
      for (const warning of guardianWarnings(this.ungroundedNow())) {
        if (warnings.length >= 14) break;
        warnings.push(warning);
      }
    }

    this.reviewBodyEl.empty();
    this.checklistEl.removeClass("is-ok", "is-warn", "evolucion-hidden");

    if (!hasContent) {
      this.checklistEl.addClass("evolucion-hidden");
      this.setTabStatus("todo", "");
      return;
    }
    if (!warnings.length) {
      this.setTabStatus("todo", "ok");
      this.checklistEl.addClass("is-ok");
      this.reviewChipTextEl.setText("SIN OBSERVACIONES");
    } else {
      this.setTabStatus("todo", "warn");
      this.checklistEl.addClass("is-warn");
      this.reviewChipTextEl.setText(
        `${warnings.length} ${warnings.length === 1 ? "OBSERVACIÓN" : "OBSERVACIONES"}`,
      );
      const list = this.reviewBodyEl.createEl("ul", { cls: "evolucion-checklist-list" });
      for (const warning of warnings) list.createEl("li", { text: warning });
    }
    this.applyReviewOpen();
  }

  private markCopied(key: ColumnKey, copied: boolean): void {
    const box = this.boxes.get(key);
    if (!box) return;
    if (copied) {
      this.copiedKeys.add(key);
      box.copyBtn.setText("Copiado ✓");
      box.copyBtn.addClass("is-copied");
    } else {
      this.copiedKeys.delete(key);
      box.copyBtn.setText("Copiar");
      box.copyBtn.removeClass("is-copied");
    }
  }

  /** Data in the current columns that cannot be found in the pasted text (text-only runs). */
  private ungroundedNow(): GuardianViolation[] {
    if (!this.inputEl || this.images.length > 0) return [];
    const source = this.inputEl.value;
    if (!source.trim()) return [];
    return groundingViolations(this.currentColumns(), source, false);
  }

  private confirmIfUngrounded(actionLabel: string): Promise<boolean> {
    const warnings = guardianWarnings(this.ungroundedNow());
    if (!warnings.length) return Promise.resolve(true);
    const shown = warnings.slice(0, 4).join(" ");
    const more = warnings.length > 4 ? ` (y ${warnings.length - 4} más)` : "";
    return new Promise((resolve) => {
      new ConfirmModal(
        this.app,
        "Datos sin respaldo en el texto",
        `${shown}${more} ¿Querés ${actionLabel} igual?`,
        "Sí, continuar",
        () => resolve(true),
        () => resolve(false),
      ).open();
    });
  }

  private flashCopied(button: HTMLButtonElement, original: string): void {
    button.setText("¡Copiado!");
    button.addClass("is-copied");
    window.setTimeout(() => {
      button.setText(original);
      button.removeClass("is-copied");
    }, 1500);
  }

  private async copyActiveColumnOrPlain(): Promise<void> {
    if (this.resultTab === "todo") {
      await this.copyPlain();
      return;
    }
    await this.copyColumn(this.resultTab);
  }

  private async copyPlain(): Promise<void> {
    const text = this.buildPlainText();
    if (!text.trim()) {
      new Notice("No hay texto para copiar todavía.");
      return;
    }
    if (!(await this.confirmIfUngrounded("copiar el texto plano"))) return;
    const ok = await copyText(text);
    if (!ok) {
      new Notice(
        "No se pudo copiar automáticamente. Selecciona el texto y copialo a mano.",
        5000,
      );
      return;
    }
    this.flashCopied(this.plainCopyBtn, "Copiar todo");
    this.flashCopied(this.barCopyBtn, "Copiar");
    new Notice("Texto plano copiado.");
  }

  private shareTitle(): string {
    const bed = this.activeBed();
    const short = shortPatientName(this.patientEl?.value ?? "").toUpperCase();
    return [bed?.name, short].filter(Boolean).join(" — ") || "Evolución";
  }

  private async tryShare(text: string, title: string): Promise<boolean> {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
    try {
      await navigator.share({ title, text });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return true;
      return false;
    }
  }

  private async sharePlain(): Promise<void> {
    const text = this.buildPlainText();
    if (!text.trim()) {
      new Notice("No hay texto para compartir todavía.");
      return;
    }
    if (!(await this.confirmIfUngrounded("compartir"))) return;
    if (await this.tryShare(text, this.shareTitle())) return;
    const ok = await copyText(text);
    new Notice(
      ok
        ? "No se pudo abrir el menú de compartir; el texto quedó copiado."
        : "No se pudo abrir el menú de compartir.",
      5000,
    );
  }

  private openWhatsApp(): void {
    void (async () => {
      const raw = this.buildPlainText().trim();
      if (!raw) {
        new Notice("No hay texto para enviar todavía.");
        return;
      }
      if (!(await this.confirmIfUngrounded("enviar"))) return;
      const text = whatsAppDashes(raw);
      if (text.length > WHATSAPP_TEXT_LIMIT) {
        if (await this.tryShare(text, this.shareTitle())) return;
        const copied = await copyText(text);
        new Notice(longTextNotice(copied), 7000);
        return;
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    })();
  }

  private openMail(): void {
    void (async () => {
      const text = this.buildPlainText().trim();
      if (!text) {
        new Notice("No hay texto para enviar todavía.");
        return;
      }
      if (!(await this.confirmIfUngrounded("enviar"))) return;
      const url = `mailto:?subject=${encodeURIComponent(this.shareTitle())}&body=${encodeURIComponent(text)}`;
      window.open(url, "_blank");
    })();
  }

  private async pasteFromClipboard(): Promise<void> {
    if (this.busy) return;
    let text = "";
    try {
      if (!navigator.clipboard?.readText) throw new Error("no clipboard");
      text = await navigator.clipboard.readText();
    } catch {
      new Notice(
        "No se pudo leer el portapapeles. Mantené presionado en el cuadro y elegí Pegar.",
        5000,
      );
      this.inputEl.focus();
      return;
    }
    if (!text.trim()) {
      new Notice("El portapapeles está vacío.");
      return;
    }
    const current = this.inputEl.value.replace(/\s+$/, "");
    this.inputEl.value = current ? `${current}\n\n${text.trim()}` : text.trim();
    this.setStage("cargar");
    this.inputEl.focus();
    const end = this.inputEl.value.length;
    try {
      this.inputEl.setSelectionRange(end, end);
    } catch {
      // ignore
    }
    this.inputEl.scrollTop = this.inputEl.scrollHeight;
    this.updateActiveChipLabel();
    this.updateTokenChip();
    this.scheduleDraftSave();
    new Notice("Pegado.", 2500);
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.processBtn.disabled = busy;
    this.processAllBtn.disabled = busy;
    this.shortenBtn.disabled = busy;
    this.attachBtn.disabled = busy;
    this.exportAllBtn.disabled = busy;
    this.pasteBtn.disabled = busy;
    this.barPasteBtn.disabled = busy;
    this.barAttachBtn.disabled = busy;
    this.barProcessBtn.disabled = busy;
    this.barShortenBtn.disabled = busy;
    this.barCopyBtn.disabled = busy;
    this.barShareBtn.disabled = busy;
    this.barHandoffBtn.disabled = busy;
    this.handoffToolbarBtn.disabled = busy;
    this.quickHandoffBtn.disabled = busy;
    this.bedsEl?.classList.toggle("is-busy", busy);
    this.processBtn.setText(busy ? "Procesando…" : "Procesar");
    this.barProcessBtn.setText(busy ? "Procesando…" : "Procesar");
  }

  private setQueueRunning(running: boolean): void {
    this.queueRunning = running;
    for (const btn of this.stopBtns) btn.classList.toggle("evolucion-hidden", !running);
  }

  private requestStopAll(): void {
    if (!this.queueRunning) return;
    this.stopRequested = true;
    this.setStatus("Se detiene al terminar la cama actual…");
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
      this.markCopied(key, false);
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

  private renderThumbs(): void {
    this.thumbsEl.empty();
    const count = this.images.length;
    this.barAttachBtn?.setText(count ? `Fotos · ${count}` : "Fotos");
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
        if (!this.images.length) this.bedsWithImages.delete(this.activeBedId);
        this.renderThumbs();
        void deleteDraftImage(image.id);
        this.updateActiveChipLabel();
        this.updateTokenChip();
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
        this.updateActiveChipLabel();
      });
    }
  }

  private async onFilesPicked(): Promise<void> {
    const files = Array.from(this.fileInputEl.files ?? []);
    this.fileInputEl.value = "";
    if (!files.length) return;

    this.attachBtn.disabled = true;
    this.barAttachBtn.disabled = true;
    let added = 0;
    try {
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        if (this.images.length >= MAX_IMAGES) {
          new Notice(`Máximo ${MAX_IMAGES} imágenes por procesamiento.`, 5000);
          break;
        }
        this.setStatus(`Preparando foto ${index + 1}/${files.length}…`);
        try {
          const dataUrl = await compressImageFile(file);
          const image: PendingImage = {
            id: `${Date.now().toString(36).padStart(8, "0")}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name || "imagen",
            dataUrl,
            date: "",
          };
          this.images.push(image);
          this.bedsWithImages.add(this.activeBedId);
          void saveDraftImage(this.activeBedId, image);
          added++;
        } catch (error) {
          new Notice(
            `No se pudo leer ${file.name}: ${error instanceof Error ? error.message : String(error)}`,
            5000,
          );
        }
      }
    } finally {
      this.setStatus("");
      this.attachBtn.disabled = this.busy;
      this.barAttachBtn.disabled = this.busy;
    }
    if (added) {
      this.renderThumbs();
      this.updateActiveChipLabel();
      this.updateTokenChip();
    }
  }

  private rememberNote(bed: BedRecord, result: Awaited<ReturnType<EvolucionPlugin["runPipeline"]>>): void {
    if (!result.savedFile) return;
    bed.note = {
      path: result.savedFile.path,
      createdAt: new Date().toISOString(),
      model: this.plugin.settings.model,
      attachmentPaths: result.savedAttachments.map((file) => file.path),
    };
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
      const template = this.activeTemplate();
      const result = await this.plugin.runPipeline(
        text,
        this.images,
        this.patientEl.value.trim(),
        this.activeBed()?.name ?? "",
        template.id,
      );
      this.setColumns(result.columns);
      this.persistDraft();
      const bed = this.activeBed();
      if (bed) {
        this.rememberNote(bed, result);
        bed.processedSig = processingSignature(bed.input, bed.patient, this.images);
        this.pendingIds.delete(bed.id);
        void saveBed(bed);
      }
      this.setStatus("");
      if (result.savedFile) this.showSaved(result.savedFile);
      this.setStage("resultado");
      this.setResultTab("evolucion");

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
      if (result.guardians.removed.length) {
        const shown = result.guardians.removed.slice(0, 2).join("; ");
        const more = result.guardians.removed.length > 2 ? ` y ${result.guardians.removed.length - 2} más` : "";
        parts.push(`Guardianes quitaron datos sin respaldo: ${shown}${more}.`);
      }
      if (result.guardians.violations.length) {
        const shown = guardianWarnings(result.guardians.violations).slice(0, 2).join(" ");
        parts.push(`Quedan datos sin respaldo en el texto (revisalos antes de copiar): ${shown}`);
      }
      const review = result.guardians.violations.length > 0 || result.remainingOver.length > 0;
      new Notice(parts.join(" "), review ? 9000 : 5000);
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

  async processAll(mode: "pending" | "all" = "pending"): Promise<void> {
    if (this.busy) return;
    await this.flushActiveBed();

    const targets: Array<{ bed: BedRecord; images: DraftImage[] }> = [];
    for (const bed of this.beds) {
      const images = await loadBedImages(bed.id);
      const hasContent = Boolean(bed.input.trim()) || images.length > 0;
      if (!hasContent) continue;
      if (mode === "pending" && !isBedPending(bed, images)) continue;
      targets.push({ bed, images });
    }
    if (!targets.length) {
      new Notice(
        mode === "pending"
          ? "No hay camas pendientes: todas están procesadas con el texto actual."
          : "No hay camas con texto o fotos para procesar.",
      );
      return;
    }

    this.setBusy(true);
    this.setQueueRunning(true);
    this.stopRequested = false;
    this.showRaw(null);
    this.savedEl.empty();
    const errors: string[] = [];
    const guardianNotes: string[] = [];
    let processed = 0;
    let index = 0;
    this.setProgress(0, targets.length);
    try {
      for (const { bed, images } of targets) {
        index++;
        if (this.stopRequested) break;
        this.setStatus(`Procesando ${bedChipLabel(bed)} (${index}/${targets.length})…`);
        try {
          const result = await this.plugin.runPipeline(
            bed.input,
            images,
            bed.patient.trim(),
            bed.name,
            bed.templateId,
          );
          bed.columns = { ...result.columns };
          bed.updatedAt = Date.now();
          bed.processedSig = processingSignature(bed.input, bed.patient, images);
          this.rememberNote(bed, result);
          this.pendingIds.delete(bed.id);
          await saveBed(bed);
          processed++;
          if (result.guardians.removed.length) {
            guardianNotes.push(`${bed.name}: se quitó ${result.guardians.removed.length} dato(s) sin respaldo`);
          }
          if (result.guardians.violations.length) {
            guardianNotes.push(`${bed.name}: ${result.guardians.violations.length} dato(s) sin respaldo para revisar`);
          }
        } catch (error) {
          errors.push(`${bed.name}: ${error instanceof Error ? error.message : String(error)}`);
        }
        this.setProgress(Math.min(index, targets.length), targets.length);
      }
    } finally {
      this.setQueueRunning(false);
      this.setProgress(null);
      this.setStatus("");
      await this.loadActiveBed();
      this.setBusy(false);
    }

    const summary = [`Procesadas ${processed} de ${targets.length} camas.`];
    if (this.stopRequested && processed + errors.length < targets.length) {
      summary.push("Detenida por pedido.");
    }
    if (errors.length) summary.push(`Con error: ${errors.join(" · ")}`);
    if (guardianNotes.length) summary.push(`Guardianes: ${guardianNotes.join(" · ")}.`);
    new Notice(summary.join(" "), errors.length || guardianNotes.length ? 10000 : 5000);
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
        const next = await this.plugin.shortenText(
          key,
          current,
          this.activeTemplate().id,
        );
        if (
          next &&
          countUnits(next, spec.unit) < countUnits(current, spec.unit)
        ) {
          box.textEl.value = next;
          this.markCopied(key, false);
          this.updateCounter(key);
        }
      }
      this.setStatus("");
      this.persistDraft();
      const bed = this.activeBed();
      if (bed?.note) {
        if (this.noteSyncTimer !== null) {
          window.clearTimeout(this.noteSyncTimer);
          this.noteSyncTimer = null;
        }
        await this.plugin.syncBedNote(bed);
      }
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
    const text = box.textEl.value.trim().toUpperCase();
    if (!text) {
      new Notice("No hay texto para copiar todavía.");
      return;
    }
    if (!(await this.confirmIfUngrounded("copiar"))) return;
    const ok = await copyText(text);
    if (!ok) {
      new Notice(
        "No se pudo copiar automáticamente. Selecciona el texto y copialo a mano.",
        5000,
      );
      return;
    }
    this.markCopied(key, true);
    this.flashCopied(this.barCopyBtn, "Copiar");
    new Notice(`${this.spec(key).title} copiado.`);
  }
}
