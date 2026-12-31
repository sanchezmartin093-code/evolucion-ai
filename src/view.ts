import { ItemView, Menu, Notice, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type EvolucionPlugin from "./main";
import type { ColumnKey, ColumnSpec, Columns } from "./core";
import {
  COLUMN_KEYS,
  DEFAULT_COLUMNS,
  OutputError,
  bedChipLabel,
  bedStatus,
  buildAllBedsText,
  buildEvoExtrasBlock,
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
  estimateRequestTokens,
  isLocalEndpoint,
  modelInfoFor,
  type ModelInfo,
} from "./ai";
import { formatTokenCount, providerKeyFor } from "./settings";
import type { ClinicalTemplate } from "./templates";
import { EXAMPLE_INPUT, EXAMPLE_PATIENT } from "./examples";
import {
  ScrollCollapseController,
  autoGrowHeight,
  isEditableElement,
  isNarrowPanelWidth,
} from "./interaction";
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
  type PendingItem,
} from "./draft";
import { groundingViolations, guardianWarnings, type GuardianViolation } from "./guardians";
import {
  WHATSAPP_TEXT_LIMIT,
  copyText,
  longTextNotice,
  whatsappIconSvg,
} from "./uiUtils";
import {
  BedNameModal,
  ConfirmModal,
  ExportAllModal,
  ImagePreviewModal,
} from "./viewModals";
import { tr, tf } from "./i18n";

export const VIEW_TYPE_EVOLUCION = "evolucion-ai-view";

type Stage = "cargar" | "resultado" | "recorrida" | "pendientes";
type ResultTab = ColumnKey | "todo";
type NavTab = "entrada" | "recorrida" | "pendientes" | ColumnKey | "todo";
type ShareState = "" | "ok" | "warn" | "over";

interface ColumnBox {
  colEl: HTMLElement;
  titleEl: HTMLElement;
  counterEl: HTMLElement;
  textEl: HTMLTextAreaElement;
  copyBtn: HTMLButtonElement;
}

export class EvolucionView extends ItemView {
  private plugin: EvolucionPlugin;
  private shellEl!: HTMLElement;
  private keyBannerEl!: HTMLElement;
  private inputEl!: HTMLTextAreaElement;
  private processBtn!: HTMLButtonElement;
  private shortenBtn!: HTMLButtonElement;
  private attachBtn!: HTMLButtonElement;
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
  private menuBtn!: HTMLButtonElement;
  private advancedMode = false;
  private topbarCollapse = new ScrollCollapseController({
    collapseAfter: 32,
    expandAt: 16,
    hysteresis: 8,
    cooldownMs: 160,
    minScrollable: 40,
  });
  private exportAllBtn!: HTMLButtonElement;
  private handoffToolbarBtn!: HTMLButtonElement;
  private processAllBtn!: HTMLButtonElement;
  private progressEl!: HTMLElement;
  private progressBarEl!: HTMLElement;
  private staleBannerEl!: HTMLElement;
  private staleUpdateBtn!: HTMLButtonElement;
  private waBtn!: HTMLButtonElement;
  private mailBtn!: HTMLButtonElement;
  private navBtns = new Map<NavTab, HTMLButtonElement>();
  private tokenChipEl!: HTMLElement;
  private reviewChipEl!: HTMLButtonElement;
  private reviewChipTextEl!: HTMLElement;
  private reviewBodyEl!: HTMLElement;
  private reviewOpen = false;
  private plainEditTimer: number | null = null;
  private recorridaEl!: HTMLTextAreaElement;
  private pendingListEl!: HTMLElement;
  private pendingInputEl!: HTMLInputElement;
  private pendingEmptyEl!: HTMLElement;
  private pendingCountEl!: HTMLElement;
  private recorridaToggleBtn!: HTMLButtonElement;
  private pendientesToggleBtn!: HTMLButtonElement;
  private skipPlainSync = false;
  private barHandoffBtn!: HTMLButtonElement;
  private barAttachBtn!: HTMLButtonElement;
  private barProcessBtn!: HTMLButtonElement;
  private barShortenBtn!: HTMLButtonElement;
  private barCopyBtn!: HTMLButtonElement;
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
    return tr("Evolución AI");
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

    this.advancedMode = Boolean(this.plugin.settings.advancedMode);
    shell.classList.toggle("is-advanced", this.advancedMode);

    this.buildKeyBanner(shell);
    const topbar = shell.createDiv({ cls: "evolucion-topbar" });
    this.buildBedsBar(topbar);
    this.buildNav(topbar);
    const feedback = shell.createDiv({ cls: "evolucion-feedback" });
    this.statusEl = feedback.createDiv({
      cls: "evolucion-status",
      attr: { role: "status", "aria-live": "polite", "aria-atomic": "true" },
    });
    this.progressEl = feedback.createDiv({
      cls: "evolucion-progress evolucion-hidden",
      attr: {
        role: "progressbar",
        "aria-label": tr("Progreso"),
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "aria-valuenow": "0",
      },
    });
    this.progressBarEl = this.progressEl.createDiv({ cls: "evolucion-progress-bar" });
    const stopInline = feedback.createEl("button", {
      cls: "evolucion-stop-btn evolucion-hidden",
      text: tr("Detener"),
      attr: { type: "button", title: tr("Detener la cola al terminar la cama actual") },
    });
    this.stopBtns.push(stopInline);
    this.registerDomEvent(stopInline, "click", () => this.requestStopAll());
    this.savedEl = feedback.createDiv({ cls: "evolucion-saved" });
    this.staleBannerEl = feedback.createDiv({
      cls: "evolucion-stale evolucion-hidden",
      attr: { role: "status", "aria-live": "polite", "aria-hidden": "true" },
    });
    this.staleBannerEl.createSpan({
      cls: "evolucion-stale-text",
      text: tr("Evolución desactualizada por cambios en recorrida o pendientes. No se envió nada a la IA."),
    });
    this.staleUpdateBtn = this.staleBannerEl.createEl("button", {
      cls: "evolucion-stale-btn",
      text: tr("Actualizar con IA"),
      attr: {
        type: "button",
        title: tr("Enviar a la IA la recorrida, los pendientes hechos y los datos para actualizar la evolución"),
      },
    });
    this.registerDomEvent(this.staleUpdateBtn, "click", () => {
      void this.process();
    });
    this.rawDetailsEl = feedback.createEl("details", {
      cls: "evolucion-raw evolucion-hidden",
    });
    this.rawDetailsEl.createEl("summary", {
      text: "Respuesta original del modelo",
    });
    this.rawPreEl = this.rawDetailsEl.createEl("pre", { cls: "evolucion-raw-pre" });

    const inputWrap = shell.createDiv({ cls: "evolucion-input-wrap" });

    const intro = inputWrap.createDiv({ cls: "evolucion-intro" });
    intro.createDiv({ cls: "evolucion-heading", text: tr("EVOLUCIONES PREVIAS") });
    intro.createDiv({
      cls: "evolucion-sub",
      text: tr("Copiá y pegá acá los datos de las evoluciones previas o cargá los datos de las evoluciones previas."),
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
        placeholder: tr("Opcional: ej. PÉREZ, JUAN — CAMA 12 — CLÍNICA MÉDICA"),
        "aria-label": tr("Paciente, cama o servicio"),
        spellcheck: "false",
      },
    });

    const prevBox = inputWrap.createDiv({ cls: "evolucion-prev-box" });
    const prevActions = prevBox.createDiv({ cls: "evolucion-prev-actions" });
    const pasteBtn = prevActions.createEl("button", {
      cls: "evolucion-prev-btn",
      text: tr("Pegar"),
      attr: { type: "button", title: tr("Pegar del portapapeles") },
    });
    const copyBtn = prevActions.createEl("button", {
      cls: "evolucion-prev-btn",
      text: tr("Copiar"),
      attr: { type: "button", title: tr("Copiar evoluciones previas") },
    });
    const introExample = prevActions.createEl("button", {
      cls: "evolucion-prev-btn evolucion-intro-example",
      text: tr("Cargar ejemplo"),
      attr: {
        type: "button",
        title: tr("Cargar un caso de ejemplo con datos ficticios"),
      },
    });
    this.registerDomEvent(introExample, "click", () => {
      void this.loadExample();
    });

    this.inputEl = prevBox.createEl("textarea", {
      cls: "evolucion-input",
      attr: {
        placeholder: tr(
          "Copiá y pegá acá los datos de las evoluciones previas o cargá los datos de las evoluciones previas.",
        ),
        spellcheck: "false",
      },
    });
    this.registerDomEvent(pasteBtn, "click", () => {
      void this.pasteInputFromClipboard();
    });
    this.registerDomEvent(copyBtn, "click", () => {
      void this.copyInputText(copyBtn);
    });

    const toolbar = inputWrap.createDiv({ cls: "evolucion-toolbar" });
    this.processBtn = toolbar.createEl("button", {
      cls: "mod-cta",
      text: tr("Procesar"),
    });
    this.attachBtn = toolbar.createEl("button", { text: tr("Adjuntar fotos") });
    this.shortenBtn = toolbar.createEl("button", { text: tr("Acortar") });
    this.processAllBtn = toolbar.createEl("button", {
      text: tr("Procesar todas"),
      cls: "evolucion-advanced-only",
    });
    this.processAllBtn.setAttribute("title", tr("Procesar en cola las camas pendientes"));
    this.exportAllBtn = toolbar.createEl("button", {
      text: tr("Exportar todo"),
      cls: "evolucion-advanced-only",
    });
    this.exportAllBtn.setAttribute("title", tr("Ver, copiar o guardar como .md todas las camas"));
    this.handoffToolbarBtn = toolbar.createEl("button", { text: tr("Entrega de guardia") });
    this.handoffToolbarBtn.setAttribute(
      "title",
      tr("Abrir la entrega de guardia (resumen de todas las camas)"),
    );
    this.limitsToggleBtn = toolbar.createEl("button", {
      text: tr("Límites de texto"),
      cls: "evolucion-advanced-only",
    });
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
      text: tr("Todavía no procesaste esta cama"),
    });
    this.emptyStateEl.createDiv({
      cls: "evolucion-empty-sub",
      text: tr("Cargá el texto o las fotos y tocá Procesar; o volvé a Datos para completarlos."),
    });
    const emptyActions = this.emptyStateEl.createDiv({ cls: "evolucion-empty-actions" });
    const emptyProcess = emptyActions.createEl("button", {
      cls: "mod-cta",
      text: tr("Procesar ahora"),
      attr: { type: "button" },
    });
    const emptyData = emptyActions.createEl("button", {
      text: tr("Ir a Datos"),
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
        text: tr("Copiar"),
      });
      const textEl = col.createEl("textarea", {
        cls: "evolucion-col-text",
        attr: {
          placeholder: tr("El resultado aparece acá…"),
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
        this.scheduleAutosize();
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
      text: tr("Copiar todo"),
      attr: { type: "button" },
    });
    this.plainShareBtn = plainActions.createEl("button", {
      cls: "evolucion-copy evolucion-icon-action",
      attr: {
        type: "button",
        title: tr("Compartir con las apps del teléfono"),
        "aria-label": tr("Compartir"),
      },
    });
    setIcon(this.plainShareBtn, "share-2");    this.waBtn = plainActions.createEl("button", {
      cls: "evolucion-copy evolucion-icon-action",
      attr: {
        type: "button",
        title: tr("Compartir por WhatsApp"),
        "aria-label": tr("Compartir por WhatsApp"),
      },
    });
    this.waBtn.appendChild(whatsappIconSvg());
    this.mailBtn = plainActions.createEl("button", {
      cls: "evolucion-copy evolucion-icon-action",
      attr: {
        type: "button",
        title: tr("Compartir por correo"),
        "aria-label": tr("Compartir por correo"),
      },
    });
    setIcon(this.mailBtn, "mail");

    this.plainTextEl = plain.createEl("textarea", {
      cls: "evolucion-plain-text",
      attr: {
        placeholder: tr("Acá aparece el texto plano; podés editarlo y se actualizan las columnas…"),
        spellcheck: "false",
        "aria-label": "Texto plano editable",
      },
    });

    this.buildExtras(shell);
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
    this.registerDomEvent(this.recorridaEl, "input", () => {
      const bed = this.activeBed();
      if (bed) bed.recorrida = this.recorridaEl.value;
      this.updateActiveChipLabel();
      this.updateStaleBanner();
      this.scheduleDraftSave();
    });
    this.registerDomEvent(this.pendingListEl, "click", (event) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.closest<HTMLElement>(".evolucion-pending-tag");
      const id = tag?.dataset.pendingId;
      if (!id) return;
      if (target?.closest(".evolucion-pending-check")) this.togglePending(id);
      else if (target?.closest(".evolucion-pending-remove")) this.removePending(id);
    });
    this.registerDomEvent(this.pendingInputEl.closest("form")!, "submit", (event) => {
      event.preventDefault();
      this.addPending();
    });
    this.registerDomEvent(this.recorridaToggleBtn, "click", () => {
      const bed = this.activeBed();
      if (!bed) return;
      bed.includeRecorrida = bed.includeRecorrida === false;
      this.updateExtrasToggles();
      this.updateActiveChipLabel();
      this.updateStaleBanner();
      this.scheduleDraftSave();
    });
    this.registerDomEvent(this.pendientesToggleBtn, "click", () => {
      const bed = this.activeBed();
      if (!bed) return;
      bed.includePendientes = bed.includePendientes === false;
      this.updateExtrasToggles();
      this.updateActiveChipLabel();
      this.updateStaleBanner();
      this.scheduleDraftSave();
    });
    this.registerDomEvent(this.plainCopyBtn, "click", () => {
      void this.copyPlain();
    });
    this.registerDomEvent(this.plainShareBtn, "click", () => {
      void this.sharePlain();
    });
    this.registerDomEvent(this.plainTextEl, "input", () => {
      this.autosizeField(this.plainTextEl);
      this.schedulePlainSync();
    });
    this.registerDomEvent(this.plainTextEl, "blur", () => {
      if (this.plainEditTimer !== null) {
        window.clearTimeout(this.plainEditTimer);
        this.plainEditTimer = null;
      }
      this.syncPlainToColumns();
      this.updatePlainText();
    });    this.registerDomEvent(this.waBtn, "click", () => {
      this.openWhatsApp();
    });
    this.registerDomEvent(this.mailBtn, "click", () => {
      this.openMail();
    });
    this.registerDomEvent(this.processBtn, "click", () => {
      void this.process();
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
    this.registerDomEvent(this.fileInputEl, "change", () => {
      void this.onFilesPicked();
    });

    this.setStage("cargar");
    this.setResultTab("evolucion");
    this.applyShareVisibility();
    this.updateTokenChip();

    // Collapse the sticky chrome while reading; it expands while typing (keyboard/focus) and
    // uses a tested hysteresis/cooldown controller to avoid flapping.
    const expandBars = (): void => {
      this.topbarCollapse.reset();
      this.shellEl?.classList.remove("is-topbar-collapsed");
    };
    this.registerDomEvent(
      document,
      "scroll",
      (event) => {
        const target = event.target;
        const host =
          target instanceof HTMLElement
            ? target
            : (this.contentEl.closest(".view-content") as HTMLElement | null) ?? this.contentEl;
        if (!host || !this.shellEl || !host.contains(this.shellEl)) return;
        const active = document.activeElement;
        const blocked =
          isEditableElement(active) && this.shellEl.contains(active as Node);
        const collapsed = this.topbarCollapse.handle(
          host.scrollTop,
          host.scrollHeight,
          host.clientHeight,
          Date.now(),
          blocked,
        );
        this.shellEl.classList.toggle("is-topbar-collapsed", collapsed);
      },
      { capture: true, passive: true },
    );
    this.registerDomEvent(this.shellEl, "focusin", (event) => {
      if (isEditableElement(event.target)) expandBars();
    });
    this.registerDomEvent(this.shellEl, "focusout", () => {
      this.topbarCollapse.reset();
    });
    const viewport = window.visualViewport;
    if (viewport) {
      const onViewportResize = (): void => expandBars();
      viewport.addEventListener("resize", onViewportResize);
      this.register(() => viewport.removeEventListener("resize", onViewportResize));
    }
    this.registerDomEvent(window, "resize", () => expandBars());

    this.ready = this.initBeds();
    await this.ready;
    this.scheduleAutosize();
    this.registerDomEvent(window, "resize", () => this.scheduleAutosize());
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

  /** Loads a synthetic demo case (fictional data) into a new bed. */
  async loadExample(): Promise<void> {
    await this.ready;
    if (this.busy) return;
    await this.flushActiveBed();
    const order = this.beds.reduce((max, bed) => Math.max(max, bed.order), 0) + 1;
    const bed = createBed(nextBedName(this.beds), order);
    bed.name = tr("Ejemplo");
    bed.patient = EXAMPLE_PATIENT;
    bed.input = EXAMPLE_INPUT;
    this.beds.push(bed);
    await saveBed(bed);
    this.activeBedId = bed.id;
    this.rememberActiveBed();
    this.renderBedTabs();
    await this.loadActiveBed();
    this.setStage("cargar");
    this.inputEl.focus();
    const end = this.inputEl.value.length;
    try {
      this.inputEl.setSelectionRange(end, end);
    } catch {
      // ignore
    }
    this.inputEl.scrollTop = this.inputEl.scrollHeight;
    new Notice(tr("Ejemplo cargado (datos ficticios). Configurá tu API key y tocá Procesar."), 6000);
  }

  async setInput(text: string): Promise<void> {
    await this.ready;
    this.inputEl.value = text;
    this.updateActiveChipLabel();
    this.setStage("cargar");
    this.scheduleDraftSave();
    this.scheduleAutosize();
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
      text: tr("Falta configurar la API key para procesar."),
    });
    const actions = banner.createDiv({ cls: "evolucion-key-actions" });
    const btn = actions.createEl("button", {
      cls: "evolucion-key-btn",
      text: tr("Configurar API key"),
      attr: { type: "button" },
    });
    this.registerDomEvent(btn, "click", () => this.plugin.openSettings());
    const exampleBtn = actions.createEl("button", {
      cls: "evolucion-key-btn",
      text: tr("Cargar ejemplo"),
      attr: { type: "button", title: tr("Cargar un caso ficticio para probar el panel sin datos reales") },
    });
    this.registerDomEvent(exampleBtn, "click", () => {
      void this.loadExample();
    });
    this.updateKeyBanner();
  }

  private buildBedsBar(root: HTMLElement): void {
    const bar = root.createDiv({ cls: "evolucion-beds" });
    this.bedsEl = bar;
    this.bedsTabsEl = bar.createDiv({
      cls: "evolucion-beds-tabs",
      attr: { role: "tablist", "aria-label": tr("Camas") },
    });
    const actions = bar.createDiv({ cls: "evolucion-beds-actions" });
    this.menuBtn = actions.createEl("button", {
      cls: "evolucion-icon-btn evolucion-menu-btn",
      text: tr("Menú ▾"),
      attr: {
        type: "button",
        title: tr("Menú: cama, ronda, procesar, exportar, ajustes y modo avanzado"),
        "aria-label": tr("Menú principal"),
      },
    });
    this.registerDomEvent(this.menuBtn, "click", (event) => this.openMainMenu(event));
  }

  private buildNav(parent: HTMLElement): void {
    const nav = parent.createDiv({
      cls: "evolucion-nav",
      attr: { role: "tablist", "aria-label": tr("Navegación de Evolución AI") },
    });
    const items: Array<[NavTab, string, string]> = [
      ["entrada", tr("Datos"), tr("Carga de datos: pegar notas y fotos")],
      ["recorrida", tr("Recorrida"), tr("Decisiones de la recorrida médica para esta cama.")],
      ["pendientes", tr("Pendientes"), tr("Agregá pendientes y marcá cada uno cuando esté hecho.")],
      ["diagnostico", "DX", tr("Diagnóstico")],
      ["evolucion", "EVO", tr("Evolución")],
      ["plan", "PLAN", "Plan"],
      ["todo", tr("Enviar"), tr("Para revisar y texto plano")],
    ];
    for (const [id, label, title] of items) {
      const btn = nav.createEl("button", {
        cls: "evolucion-nav-btn",
        attr: { type: "button", role: "tab", title, "aria-label": title, "data-nav": id },
      });
      btn.createSpan({ cls: "evolucion-nav-label", text: label });
      if (id !== "entrada" && id !== "recorrida" && id !== "pendientes") {
        btn.createSpan({ cls: "evolucion-tab-dot" });
      }
      this.registerDomEvent(btn, "click", () => this.onNavClick(id));
      this.navBtns.set(id, btn);
    }
  }

  private buildMobileBar(parent: HTMLElement): void {
    const bar = parent.createDiv({
      cls: "evolucion-mobile-bar",
      attr: { role: "toolbar", "aria-label": "Acciones" },
    });
    const cargar = bar.createDiv({ cls: "evolucion-bar-group evolucion-bar-cargar" });
    this.barAttachBtn = cargar.createEl("button", {
      cls: "evolucion-bar-btn",
      text: tr("Fotos"),
      attr: { type: "button", title: "Adjuntar fotos de estudios" },
    });
    this.barProcessBtn = cargar.createEl("button", {
      cls: "evolucion-bar-btn mod-cta",
      text: tr("Procesar"),
      attr: { type: "button" },
    });
    const resultado = bar.createDiv({ cls: "evolucion-bar-group evolucion-bar-resultado" });
    this.barShortenBtn = resultado.createEl("button", {
      cls: "evolucion-bar-btn",
      text: tr("Acortar"),
      attr: { type: "button" },
    });
    this.barCopyBtn = resultado.createEl("button", {
      cls: "evolucion-bar-btn mod-cta",
      text: tr("Copiar"),
      attr: { type: "button" },
    });
    this.barHandoffBtn = bar.createEl("button", {
      cls: "evolucion-bar-btn evolucion-bar-handoff",
      text: tr("Entrega"),
      attr: {
        type: "button",
        title: tr("Abrir la entrega de guardia (resumen de todas las camas)"),
        "aria-label": tr("Entrega de guardia"),
      },
    });
    this.registerDomEvent(this.barHandoffBtn, "click", () => {
      void this.plugin.activateHandoffView();
    });
    const stop = bar.createEl("button", {
      cls: "evolucion-bar-btn evolucion-stop-btn evolucion-hidden",
      text: tr("Detener"),
      attr: { type: "button" },
    });
    this.stopBtns.push(stop);
    this.registerDomEvent(stop, "click", () => this.requestStopAll());

    this.registerDomEvent(this.barAttachBtn, "click", () => {
      this.fileInputEl.click();
    });
    this.registerDomEvent(this.barProcessBtn, "click", () => {
      void this.process();
    });
    this.registerDomEvent(this.barCopyBtn, "click", () => {
      void this.copyActiveColumnOrPlain();
    });
    this.registerDomEvent(this.barShortenBtn, "click", () => {
      void this.shortenOverLimit();
    });
  }

  private applyShareVisibility(): void {
    const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
    this.plainShareBtn?.classList.toggle("evolucion-hidden", !canShare);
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

  private toggleAdvancedMode(): void {
    this.advancedMode = !this.advancedMode;
    this.plugin.settings.advancedMode = this.advancedMode;
    void this.plugin.saveSettings();
    this.shellEl?.classList.toggle("is-advanced", this.advancedMode);
    new Notice(this.advancedMode ? tr("Modo avanzado activado.") : tr("Modo enfocado activado."), 2500);
  }

  private openMainMenu(event: MouseEvent): void {
    const bed = this.activeBed();
    const index = this.beds.findIndex((item) => item.id === bed?.id);
    const advanced = this.advancedMode;
    this.showMenu(event, (menu) => {
      menu.addItem((item) =>
        item
          .setTitle(tr("Procesar pendientes"))
          .setIcon("play")
          .setDisabled(this.busy)
          .onClick(() => {
            void this.processAll("pending");
          }),
      );
      menu.addItem((item) =>
        item
          .setTitle(tr("Nuevo día"))
          .setIcon("sunrise")
          .setDisabled(this.busy)
          .onClick(() => this.startNewDay()),
      );
      menu.addItem((item) =>
        item
          .setTitle(tr("Renombrar cama"))
          .setIcon("pencil")
          .setDisabled(this.busy)
          .onClick(() => this.openRenameBed()),
      );
      menu.addItem((item) =>
        item
          .setTitle(tr("Cargar ejemplo (datos ficticios)"))
          .setIcon("flask-conical")
          .setDisabled(this.busy)
          .onClick(() => {
            void this.loadExample();
          }),
      );
      if (advanced) {
        menu.addSeparator();
        menu.addItem((item) =>
          item
            .setTitle(tr("Plantilla de esta cama…"))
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
            .setTitle(tr("Procesar todas de nuevo"))
            .setIcon("refresh-cw")
            .setDisabled(this.busy)
            .onClick(() => {
              void this.processAll("all");
            }),
        );
        menu.addItem((item) =>
          item
            .setTitle(tr("Exportar todo"))
            .setIcon("file-output")
            .setDisabled(this.busy)
            .onClick(() => {
              void this.openExportAll();
            }),
        );
        menu.addItem((item) =>
          item
            .setTitle(tr("Límites de texto"))
            .setIcon("sliders-horizontal")
            .onClick(() => this.openLimitsFromMenu()),
        );
        menu.addSeparator();
        menu.addItem((item) =>
          item
            .setTitle(tr("Limpiar cama"))
            .setIcon("eraser")
            .setDisabled(this.busy)
            .onClick(() => this.requestClearBed()),
        );
        menu.addItem((item) =>
          item
            .setTitle(tr("Borrar cama"))
            .setIcon("trash")
            .setDisabled(this.busy)
            .onClick(() => this.requestDeleteBed()),
        );
      }
      menu.addSeparator();
      if (this.needsKey()) {
        menu.addItem((item) =>
          item
            .setTitle(tr("Configurar API key"))
            .setIcon("key")
            .onClick(() => this.plugin.openSettings()),
        );
      }
      menu.addItem((item) =>
        item
          .setTitle(tr("Ajustes del plugin (modelo y plantilla)"))
          .setIcon("settings")
          .onClick(() => this.plugin.openSettings()),
      );
      menu.addItem((item) =>
        item
          .setTitle(advanced ? tr("Modo avanzado (activo)") : tr("Modo avanzado"))
          .setChecked(advanced)
          .onClick(() => this.toggleAdvancedMode()),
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
          .setTitle(bedScoped ? tr("Plantilla de esta cama") : tr("Plantilla clínica global"))
          .setDisabled(true),
      );
      menu.addSeparator();
      if (bedScoped) {
        menu.addItem((item) =>
          item
            .setTitle(tf("Usar la global ({name})", { name: this.plugin.templateFor(settings.templateId).name }))
            .setChecked(!bed?.templateId)
            .onClick(async () => {
              if (!bed) return;
              bed.templateId = undefined;
              await saveBed(bed);
              this.updateChecklist();
              new Notice(tf("Esta cama usa la plantilla global: {name}", { name: this.plugin.templateFor().name }));
            }),
        );
      }
      for (const template of this.plugin.templates) {
        menu.addItem((item) =>
          item
            .setTitle(`${template.name}${template.source === "vault" ? tr("(vault)") : ""}`)
            .setChecked(template.id === activeId)
            .onClick(async () => {
              if (bedScoped && bed) {
                bed.templateId = template.id;
                await saveBed(bed);
                new Notice(tf("Plantilla de {bed}: {template}", { bed: bed.name, template: template.name }));
              } else {
                settings.templateId = template.id;
                await this.plugin.saveSettings();
              }
              this.updateChecklist();
            }),
        );
      }
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle(tr("Administrar plantillas…"))
          .setIcon("settings")
          .onClick(() => this.plugin.openSettings()),
      );
    });
  }

  private providerId(): string {
    return providerIdFor(this.plugin.settings.baseUrl);
  }

  private activeTemplate(): ClinicalTemplate {
    const bed = this.activeBed();
    return this.plugin.templateFor(bed?.templateId ?? this.plugin.settings.templateId);
  }

  private autosizeField(el: HTMLTextAreaElement | null | undefined): void {
    if (!el || !this.shellEl) return;
    if (!isNarrowPanelWidth(this.shellEl.clientWidth)) {
      el.style.height = "";
      el.style.overflowY = "";
      return;
    }
    if (el.getClientRects().length === 0) return;
    el.style.height = "auto";
    const height = autoGrowHeight(el.scrollHeight, {
      isMainInput: el === this.inputEl,
      isEmpty: !el.value.trim(),
    });
    el.style.height = `${height}px`;
    el.style.overflowY = "hidden";
  }

  private autosizeFields(): void {
    this.autosizeField(this.plainTextEl);
    for (const box of this.boxes.values()) this.autosizeField(box.textEl);
  }

  private scheduleAutosize(): void {
    window.requestAnimationFrame(() => this.autosizeFields());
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
      ? tf(" · {pct} % de {ctx}", {
          pct: ((approx / info.contextWindow) * 100).toFixed(1),
          ctx: formatTokenCount(info.contextWindow),
        })
      : "";
    const warnings: string[] = [];
    if (info.contextWindow && approx > info.contextWindow * 0.8) {
      warnings.push(tr("cerca del límite de contexto del modelo"));
    }
    if (images > 0 && info.vision === false) {
      warnings.push(tr("este modelo no lee fotos"));
    }
    const warn = warnings.length ? ` · ⚠ ${warnings.join(" · ")}` : "";
    this.tokenChipEl.setText(
      tf("≈ {tokens} tokens de entrada (estimado){ctx}{warn}", {
        tokens: formatTokenCount(approx),
        ctx,
        warn,
      }),
    );
  }

  /** Model info from the last refreshed models cache (Ollama /api/show, OpenRouter, etc.), else curated. */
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
    this.scheduleAutosize();
  }

  private setResultTab(tab: ResultTab): void {
    this.resultTab = tab;
    if (!this.shellEl) return;
    this.shellEl.dataset.resultTab = tab;
    this.syncNav();
    this.updateEmptyState();
    this.scheduleAutosize();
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
    const active: NavTab =
      this.stage === "cargar"
        ? "entrada"
        : this.stage === "recorrida" || this.stage === "pendientes"
          ? this.stage
          : this.resultTab;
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
    if (tab === "recorrida" || tab === "pendientes") {
      this.setStage(tab);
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
      text: tr("+ Cama"),
      attr: { type: "button", title: tr("Agregar una cama nueva") },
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
        bed.processedSig = processingSignature(bed.input, bed.patient, images, buildEvoExtrasBlock(bed));
        bed.processedExtras = buildEvoExtrasBlock(bed);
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
    if (typeof bed.recorrida !== "string") bed.recorrida = "";
    if (!Array.isArray(bed.pendientes)) bed.pendientes = [];
    this.inputEl.value = bed.input;
    this.patientEl.value = bed.patient;
    this.recorridaEl.value = bed.recorrida;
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
    this.updateChecklist();
    this.renderPending();
    this.updateExtrasToggles();
    this.updateStaleBanner();
    this.scheduleAutosize();
  }

  private readDomIntoBed(bed: BedRecord): void {
    bed.input = this.inputEl?.value ?? "";
    bed.patient = this.patientEl?.value ?? "";
    bed.columns = this.currentColumns();
    if (this.recorridaEl) bed.recorrida = this.recorridaEl.value;
    if (!Array.isArray(bed.pendientes)) bed.pendientes = [];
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
    new BedNameModal(this.app, tr("Renombrar cama"), bed.name, (value) => {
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
      new Notice(tr("Tiene que quedar al menos una cama."));
      return;
    }
    const label = bedChipLabel({
      name: bed.name,
      patient: this.patientEl?.value ?? bed.patient,
    });
    new ConfirmModal(
      this.app,
      tr("Borrar cama"),
      tf("Se borra {label} con su borrador, columnas y fotos. Esta acción no se puede deshacer.", { label }),
      tr("Borrar"),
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
    new Notice(tf("Cama borrada: {name}", { name: bed.name }), 4000);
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
      tr("Limpiar cama"),
      tf("Se borran el texto, el paciente, las columnas y las fotos de {label}.", { label }),
      tr("Limpiar"),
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
    this.recorridaEl.value = "";
    bed.recorrida = "";
    bed.pendientes = [];
    bed.includeRecorrida = true;
    bed.includePendientes = true;
    bed.processedExtras = undefined;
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
    this.renderPending();
    this.updateExtrasToggles();
    this.updateStaleBanner();
    new Notice(tf("Cama limpia: {name}.", { name: bed.name }), 3500);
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
      new Notice(tr("Todavía no hay evolución procesada para pasar como base."));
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
    bed.processedExtras = undefined;
    this.readDomIntoBed(bed);
    void saveBed(bed);
    this.updateActiveChipLabel();
    this.updateStaleBanner();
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
      tr("Nuevo día: la evolución anterior quedó como base en la entrada. Agregá solo las novedades de hoy."),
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
      new Notice(tr("No hay evoluciones procesadas para exportar."));
      return;
    }
    new ExportAllModal(this.app, text).open();
  }

  private buildExtras(parent: HTMLElement): void {
    const wrap = parent.createDiv({ cls: "evolucion-extra" });
    const rec = wrap.createEl("section", {
      cls: "evolucion-pane evolucion-recorrida-pane",
      attr: { "aria-label": tr("Recorrida") },
    });
    const recHead = rec.createDiv({ cls: "evolucion-pane-head" });
    const recTop = recHead.createDiv({ cls: "evolucion-pane-top" });
    recTop.createDiv({ cls: "evolucion-pane-title", text: tr("RECORRIDA") });
    this.recorridaToggleBtn = recTop.createEl("button", {
      cls: "evolucion-pane-toggle",
      attr: { type: "button" },
    });
    recHead.createDiv({
      cls: "evolucion-pane-hint",
      text: tr("Decisiones de la recorrida médica para esta cama."),
    });
    this.recorridaEl = rec.createEl("textarea", {
      cls: "evolucion-recorrida",
      attr: {
        placeholder: tr("Anotá lo que se decide en la recorrida: nuevos medicamentos, interconsultas, estudios solicitados…"),
        "aria-label": tr("Recorrida médica"),
        spellcheck: "false",
      },
    });

    const pend = wrap.createEl("section", {
      cls: "evolucion-pane evolucion-pendientes-pane",
      attr: { "aria-label": tr("Pendientes") },
    });
    const pendHead = pend.createDiv({ cls: "evolucion-pane-head" });
    const pendTop = pendHead.createDiv({ cls: "evolucion-pane-top" });
    pendTop.createDiv({ cls: "evolucion-pane-title", text: tr("Pendientes") });
    this.pendientesToggleBtn = pendTop.createEl("button", {
      cls: "evolucion-pane-toggle",
      attr: { type: "button" },
    });
    pendHead.createDiv({
      cls: "evolucion-pane-hint",
      text: tr("Agregá pendientes y marcá cada uno cuando esté hecho."),
    });
    const form = pend.createEl("form", { cls: "evolucion-pending-form" });
    this.pendingInputEl = form.createEl("input", {
      cls: "evolucion-pending-input",
      attr: {
        type: "text",
        placeholder: tr("Nuevo pendiente: ej. solicitar ecografía…"),
        "aria-label": tr("Nuevo pendiente"),
        spellcheck: "false",
      },
    });
    form.createEl("button", {
      cls: "evolucion-pending-add",
      text: tr("Agregar"),
      attr: { type: "submit" },
    });
    this.pendingListEl = pend.createEl("ul", {
      cls: "evolucion-pending-list",
      attr: { "aria-live": "polite" },
    });
    this.pendingEmptyEl = pend.createDiv({ cls: "evolucion-pending-empty", text: tr("Sin pendientes.") });
    this.pendingCountEl = pend.createDiv({ cls: "evolucion-pending-count" });
  }

  private async pasteInputFromClipboard(): Promise<void> {
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      new Notice(
        tr("No se pudo leer el portapapeles. Copia el texto y pégalo en el panel de Evolución AI."),
        6000,
      );
      return;
    }
    if (!text.trim()) {
      new Notice(tr("El portapapeles está vacío."));
      return;
    }
    const current = this.inputEl.value;
    this.inputEl.value = current.trim() ? `${current.replace(/\s+$/, "")}\n${text}` : text;
    this.inputEl.dispatchEvent(new Event("input", { bubbles: true }));
    this.inputEl.focus();
    const end = this.inputEl.value.length;
    try {
      this.inputEl.setSelectionRange(end, end);
    } catch {
      // ignore
    }
    this.inputEl.scrollTop = this.inputEl.scrollHeight;
    new Notice(tr("Pegado ✓"), 2000);
  }

  private async copyInputText(button: HTMLButtonElement): Promise<void> {
    const text = this.inputEl.value;
    if (!text.trim()) {
      new Notice(tr("No hay datos para copiar."));
      return;
    }
    const ok = await copyText(text);
    if (!ok) {
      new Notice(
        tr("No se pudo copiar automáticamente. Selecciona el texto y copialo a mano."),
        5000,
      );
      return;
    }
    this.flashCopied(button, tr("Copiar"));
  }

  private addPending(): void {
    const text = this.pendingInputEl.value.trim();
    if (!text) {
      new Notice(tr("Escribí un pendiente para agregarlo."));
      return;
    }
    const bed = this.activeBed();
    if (!bed) return;
    if (!Array.isArray(bed.pendientes)) bed.pendientes = [];
    const item: PendingItem = {
      id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      done: false,
    };
    bed.pendientes.push(item);
    this.pendingInputEl.value = "";
    this.renderPending();
    this.updateActiveChipLabel();
    this.updateStaleBanner();
    this.scheduleDraftSave();
  }

  private togglePending(id: string): void {
    const bed = this.activeBed();
    const item = bed?.pendientes?.find((entry) => entry.id === id);
    if (!item) return;
    item.done = !item.done;
    this.renderPending();
    this.updateActiveChipLabel();
    this.updateStaleBanner();
    this.scheduleDraftSave();
  }

  private removePending(id: string): void {
    const bed = this.activeBed();
    if (!bed || !Array.isArray(bed.pendientes)) return;
    bed.pendientes = bed.pendientes.filter((entry) => entry.id !== id);
    this.renderPending();
    this.updateActiveChipLabel();
    this.updateStaleBanner();
    this.scheduleDraftSave();
  }

  private renderPending(): void {
    if (!this.pendingListEl || !this.pendingEmptyEl || !this.pendingCountEl) return;
    const bed = this.activeBed();
    const items = bed?.pendientes ?? [];
    this.pendingListEl.empty();
    for (const item of items) {
      const tag = this.pendingListEl.createEl("li", {
        cls: `evolucion-pending-tag${item.done ? " is-done" : ""}`,
        attr: { "data-pending-id": item.id },
      });
      tag.createEl("button", {
        cls: "evolucion-pending-check",
        attr: {
          type: "button",
          role: "checkbox",
          "aria-checked": item.done ? "true" : "false",
          "aria-label": item.done
            ? tf("Marcar como no hecho: {text}", { text: item.text })
            : tf("Marcar como hecho: {text}", { text: item.text }),
        },
      });
      tag.createSpan({ cls: "evolucion-pending-text", text: item.text });
      tag.createEl("button", {
        cls: "evolucion-pending-remove",
        text: "×",
        attr: {
          type: "button",
          "aria-label": tf("Quitar pendiente: {text}", { text: item.text }),
        },
      });
    }
    this.pendingEmptyEl.classList.toggle("evolucion-hidden", items.length > 0);
    const done = items.filter((item) => item.done).length;
    this.pendingCountEl.setText(
      items.length ? tf("{done} de {total} hechos", { done, total: items.length }) : "",
    );
  }

  private updateExtrasToggles(): void {
    const bed = this.activeBed();
    if (!bed) return;
    const recOn = bed.includeRecorrida !== false;
    const pendOn = bed.includePendientes !== false;
    if (this.recorridaToggleBtn) {
      this.recorridaToggleBtn.setText(recOn ? tr("Incluir en EVO ✓") : tr("Oculto en EVO"));
      this.recorridaToggleBtn.setAttribute("aria-pressed", recOn ? "true" : "false");
      this.recorridaToggleBtn.setAttribute(
        "title",
        tr("Incluir u ocultar la recorrida en la evolución"),
      );
    }
    if (this.pendientesToggleBtn) {
      this.pendientesToggleBtn.setText(pendOn ? tr("Incluir en EVO ✓") : tr("Oculto en EVO"));
      this.pendientesToggleBtn.setAttribute("aria-pressed", pendOn ? "true" : "false");
      this.pendientesToggleBtn.setAttribute(
        "title",
        tr("Incluir u ocultar los pendientes hechos en la evolución y en la entrega"),
      );
    }
  }

  /** Shows a local-only notice when the processed columns no longer match the included extras. */
  private updateStaleBanner(): void {
    if (!this.staleBannerEl) return;
    const bed = this.activeBed();
    const columns = this.currentColumns();
    const hasColumns = COLUMN_KEYS.some((key) => (columns[key] ?? "").trim().length > 0);
    const stale =
      Boolean(bed) &&
      hasColumns &&
      (bed?.processedExtras ?? "") !== buildEvoExtrasBlock(bed ?? undefined);
    this.staleBannerEl.classList.toggle("evolucion-hidden", !stale);
    this.staleBannerEl.setAttribute("aria-hidden", stale ? "false" : "true");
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
      text: tr("LÍMITES DE TEXTO POR COLUMNA"),
    });
    const resetBtn = head.createEl("button", {
      cls: "evolucion-limits-reset",
      text: tr("Restaurar"),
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
          "aria-label": tf("Límite de {title}", { title: column.title }),
        },
      });
      limitEl.value = String(column.limit);
      const unitEl = row.createEl("select", {
        cls: "evolucion-limit-unit",
        attr: { "aria-label": tf("Unidad del límite de {title}", { title: column.title }) },
      });
      unitEl.createEl("option", { text: tr("caracteres"), attr: { value: "chars" } });
      unitEl.createEl("option", { text: tr("palabras"), attr: { value: "words" } });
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
      text: tr("0 = sin límite. Se aplica al instante; si una columna queda por encima, usá Acortar."),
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
        new Notice(tr("Límites restaurados: 500 / 2.500 / 1.000 caracteres."), 4000);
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
    const unitLabel = spec.unit === "words" ? tr("palabras") : tr("caracteres");
    const status = limitStatus(box.textEl.value, spec.limit, spec.unit);
    const counter = box.counterEl;
    counter.removeClass("is-ok", "is-warn", "is-over");
    let tabStatus: ShareState = "ok";

    if (!spec.limit || spec.limit <= 0) {
      counter.setText(
        tf("{count} {unit} · sin límite", { count: status.count, unit: unitLabel }),
      );
      counter.addClass("is-ok");
    } else if (status.over > 0) {
      counter.setText(
        tf("{count} / {limit} {unit} · SOBRAN {over}", {
          count: status.count,
          limit: spec.limit,
          unit: unitLabel,
          over: status.over,
        }),
      );
      counter.addClass("is-over");
      tabStatus = "over";
    } else {
      counter.setText(
        tf("{count} / {limit} {unit} · FALTAN {remaining}", {
          count: status.count,
          limit: spec.limit,
          unit: unitLabel,
          remaining: status.remaining,
        }),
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
    this.scheduleAutosize();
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
      this.reviewChipTextEl.setText(tr("SIN OBSERVACIONES"));
    } else {
      this.setTabStatus("todo", "warn");
      this.checklistEl.addClass("is-warn");
      this.reviewChipTextEl.setText(
        `${warnings.length} ${warnings.length === 1 ? tr("OBSERVACIÓN") : tr("OBSERVACIONES")}`,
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
      box.copyBtn.setText(tr("Copiado ✓"));
      box.copyBtn.addClass("is-copied");
    } else {
      this.copiedKeys.delete(key);
      box.copyBtn.setText(tr("Copiar"));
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
    const more = warnings.length > 4 ? tf(" (y {n} más)", { n: warnings.length - 4 }) : "";
    return new Promise((resolve) => {
      new ConfirmModal(
        this.app,
        tr("Datos sin respaldo en el texto"),
        tf("{shown}{more} ¿Querés {action} igual?", { shown, more, action: tr(actionLabel) }),
        tr("Sí, continuar"),
        () => resolve(true),
        () => resolve(false),
      ).open();
    });
  }

  private flashCopied(button: HTMLButtonElement, original: string): void {
    button.setText(tr("¡Copiado!"));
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
      new Notice(tr("No hay texto para copiar todavía."));
      return;
    }
    if (!(await this.confirmIfUngrounded("copiar el texto plano"))) return;
    const ok = await copyText(text);
    if (!ok) {
      new Notice(
        tr("No se pudo copiar automáticamente. Selecciona el texto y copialo a mano."),
        5000,
      );
      return;
    }
    this.flashCopied(this.plainCopyBtn, tr("Copiar todo"));
    this.flashCopied(this.barCopyBtn, tr("Copiar"));
    new Notice(tr("Texto plano copiado."));
  }

  private shareTitle(): string {
    const bed = this.activeBed();
    const short = shortPatientName(this.patientEl?.value ?? "").toUpperCase();
    return [bed?.name, short].filter(Boolean).join(" — ") || tr("Evolución");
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
      new Notice(tr("No hay texto para compartir todavía."));
      return;
    }
    if (!(await this.confirmIfUngrounded("compartir"))) return;
    if (await this.tryShare(text, this.shareTitle())) return;
    const ok = await copyText(text);
    new Notice(
      ok
        ? tr("No se pudo abrir el menú de compartir; el texto quedó copiado.")
        : tr("No se pudo abrir el menú de compartir."),
      5000,
    );
  }

  private openWhatsApp(): void {
    void (async () => {
      const raw = this.buildPlainText().trim();
      if (!raw) {
        new Notice(tr("No hay texto para enviar todavía."));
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
        new Notice(tr("No hay texto para enviar todavía."));
        return;
      }
      if (!(await this.confirmIfUngrounded("enviar"))) return;
      const url = `mailto:?subject=${encodeURIComponent(this.shareTitle())}&body=${encodeURIComponent(text)}`;
      window.open(url, "_blank");
    })();
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.processBtn.disabled = busy;
    this.processAllBtn.disabled = busy;
    this.shortenBtn.disabled = busy;
    this.attachBtn.disabled = busy;
    this.exportAllBtn.disabled = busy;
    this.barAttachBtn.disabled = busy;
    this.barProcessBtn.disabled = busy;
    this.barShortenBtn.disabled = busy;
    this.barCopyBtn.disabled = busy;
    this.barHandoffBtn.disabled = busy;
    this.handoffToolbarBtn.disabled = busy;
    if (this.staleUpdateBtn) this.staleUpdateBtn.disabled = busy;
    this.bedsEl?.classList.toggle("is-busy", busy);
    this.processBtn.setText(busy ? tr("Procesando…") : tr("Procesar"));
    this.barProcessBtn.setText(busy ? tr("Procesando…") : tr("Procesar"));
  }

  private setQueueRunning(running: boolean): void {
    this.queueRunning = running;
    for (const btn of this.stopBtns) btn.classList.toggle("evolucion-hidden", !running);
  }

  private requestStopAll(): void {
    if (!this.queueRunning) return;
    this.stopRequested = true;
    this.setStatus(tr("Se detiene al terminar la cama actual…"));
  }

  private setProgress(done: number | null, total = 0): void {
    if (done === null || total <= 0) {
      this.progressEl.classList.add("evolucion-hidden");
      this.progressBarEl.style.width = "0%";
      this.progressEl.setAttribute("aria-valuenow", "0");
      return;
    }
    this.progressEl.classList.remove("evolucion-hidden");
    const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
    this.progressBarEl.style.width = `${pct}%`;
    this.progressEl.setAttribute("aria-valuenow", String(pct));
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
    this.scheduleAutosize();
  }

  private showSaved(file: TFile): void {
    this.savedEl.empty();
    const link = this.savedEl.createEl("a", {
      text: tf("Nota guardada: {path}", { path: file.path }),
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
    this.barAttachBtn?.setText(count ? tf("Fotos · {count}", { count }) : tr("Fotos"));
    for (const image of this.images) {
      const card = this.thumbsEl.createDiv({ cls: "evolucion-thumb" });
      const photo = card.createDiv({ cls: "evolucion-thumb-photo" });
      photo.createEl("img", { attr: { src: image.dataUrl, alt: image.name } });
      photo.setAttribute("title", tr("Clic para ampliar la foto"));
      photo.addEventListener("click", () => {
        new ImagePreviewModal(this.app, image).open();
      });
      const removeBtn = card.createEl("button", {
        cls: "evolucion-thumb-remove",
        text: "×",
        attr: { "aria-label": tr("Quitar imagen"), type: "button" },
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
          "aria-label": tr("Fecha de realización del estudio"),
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
          new Notice(tf("Máximo {max} imágenes por procesamiento.", { max: MAX_IMAGES }), 5000);
          break;
        }
        this.setStatus(tf("Preparando foto {i}/{total}…", { i: index + 1, total: files.length }));
        try {
          const dataUrl = await compressImageFile(file);
          const image: PendingImage = {
            id: `${Date.now().toString(36).padStart(8, "0")}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name || tr("imagen"),
            dataUrl,
            date: "",
          };
          this.images.push(image);
          this.bedsWithImages.add(this.activeBedId);
          void saveDraftImage(this.activeBedId, image);
          added++;
        } catch (error) {
          new Notice(
            tf("No se pudo leer {name}: {error}", { name: file.name, error: error instanceof Error ? error.message : String(error) }),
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
      new Notice(tr("Pega el texto o adjunta al menos una foto de estudio."));
      return;
    }

    if (!(await this.plugin.ensureRemoteConsent())) return;
    this.setBusy(true);
    this.setStatus("");
    this.showRaw(null);
    this.savedEl.empty();
    const model = this.plugin.settings.model;
    this.setStatus(
      this.images.length
        ? tf("Procesando con {model} (texto + {n} imagen(es))…", { model, n: this.images.length })
        : tf("Procesando con {model}…", { model }),
    );

    try {
      const template = this.activeTemplate();
      const activeBefore = this.activeBed();
      const extras = activeBefore;
      const extrasBlock = buildEvoExtrasBlock(extras);
      const result = await this.plugin.runPipeline(
        text,
        this.images,
        this.patientEl.value.trim(),
        activeBefore?.name ?? "",
        template.id,
        extras,
      );
      this.setColumns(result.columns);
      this.persistDraft();
      const bed = this.activeBed();
      if (bed) {
        this.rememberNote(bed, result);
        bed.processedSig = processingSignature(bed.input, bed.patient, this.images, extrasBlock);
        bed.processedExtras = extrasBlock;
        this.pendingIds.delete(bed.id);
        this.updateStaleBanner();
        void saveBed(bed);
      }
      this.setStatus("");
      if (result.savedFile) this.showSaved(result.savedFile);
      this.setStage("resultado");
      this.setResultTab("evolucion");

      const parts: string[] = [tr("Evolución lista.")];
      if (result.shortened.length) {
        parts.push(
          tf("Se acortó: {list}.", { list: result.shortened.map((key) => this.spec(key).title).join(", ") }),
        );
      }
      if (result.remainingOver.length) {
        parts.push(
          tf("Sigue excediendo el límite: {list}. Probá «Acortar» o editá a mano.", { list: result.remainingOver.map((key) => this.spec(key).title).join(", ") }),
        );
      }
      if (result.guardians.removed.length) {
        const shown = result.guardians.removed.slice(0, 2).join("; ");
        const more = result.guardians.removed.length > 2 ? tf(" y {n} más", { n: result.guardians.removed.length - 2 }) : "";
        parts.push(tf("Guardianes quitaron datos sin respaldo: {shown}{more}.", { shown, more }));
      }
      if (result.guardians.violations.length) {
        const shown = guardianWarnings(result.guardians.violations).slice(0, 2).join(" ");
        parts.push(tf("Quedan datos sin respaldo en el texto (revisalos antes de copiar): {shown}", { shown }));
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
          ? tr("No hay camas pendientes: todas están procesadas con el texto actual.")
          : tr("No hay camas con texto o fotos para procesar."),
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
        this.setStatus(tf("Procesando {bed} ({i}/{total})…", { bed: bedChipLabel(bed), i: index, total: targets.length }));
        try {
          const extras = bed;
          const extrasBlock = buildEvoExtrasBlock(extras);
          const result = await this.plugin.runPipeline(
            bed.input,
            images,
            bed.patient.trim(),
            bed.name,
            bed.templateId,
            extras,
          );
          bed.columns = { ...result.columns };
          bed.updatedAt = Date.now();
          bed.processedSig = processingSignature(bed.input, bed.patient, images, extrasBlock);
          bed.processedExtras = extrasBlock;
          this.rememberNote(bed, result);
          this.pendingIds.delete(bed.id);
          await saveBed(bed);
          processed++;
          if (result.guardians.removed.length) {
            guardianNotes.push(tf("{bed}: se quitó {n} dato(s) sin respaldo", { bed: bed.name, n: result.guardians.removed.length }));
          }
          if (result.guardians.violations.length) {
            guardianNotes.push(tf("{bed}: {n} dato(s) sin respaldo para revisar", { bed: bed.name, n: result.guardians.violations.length }));
          }
        } catch (error) {
          errors.push(tf("{bed}: {error}", { bed: bed.name, error: error instanceof Error ? error.message : String(error) }));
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

    const summary = [tf("Procesadas {done} de {total} camas.", { done: processed, total: targets.length })];
    if (this.stopRequested && processed + errors.length < targets.length) {
      summary.push(tr("Detenida por pedido."));
    }
    if (errors.length) summary.push(tf("Con error: {errors}", { errors: errors.join(" · ") }));
    if (guardianNotes.length) summary.push(tf("Guardianes: {notes}.", { notes: guardianNotes.join(" · ") }));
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
      new Notice(tr("Ninguna columna supera su límite."));
      return;
    }

    if (!(await this.plugin.ensureRemoteConsent())) return;
    this.setBusy(true);
    this.setStatus("");
    this.showRaw(null);
    try {
      for (const key of keys) {
        const box = this.boxes.get(key);
        if (!box) continue;
        const spec = this.spec(key);
        this.setStatus(tf("Acortando {title}…", { title: spec.title }));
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
      this.updateChecklist();
      this.updateEmptyState();
      this.updatePlainText();
      this.scheduleAutosize();
      this.persistDraft();
      const bed = this.activeBed();
      if (bed?.note) {
        if (this.noteSyncTimer !== null) {
          window.clearTimeout(this.noteSyncTimer);
          this.noteSyncTimer = null;
        }
        await this.plugin.syncBedNote(bed);
      }
      new Notice(tr("Acortado. Revisá el resultado antes de copiar."), 5000);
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
      new Notice(tr("No hay texto para copiar todavía."));
      return;
    }
    if (!(await this.confirmIfUngrounded("copiar"))) return;
    const ok = await copyText(text);
    if (!ok) {
      new Notice(
        tr("No se pudo copiar automáticamente. Selecciona el texto y copialo a mano."),
        5000,
      );
      return;
    }
    this.markCopied(key, true);
    this.flashCopied(this.barCopyBtn, tr("Copiar"));
    new Notice(tf("{title} copiado.", { title: this.spec(key).title }));
  }
}
