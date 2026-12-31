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
  buildNextDayInput,
  checkCompleteness,
  countUnits,
  effectiveLimit,
  formatDayLabel,
  isBedPending,
  limitStatus,
  providerIdFor,
} from "./core";
import {
  AIError,
  estimateRequestTokens,
  isLocalEndpoint,
  modelInfoFor,
  type ModelInfo,
} from "./ai";
import { formatTokenCount, providerKeyFor } from "./settings";
import {
  diffColumns,
  hasChanges,
  pushHistory,
  type HistoryOrigin,
  type HistoryVersion,
} from "./history";
import { estimateCostUsd, formatUsd } from "./pricing";
import type { ClinicalTemplate } from "./templates";
import { noteDisplayTitle } from "./notes";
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
} from "./draft";
import { groundingViolations, guardianWarnings, type GuardianViolation } from "./guardians";
import {
  copyText,
} from "./uiUtils";
import {
  BedNameModal,
  ConfirmModal,
  ExportAllModal,
  ImagePreviewModal,
  PlainTextModal,
} from "./viewModals";
import { tr, tf } from "./i18n";
import { ExtrasPanel } from "./extrasPanel";
import { fillMainMenu, fillTemplateMenu, type MainMenuHost } from "./viewMenus";
import { LimitsPanel } from "./limitsPanel";
import { PlainTextController } from "./plainText";
import {
  buildBedsNavSection,
  buildFeedbackSection,
  buildOutputSection,
  buildPrevInputSection,
  type ColumnBox,
  type NavKey,
} from "./viewSections";
import {
  isProcessedStale,
  markBedProcessed,
  resetBedProcessing,
} from "./bedState";

export const VIEW_TYPE_EVOLUCION = "evolucion-ai-view";

type Stage = "cargar" | "resultado" | "recorrida" | "pendientes";
type ResultTab = ColumnKey | "todo";
type NavTab = NavKey;
type ShareState = "" | "ok" | "warn" | "over";

export class EvolucionView extends ItemView {
  private plugin: EvolucionPlugin;
  private shellEl!: HTMLElement;
  private keyBannerEl!: HTMLElement;
  private inputEl!: HTMLTextAreaElement;
  private processBtn!: HTMLButtonElement;
  private shortenBtn!: HTMLButtonElement;
  private galleryBtn!: HTMLButtonElement;
  private fileInputEl!: HTMLInputElement;
  private thumbsEl!: HTMLElement;
  private limitsPanel!: LimitsPanel;
  private feedbackEl!: HTMLElement;
  private statusEl!: HTMLElement;
  private saveChipEl!: HTMLElement;
  private savedEl!: HTMLElement;
  private saveChipTimer: number | null = null;
  private lastBedTapId = "";
  private lastBedTapAt = 0;
  private plainTextEl!: HTMLTextAreaElement;
  private plainCopyBtn!: HTMLButtonElement;
  private plainShareBtn!: HTMLButtonElement;
  private plainExpandBtn!: HTMLButtonElement;
  private plainNoteLink!: HTMLAnchorElement;
  private patientEl!: HTMLInputElement;
  private checklistEl!: HTMLElement;
  private reviewModeBtn!: HTMLButtonElement;
  private historyBtn!: HTMLButtonElement;
  private undoBtn!: HTMLButtonElement;
  private historyEl!: HTMLElement;
  private reviewMode = false;
  private historyOpen = false;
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
  private bedDragState: {
    chip: HTMLButtonElement;
    startX: number;
    active: boolean;
    kind: "mouse" | "touch";
    timer: number | null;
  } | null = null;
  private suppressBedClick = false;
  private advancedMode = false;
  private topbarCollapse = new ScrollCollapseController({
    collapseAfter: 12,
    expandAt: 4,
    hysteresis: 12,
    expandHysteresis: 24,
    cooldownMs: 140,
    minScrollable: 24,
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
  private extrasPanel!: ExtrasPanel;
  private plain!: PlainTextController;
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
    const chrome = shell.createDiv({ cls: "evolucion-chrome" });
    const topbar = chrome.createDiv({ cls: "evolucion-topbar" });
    const top = buildBedsNavSection(topbar);
    this.bedsEl = top.bedsEl;
    this.bedsTabsEl = top.bedsTabsEl;
    this.menuBtn = top.menuBtn;
    this.navBtns = top.navBtns;
    this.registerDomEvent(this.menuBtn, "click", (event) => this.openMainMenu(event));
    this.registerDomEvent(document, "pointermove", (event) => this.onBedDragPointerMove(event));
    this.registerDomEvent(document, "pointerup", () => {
      if (this.bedDragState?.kind === "mouse") this.finishBedDrag(true);
    });
    this.registerDomEvent(document, "pointercancel", () => {
      if (this.bedDragState?.kind === "mouse") this.finishBedDrag(false);
    });
    this.registerDomEvent(document, "touchmove", (event) => this.onBedDragTouchMove(event), { passive: false });
    this.registerDomEvent(document, "touchend", () => {
      if (this.bedDragState?.kind === "touch") this.finishBedDrag(true);
    });
    this.registerDomEvent(document, "touchcancel", () => {
      if (this.bedDragState?.kind === "touch") this.finishBedDrag(false);
    });
    this.registerDomEvent(document, "keydown", (event) => this.onGlobalKeydown(event));
    for (const [id, btn] of this.navBtns) {
      this.registerDomEvent(btn, "click", () => this.onNavClick(id));
    }
    const feedback = buildFeedbackSection(chrome);
    this.feedbackEl = feedback.feedbackEl;
    this.statusEl = feedback.statusEl;
    this.saveChipEl = feedback.saveChipEl;
    const feedbackObserver = new MutationObserver(() => this.updateFeedbackBox());
    feedbackObserver.observe(this.feedbackEl, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    this.register(() => feedbackObserver.disconnect());
    this.updateFeedbackBox();
    this.progressEl = feedback.progressEl;
    this.progressBarEl = feedback.progressBarEl;
    this.stopBtns.push(feedback.stopInline);
    this.registerDomEvent(feedback.stopInline, "click", () => this.requestStopAll());
    this.savedEl = feedback.savedEl;
    this.staleBannerEl = feedback.staleBannerEl;
    this.staleUpdateBtn = feedback.staleUpdateBtn;
    this.registerDomEvent(this.staleUpdateBtn, "click", () => {
      void this.process();
    });
    this.rawDetailsEl = feedback.rawDetailsEl;
    this.rawPreEl = feedback.rawPreEl;

    this.processBtn = top.actionsEl.createEl("button", {
      cls: "mod-cta evolucion-top-process",
      text: tr("Procesar"),
      attr: { type: "button", title: tr("Procesar la cama actual") },
    });
    top.actionsEl.insertBefore(this.processBtn, top.menuBtn);
    this.handoffToolbarBtn = top.actionsEl.createEl("button", {
      cls: "evolucion-icon-btn evolucion-handoff-top",
      attr: {
        type: "button",
        title: tr("Abrir la entrega de guardia (resumen de todas las camas)"),
        "aria-label": tr("Entrega de guardia"),
      },
    });
    setIcon(this.handoffToolbarBtn, "clipboard-list");
    this.handoffToolbarBtn.createSpan({
      cls: "evolucion-handoff-label",
      text: tr("Entrega de guardia"),
    });
    top.actionsEl.insertBefore(this.handoffToolbarBtn, top.menuBtn);

    const toolbar = chrome.createDiv({ cls: "evolucion-toolbar" });
    this.shortenBtn = toolbar.createEl("button", {
      cls: "evolucion-shorten-btn",
      text: tr("Acortar"),
    });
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
    const limitsToggleBtn = toolbar.createEl("button", {
      text: tr("Límites de texto"),
      cls: "evolucion-advanced-only",
    });
    limitsToggleBtn.setAttribute("aria-expanded", "false");

    this.fileInputEl = toolbar.createEl("input", {
      cls: "evolucion-visually-hidden",
      attr: { type: "file", accept: "image/*" },
    });
    this.fileInputEl.multiple = true;

    const inputWrap = shell.createDiv({ cls: "evolucion-input-wrap" });

    const prev = buildPrevInputSection(inputWrap);
    this.patientEl = prev.patientEl;
    this.inputEl = prev.inputEl;
    this.registerDomEvent(prev.introExampleBtn, "click", () => {
      void this.loadExample();
    });
    this.registerDomEvent(prev.pasteBtn, "click", () => {
      void this.pasteInputFromClipboard();
    });
    this.registerDomEvent(prev.copyBtn, "click", () => {
      void this.copyInputText(prev.copyBtn);
    });

    this.limitsPanel = new LimitsPanel(
      {
        columns: () => this.plugin.settings.columns,
        specFor: (key) => this.spec(key),
        updateCounter: (key) => this.updateCounter(key),
        saveSettings: () => this.plugin.saveSettings(),
        notify: (message) => new Notice(message, 4000),
      },
      inputWrap,
      limitsToggleBtn,
    );

    this.thumbsEl = inputWrap.createDiv({ cls: "evolucion-thumbs" });
    this.galleryBtn = inputWrap.createEl("button", {
      cls: "evolucion-gallery-btn",
      text: tr("Cargar desde Google Fotos o galería"),
      attr: {
        type: "button",
        title: tr("Cargar imágenes directo desde Google Fotos o la galería"),
      },
    });
    this.tokenChipEl = inputWrap.createDiv({ cls: "evolucion-token-chip" });

    const out = buildOutputSection(shell, this.plugin.settings.columns);
    this.plain = new PlainTextController({
      columns: () => this.plugin.settings.columns,
      columnText: (key) => this.boxes.get(key)?.textEl.value ?? "",
      setColumnText: (key, value) => {
        const box = this.boxes.get(key);
        if (!box) return;
        if (box.textEl.value !== value) {
          box.textEl.value = value;
          this.markCopied(key, false);
        }
        this.updateCounter(key);
      },
      patient: () => this.patientEl?.value ?? "",
      setPatient: (value) => {
        if (this.patientEl) this.patientEl.value = value;
      },
      activeBed: () => this.activeBed(),
      plainTextEl: () => this.plainTextEl,
      plainCopyBtn: () => this.plainCopyBtn,
      plainShareBtn: () => this.plainShareBtn,
      confirmIfUngrounded: (action) => this.confirmIfUngrounded(action),
      updateChecklist: () => this.updateChecklist(),
      updateActiveChipLabel: () => this.updateActiveChipLabel(),
      scheduleDraftSave: () => this.scheduleDraftSave(),
      scheduleNoteSync: (bed) => this.scheduleNoteSync(bed),
      flashCopied: (button, original) => this.flashCopied(button, original),
    });

    const emptyProcess = out.emptyProcessBtn;
    const emptyData = out.emptyDataBtn;
    this.registerDomEvent(emptyProcess, "click", () => {
      void this.process();
    });
    this.registerDomEvent(emptyData, "click", () => this.setStage("cargar"));
    for (const { key, box } of out.boxes) {
      this.boxes.set(key, box);
      this.registerDomEvent(box.copyBtn, "click", () => {
        void this.copyColumn(key);
      });
      this.registerDomEvent(box.menuBtn, "click", (event) => {
        this.openColumnMenu(event, key);
      });
      this.registerDomEvent(box.limitToggleEl, "click", () => {
        this.toggleColumnLimit(key);
      });
      this.registerDomEvent(box.textEl, "input", () => {
        this.markCopied(key, false);
        this.updateCounter(key);
        this.scheduleDraftSave();
        this.scheduleAutosize();
      });
      this.registerDomEvent(box.textEl, "blur", () => {
        this.commitHistorySnapshot("manual");
      });
      this.registerDomEvent(box.textEl, "scroll", () => {
        if (!box.mirrorEl.hidden) box.mirrorEl.scrollTop = box.textEl.scrollTop;
      });
      this.updateCounter(key);
    }
    this.reviewModeBtn = out.reviewModeBtn;
    this.historyBtn = out.historyBtn;
    this.undoBtn = out.undoBtn;
    this.historyEl = out.historyEl;
    this.registerDomEvent(this.reviewModeBtn, "click", () => {
      this.setReviewMode(!this.reviewMode);
    });
    this.registerDomEvent(this.historyBtn, "click", () => this.toggleHistoryPanel());
    this.registerDomEvent(this.undoBtn, "click", () => this.undoHistory());
    this.registerDomEvent(this.historyEl, "click", (event) => {
      const target = event.target as HTMLElement | null;
      const restore = target?.closest<HTMLElement>("[data-restore-version]");
      if (!restore) return;
      const index = Number.parseInt(restore.dataset.restoreVersion ?? "", 10);
      if (Number.isFinite(index)) this.restoreHistory(index);
    });
    this.checklistEl = out.checklistEl;
    this.reviewChipEl = out.reviewChipEl;
    this.reviewChipTextEl = out.reviewChipTextEl;
    this.reviewBodyEl = out.reviewBodyEl;
    this.registerDomEvent(this.reviewChipEl, "click", () => {
      this.reviewOpen = !this.reviewOpen;
      this.applyReviewOpen();
    });
    this.plainCopyBtn = out.plainCopyBtn;
    this.plainShareBtn = out.plainShareBtn;
    this.plainExpandBtn = out.plainExpandBtn;
    this.plainNoteLink = out.plainNoteLink;
    this.waBtn = out.waBtn;
    this.mailBtn = out.mailBtn;
    this.plainTextEl = out.plainTextEl;

    this.extrasPanel = new ExtrasPanel(
      {
        activeBed: () => this.activeBed(),
        extrasChanged: () => {
          this.updateActiveChipLabel();
          this.updateStaleBanner();
          this.scheduleDraftSave();
          this.scheduleAutosize();
        },
      },
      out.outputEl,
    );
    out.outputEl.insertBefore(this.extrasPanel.wrapEl, out.plainEl);

    this.registerDomEvent(this.patientEl, "input", () => {
      this.plain.updatePlainText();
      this.updateActiveChipLabel();
      this.scheduleDraftSave();
    });
    this.registerDomEvent(this.inputEl, "input", () => {
      this.updateActiveChipLabel();
      this.updateTokenChip();
      this.scheduleDraftSave();
      this.scheduleAutosize();
    });
    this.registerDomEvent(this.plainCopyBtn, "click", () => {
      void this.plain.copyPlain();
    });
    this.registerDomEvent(this.plainShareBtn, "click", () => {
      void this.plain.sharePlain();
    });
    this.registerDomEvent(this.plainExpandBtn, "click", () => {
      new PlainTextModal(
        this.app,
        this.plainTextEl.value,
        (value) => {
          this.plainTextEl.value = value;
          this.autosizeField(this.plainTextEl);
          this.plain.scheduleSync();
        },
        () => {
          this.plain.cancelScheduledSync();
          this.plain.syncToColumns();
          this.plain.updatePlainText();
        },
      ).open();
    });
    this.registerDomEvent(this.plainNoteLink, "click", (event) => {
      event.preventDefault();
      const path = this.plainNoteLink.dataset.path ?? "";
      const file = path ? this.app.vault.getAbstractFileByPath(path) : null;
      if (file instanceof TFile) {
        void this.app.workspace.getLeaf(true).openFile(file);
      } else {
        new Notice(tr("La nota ya no está en el vault."), 3000);
      }
    });
    this.registerDomEvent(this.plainTextEl, "input", () => {
      this.autosizeField(this.plainTextEl);
      this.plain.scheduleSync();
    });
    this.registerDomEvent(this.plainTextEl, "blur", () => {
      this.plain.cancelScheduledSync();
      this.plain.syncToColumns();
      this.plain.updatePlainText();
    });
    this.registerDomEvent(this.waBtn, "click", () => {
      this.plain.openWhatsApp();
    });
    this.registerDomEvent(this.mailBtn, "click", () => {
      this.plain.openMail();
    });
    this.registerDomEvent(this.processBtn, "click", () => {
      void this.process();
    });
    this.registerDomEvent(this.galleryBtn, "click", () => {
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
    this.plain.applyShareVisibility();
    this.updateTokenChip();

    // Collapse the sticky header while reading; it expands while typing (keyboard/focus) and
    // uses a tested directional hysteresis/cooldown controller to avoid flapping.
    this.registerDomEvent(
      document,
      "scroll",
      (event) => {
        const target = event.target;
        const host =
          target instanceof HTMLElement
            ? target
            : this.contentEl.closest<HTMLElement>(".view-content") ?? this.contentEl;
        if (!host || !this.shellEl || !host.contains(this.shellEl)) return;
        const active = document.activeElement;
        const narrow = isNarrowPanelWidth(this.shellEl.clientWidth);
        const blocked =
          !narrow && Boolean(active) && isEditableElement(active) && this.shellEl.contains(active);
        const collapsed = this.topbarCollapse.handle(
          host.scrollTop,
          host.scrollHeight,
          host.clientHeight,
          Date.now(),
          blocked,
        );
        this.applyChromeCollapsed(collapsed && narrow);
      },
      { capture: true, passive: true },
    );
    this.registerDomEvent(this.shellEl, "focusin", (event) => {
      if (!isEditableElement(event.target)) return;
      if (isNarrowPanelWidth(this.shellEl?.clientWidth ?? 0)) return;
      this.expandChrome();
    });
    this.registerDomEvent(this.shellEl, "focusout", () => {
      if (isNarrowPanelWidth(this.shellEl?.clientWidth ?? 0)) return;
      this.topbarCollapse.reset();
    });
    const viewport = window.visualViewport;
    if (viewport) {
      const onViewportResize = (): void => {
        if (!isNarrowPanelWidth(this.shellEl?.clientWidth ?? 0)) this.expandChrome();
      };
      viewport.addEventListener("resize", onViewportResize);
      this.register(() => viewport.removeEventListener("resize", onViewportResize));
    }
    this.registerDomEvent(window, "resize", () => {
      if (!isNarrowPanelWidth(this.shellEl?.clientWidth ?? 0)) this.expandChrome();
    });
    this.register(() => document.body.classList.remove("evolucion-mobile-scroll"));

    this.ready = this.initBeds();
    await this.ready;
    this.scheduleAutosize();
    this.registerDomEvent(window, "resize", () => this.scheduleAutosize());
  }

  async onClose(): Promise<void> {
    document.body.classList.remove("evolucion-mobile-scroll");
    if (this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    if (this.noteSyncTimer !== null) {
      window.clearTimeout(this.noteSyncTimer);
      this.noteSyncTimer = null;
    }
    this.plain?.cancelScheduledSync();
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

  /* ---------- Cabecera colapsable y scroll ---------- */

  private applyChromeCollapsed(collapsed: boolean): void {
    this.shellEl?.classList.toggle("is-topbar-collapsed", collapsed);
    document.body.classList.toggle("evolucion-mobile-scroll", collapsed);
  }

  private expandChrome(): void {
    this.topbarCollapse.reset();
    this.applyChromeCollapsed(false);
  }

  private topScrollHost(): HTMLElement {
    const host = this.contentEl?.closest<HTMLElement>(".view-content");
    if (host) return host;
    return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
  }

  private resetScrollAndChrome(): void {
    this.expandChrome();
    const host = this.topScrollHost();
    if (host && host.scrollTop > 0) host.scrollTop = 0;
    if (typeof window.scrollY === "number" && window.scrollY > 0) window.scrollTo(0, 0);
  }

  private centerActiveNav(): void {
    const active = Array.from(this.navBtns.values()).find((btn) => btn.classList.contains("is-active"));
    const nav = active?.parentElement;
    if (!active || !nav) return;
    const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }

  /* ---------- Menús ---------- */

  private toggleColumnLimit(key: ColumnKey): void {
    const spec = this.spec(key);
    const nextEnabled = spec.limitEnabled === false;
    if (nextEnabled && spec.limit <= 0) {
      const fallback = DEFAULT_COLUMNS.find((item) => item.key === key);
      if (fallback) {
        spec.limit = fallback.limit;
        spec.unit = fallback.unit;
      }
    }
    spec.limitEnabled = nextEnabled;
    this.updateCounter(key);
    this.limitsPanel.syncFromSettings();
    void this.plugin.saveSettings();
  }

  private toggleHistoryPanel(force?: boolean): void {
    this.historyOpen = force ?? !this.historyOpen;
    this.historyEl.classList.toggle("evolucion-hidden", !this.historyOpen);
    this.historyBtn.setAttribute("aria-expanded", this.historyOpen ? "true" : "false");
    if (this.historyOpen) this.renderHistoryPanel();
  }

  private openColumnMenu(event: MouseEvent, key: ColumnKey): void {
    const spec = this.spec(key);
    const box = this.boxes.get(key);
    const over = box ? limitStatus(box.textEl.value, effectiveLimit(spec), spec.unit).over > 0 : false;
    this.showMenu(event, (menu) => {
      menu.addItem((item) =>
        item
          .setTitle(tr("Modo revisión"))
          .setIcon("scan-eye")
          .setChecked(this.reviewMode)
          .onClick(() => this.setReviewMode(!this.reviewMode)),
      );
      menu.addItem((item) =>
        item
          .setTitle(tr("Historial de cambios"))
          .setIcon("history")
          .onClick(() => this.toggleHistoryPanel()),
      );
      menu.addItem((item) =>
        item
          .setTitle(tr("Deshacer último cambio"))
          .setIcon("undo-2")
          .setDisabled(this.undoBtn.disabled)
          .onClick(() => this.undoHistory()),
      );
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle(tf("Límite de {title}", { title: spec.title }))
          .setIcon("ruler")
          .setChecked(spec.limitEnabled !== false)
          .onClick(() => this.toggleColumnLimit(key)),
      );
      if (over) {
        menu.addItem((item) =>
          item
            .setTitle(tr("Acortar con IA"))
            .setIcon("scissors")
            .setDisabled(this.busy)
            .onClick(() => {
              void this.shortenOverLimit();
            }),
        );
      }
    });
  }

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
    const host: MainMenuHost = {
      busy: this.busy,
      advanced: this.advancedMode,
      bedIndex: this.beds.findIndex((item) => item.id === bed?.id),
      bedCount: this.beds.length,
      needsKey: this.needsKey(),
      processPending: () => void this.processAll("pending"),
      startNewDay: () => this.startNewDay(),
      openRenameBed: () => this.openRenameBed(),
      loadExample: () => void this.loadExample(),
      openTemplateMenu: (evt, bedScoped) => this.openTemplateMenu(evt, bedScoped),
      moveBed: (delta) => this.moveBed(delta),
      processAllAgain: () => void this.processAll("all"),
      openExportAll: () => void this.openExportAll(),
      openLimitsFromMenu: () => this.openLimitsFromMenu(),
      requestClearBed: () => this.requestClearBed(),
      requestDeleteBed: () => this.requestDeleteBed(),
      openSettings: () => this.plugin.openSettings(),
      toggleAdvancedMode: () => this.toggleAdvancedMode(),
    };
    this.showMenu(event, (menu) => fillMainMenu(menu, host));
  }

  private openTemplateMenu(event: MouseEvent, bedScoped = false): void {
    const settings = this.plugin.settings;
    const bed = this.activeBed();
    const activeId = bedScoped ? (bed?.templateId ?? settings.templateId) : settings.templateId;
    this.showMenu(event, (menu) =>
      fillTemplateMenu(menu, {
        bedScoped,
        activeId,
        bedHasTemplate: Boolean(bed?.templateId),
        globalName: this.plugin.templateFor(settings.templateId).name,
        templates: this.plugin.templates,
        useGlobal: async () => {
          if (!bed) return;
          bed.templateId = undefined;
          await saveBed(bed);
          this.updateChecklist();
          new Notice(tf("Esta cama usa la plantilla global: {name}", { name: this.plugin.templateFor().name }));
        },
        choose: async (template) => {
          if (bedScoped && bed) {
            bed.templateId = template.id;
            await saveBed(bed);
            new Notice(tf("Plantilla de {bed}: {template}", { bed: bed.name, template: template.name }));
          } else {
            settings.templateId = template.id;
            await this.plugin.saveSettings();
          }
          this.updateChecklist();
        },
        openSettings: () => this.plugin.openSettings(),
      }),
    );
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
      el.setCssStyles({ height: "", overflowY: "" });
      return;
    }
    if (el.getClientRects().length === 0) return;
    el.setCssStyles({ height: "auto" });
    const isRecorrida = el === this.extrasPanel?.recorridaEl;
    const height = autoGrowHeight(el.scrollHeight, {
      isMainInput: el === this.inputEl,
      isEmpty: !el.value.trim(),
      minHeight: isRecorrida ? 104 : 24,
    });
    el.setCssStyles({ height: `${height}px`, overflowY: "hidden" });
  }

  private autosizeFields(): void {
    this.autosizeField(this.inputEl);
    this.autosizeField(this.extrasPanel?.recorridaEl);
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
    const base = tf("≈ {tokens} tokens de entrada (estimado){ctx}{warn}", {
      tokens: formatTokenCount(approx),
      ctx,
      warn,
    });
    const costUsd = estimateCostUsd(
      this.plugin.settings.model,
      approx,
      1200,
      this.plugin.settings.baseUrl,
      this.plugin.settings.customPrices,
    );
    const costText =
      costUsd === null
        ? ""
        : ` · ${tf("costo est. ≈ {cost}", { cost: formatUsd(costUsd) })}`;
    this.tokenChipEl.setText(base + costText);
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
    this.limitsPanel.openAndScroll();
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
    } else if (tab === "recorrida" || tab === "pendientes") {
      this.setStage(tab);
    } else {
      this.setResultTab(tab);
      this.setStage("resultado");
    }
    this.centerActiveNav();
    this.resetScrollAndChrome();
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
        if (this.suppressBedClick) return;
        void this.selectBed(bed.id);
      });
      chip.addEventListener("dblclick", () => {
        if (this.busy) return;
        this.openRenameBed();
      });
      chip.addEventListener("touchend", () => {
        if (this.busy || this.bedDragState) return;
        const now = Date.now();
        if (this.lastBedTapId === bed.id && now - this.lastBedTapAt < 350) {
          this.lastBedTapId = "";
          this.lastBedTapAt = 0;
          this.openRenameBed();
        } else {
          this.lastBedTapId = bed.id;
          this.lastBedTapAt = now;
        }
      });
      chip.addEventListener("pointerdown", (event) => {
        if (event.pointerType && event.pointerType !== "mouse") return;
        if (this.busy || event.button !== 0) return;
        this.startBedDrag(chip, event.clientX, "mouse");
      });
      chip.addEventListener(
        "touchstart",
        (event) => {
          if (this.busy || event.touches.length !== 1) return;
          this.startBedDrag(chip, event.touches[0].clientX, "touch");
        },
        { passive: true },
      );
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

  /** Applies an external change (e.g. from the handoff view) to this view's active bed. */
  applyExternalBed(bed: BedRecord): void {
    const index = this.beds.findIndex((item) => item.id === bed.id);
    if (index < 0) return;
    this.beds[index] = bed;
    if (this.activeBedId !== bed.id || !this.inputEl) return;
    this.patientEl.value = bed.patient;
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      const next = bed.columns[key] ?? "";
      if (box.textEl.value !== next) {
        box.textEl.value = next;
        this.markCopied(key, false);
      }
      this.updateCounter(key);
    }
    this.extrasPanel?.loadBed(bed);
    this.plain?.updatePlainText();
    this.updateActiveChipLabel();
    this.updateEmptyState();
    this.updateChecklist();
    this.scheduleAutosize();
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

  private clearBedDrag(): void {
    if (!this.bedDragState) return;
    if (this.bedDragState.timer !== null) window.clearTimeout(this.bedDragState.timer);
    this.bedDragState.chip?.classList.remove("is-dragging");
    this.bedsTabsEl?.classList.remove("is-dragging");
    this.bedDragState = null;
  }

  private startBedDrag(chip: HTMLButtonElement, clientX: number, kind: "mouse" | "touch"): void {
    if (this.bedDragState) this.clearBedDrag();
    this.bedDragState = { chip, startX: clientX, active: false, kind, timer: null };
    if (kind === "touch") {
      this.bedDragState.timer = window.setTimeout(() => this.beginBedDrag(), 280);
    }
  }

  private beginBedDrag(): void {
    const state = this.bedDragState;
    if (!state || state.active) return;
    if (this.busy) {
      this.clearBedDrag();
      return;
    }
    state.active = true;
    if (state.timer !== null) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
    state.chip.classList.add("is-dragging");
    this.bedsTabsEl?.classList.add("is-dragging");
  }

  private moveBedDrag(clientX: number): void {
    const state = this.bedDragState;
    if (!state || !state.active || !this.bedsTabsEl) return;
    const chip = state.chip;
    const chips = Array.from(
      this.bedsTabsEl.querySelectorAll<HTMLButtonElement>(".evolucion-bed:not(.evolucion-bed-add)"),
    );
    let before: HTMLButtonElement | null = null;
    for (const other of chips) {
      if (other === chip) continue;
      const rect = other.getBoundingClientRect();
      if (clientX < rect.left + rect.width / 2) {
        before = other;
        break;
      }
    }
    if (before) {
      if (chip.nextElementSibling !== before) this.bedsTabsEl.insertBefore(chip, before);
    } else {
      const add = this.bedsTabsEl.querySelector(".evolucion-bed-add");
      if (add) this.bedsTabsEl.insertBefore(chip, add);
      else this.bedsTabsEl.appendChild(chip);
    }
  }

  private onBedDragPointerMove(event: PointerEvent): void {
    const state = this.bedDragState;
    if (!state || state.kind !== "mouse") return;
    if (!state.active) {
      if (Math.abs(event.clientX - state.startX) < 6) return;
      this.beginBedDrag();
    }
    event.preventDefault();
    this.moveBedDrag(event.clientX);
  }

  private onBedDragTouchMove(event: TouchEvent): void {
    const state = this.bedDragState;
    if (!state || state.kind !== "touch") return;
    const x = event.touches[0]?.clientX ?? state.startX;
    if (!state.active) {
      if (Math.abs(x - state.startX) > 10) this.clearBedDrag();
      return;
    }
    if (event.cancelable) event.preventDefault();
    this.moveBedDrag(x);
  }

  private finishBedDrag(commit: boolean): void {
    const state = this.bedDragState;
    if (!state) return;
    const wasActive = state.active;
    this.clearBedDrag();
    if (!wasActive) return;
    this.suppressBedClick = true;
    window.setTimeout(() => {
      this.suppressBedClick = false;
    }, 80);
    if (!commit) {
      this.renderBedTabs();
      return;
    }
    const chips = Array.from(
      this.bedsTabsEl.querySelectorAll<HTMLButtonElement>(".evolucion-bed:not(.evolucion-bed-add)"),
    );
    const order = chips.map((el) => el.dataset.bedId ?? "");
    const byId = new Map(this.beds.map((bed) => [bed.id, bed]));
    const valid = order.length === this.beds.length && order.every((id) => byId.has(id));
    if (!valid) {
      this.renderBedTabs();
      return;
    }
    const unchanged = order.every((id, index) => this.beds[index]?.id === id);
    if (unchanged) {
      this.renderBedTabs();
      return;
    }
    const reordered = order.map((id) => byId.get(id)).filter((bed): bed is (typeof this.beds)[number] => Boolean(bed));
    reordered.forEach((bed, index) => {
      bed.order = index + 1;
    });
    this.beds = reordered;
    for (const bed of reordered) void saveBed(bed);
    this.renderBedTabs();
    this.updateActiveChipLabel();
    new Notice(tr("Cama movida."), 2000);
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
        markBedProcessed(bed, images);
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
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      box.textEl.value = bed.columns[key] ?? "";
      this.markCopied(key, false);
      this.updateCounter(key);
    }
    this.savedEl.empty();
    this.setPlainNoteLink(bed.note?.path ?? null);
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
    if (
      (!bed.history || !bed.history.length) &&
      COLUMN_KEYS.some((key) => (bed.columns[key] ?? "").trim().length > 0)
    ) {
      bed.history = pushHistory(bed.history, bed.columns, "ia");
      void saveBed(bed);
    }
    this.updateChecklist();
    this.renderHistoryTools();
    this.showSavedChip();
    this.extrasPanel.loadBed(bed);
    this.updateStaleBanner();
    this.scheduleAutosize();
  }

  private readDomIntoBed(bed: BedRecord): void {
    bed.input = this.inputEl?.value ?? "";
    bed.patient = this.patientEl?.value ?? "";
    bed.columns = this.currentColumns();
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
    this.resetScrollAndChrome();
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
    bed.recorrida = "";
    bed.pendientes = [];
    bed.includeRecorrida = true;
    bed.includePendientes = true;
    resetBedProcessing(bed);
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
    this.setPlainNoteLink(null);
    this.setStatus("");
    this.showRaw(null);
    bed.note = undefined;
    bed.processedSig = undefined;
    bed.history = [];
    this.readDomIntoBed(bed);
    await saveBed(bed);
    await clearBedImages(bed.id);
    this.updateActiveChipLabel();
    this.updateTokenChip();
    this.updateChecklist();
    this.updateEmptyState();
    this.extrasPanel.loadBed(bed);
    this.updateStaleBanner();
    this.scheduleAutosize();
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
    const beforeDay = this.currentColumns();
    if (COLUMN_KEYS.some((key) => beforeDay[key].trim())) {
      bed.history = pushHistory(bed.history, beforeDay, "dia");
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
    this.setPlainNoteLink(null);
    this.setStatus("");
    this.showRaw(null);
    bed.note = undefined;
    resetBedProcessing(bed);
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
    this.scheduleAutosize();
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

  /** Shows a local-only notice when the processed columns no longer match the included extras. */
  private updateStaleBanner(): void {
    if (!this.staleBannerEl) return;
    const bed = this.activeBed();
    const columns = this.currentColumns();
    const hasColumns = COLUMN_KEYS.some((key) => (columns[key] ?? "").trim().length > 0);
    const stale = isProcessedStale(bed, hasColumns);
    this.staleBannerEl.classList.toggle("evolucion-hidden", !stale);
    this.staleBannerEl.setAttribute("aria-hidden", stale ? "false" : "true");
  }

  private warnDailyBudget(): void {
    const budget = this.plugin.settings.dailyTokenBudget;
    if (!budget || budget <= 0) return;
    const provider = this.providerId();
    const usage = this.plugin.settings.usage[provider];
    const today = new Date().toISOString().slice(0, 10);
    const used = usage && usage.date === today ? usage.promptTokens + usage.completionTokens : 0;
    const approx = estimateRequestTokens(this.inputEl?.value ?? "", this.images.length) + 1200;
    if (used + approx > budget) {
      new Notice(
        tf(
          "Aviso: este pedido superaría el presupuesto diario de tokens ({used} usados + ~{approx} de este pedido > {budget}).",
          {
            used: formatTokenCount(used),
            approx: formatTokenCount(approx),
            budget: formatTokenCount(budget),
          },
        ),
        8000,
      );
    }
  }

  private updateFeedbackBox(): void {
    if (!this.feedbackEl) return;
    const hasContent = Array.from(this.feedbackEl.children).some((child) => {
      if (child.classList.contains("evolucion-hidden")) return false;
      if (child.classList.contains("evolucion-save-chip")) return false;
      if (child.classList.contains("evolucion-progress")) return true;
      return Boolean(child.textContent?.trim()) || Boolean(child.querySelector("a, button, ul, pre"));
    });
    this.feedbackEl.classList.toggle("has-content", hasContent);
  }

  private showSavedChip(): void {
    if (!this.saveChipEl) return;
    this.saveChipEl.setText(tr("Guardado ✓"));
    this.saveChipEl.removeClass("is-dirty");
    this.saveChipEl.addClass("is-saved");
  }

  private markSaveState(dirty: boolean): void {
    if (!this.saveChipEl) return;
    if (this.saveChipTimer !== null) window.clearTimeout(this.saveChipTimer);
    if (dirty) {
      this.saveChipEl.setText(tr("Guardando…"));
      this.saveChipEl.addClass("is-dirty");
      this.saveChipEl.removeClass("is-saved");
      this.saveChipTimer = window.setTimeout(() => {
        this.saveChipTimer = null;
        this.showSavedChip();
      }, 450);
    } else {
      this.showSavedChip();
    }
  }

  private onGlobalKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    const mod = event.metaKey || event.ctrlKey;
    if (mod && event.key === "Enter") {
      event.preventDefault();
      void this.process();
      return;
    }
    if (!event.altKey || mod) return;
    const target = event.target as HTMLElement | null;
    if (target && isEditableElement(target)) return;
    const key = (event.key || "").toLowerCase();
    if (key === "n") {
      event.preventDefault();
      this.startNewDay();
    } else if (key === "e") {
      event.preventDefault();
      void this.plugin.activateHandoffView();
    } else if (key === "r") {
      event.preventDefault();
      this.setReviewMode(!this.reviewMode);
    } else if (key === "z") {
      event.preventDefault();
      this.undoHistory();
    }
  }

  private persistDraft(): void {
    const bed = this.activeBed();
    if (!bed || !this.inputEl) return;
    this.readDomIntoBed(bed);
    void saveBed(bed);
    this.plugin.notifyHandoffViewsBed(bed);
    this.markSaveState(false);
  }

  private scheduleDraftSave(): void {
    this.markSaveState(true);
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
      this.updateCounter(spec.key);
    }
    this.limitsPanel?.syncFromSettings();
    this.renderBedTabs();
    this.updateChecklist();
  }

  private spec(key: ColumnKey): ColumnSpec {
    return this.plugin.columnSpec(key);
  }

  private updateCounter(key: ColumnKey): void {
    const box = this.boxes.get(key);
    if (!box) return;
    const spec = this.spec(key);
    const limit = effectiveLimit(spec);
    box.limitToggleEl.setAttribute("aria-checked", spec.limitEnabled === false ? "false" : "true");
    box.limitToggleEl.classList.toggle("is-off", spec.limitEnabled === false);
    const unitLabel = spec.unit === "words" ? tr("palabras") : tr("caracteres");
    const status = limitStatus(box.textEl.value, limit, spec.unit);
    const counter = box.counterEl;
    counter.removeClass("is-ok", "is-warn", "is-over");
    let tabStatus: ShareState = "ok";

    if (limit <= 0) {
      counter.setText(
        tf("{count} {unit} · sin límite", { count: status.count, unit: unitLabel }),
      );
      counter.addClass("is-ok");
    } else if (status.over > 0) {
      counter.setText(
        tf("{count} / {limit} {unit} · SOBRAN {over}", {
          count: status.count,
          limit,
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
          limit,
          unit: unitLabel,
          remaining: status.remaining,
        }),
      );
      const warnThreshold = Math.max(1, Math.ceil(limit * 0.1));
      const warn = status.remaining <= warnThreshold;
      counter.addClass(warn ? "is-warn" : "is-ok");
      tabStatus = warn ? "warn" : "ok";
    }
    const hasText = box.textEl.value.trim().length > 0;
    box.colEl.classList.toggle("is-over", hasText && tabStatus === "over");
    this.setTabStatus(key, hasText ? tabStatus : "");
    const anyOver = Array.from(this.boxes.values()).some((item) => item.colEl.classList.contains("is-over"));
    this.shellEl?.classList.toggle("has-over", anyOver);
    this.plain?.updatePlainText();
    this.updateChecklist();
    this.updateActiveChipLabel();
    this.updateEmptyState();
    this.scheduleAutosize();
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
    const violations = hasContent ? this.ungroundedNow() : [];
    if (hasContent) {
      for (const warning of guardianWarnings(violations)) {
        if (warnings.length >= 14) break;
        warnings.push(warning);
      }
    }
    this.updateColumnReviews(violations);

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


  private commitHistorySnapshot(origin: HistoryOrigin): void {
    const bed = this.activeBed();
    if (!bed) return;
    const cols = this.currentColumns();
    if (!COLUMN_KEYS.some((key) => cols[key].trim())) return;
    const before = bed.history?.length ?? 0;
    bed.history = pushHistory(bed.history, cols, origin);
    if ((bed.history?.length ?? 0) !== before) {
      void saveBed(bed);
      this.renderHistoryTools();
    }
  }

  private renderHistoryTools(): void {
    const bed = this.activeBed();
    const count = bed?.history?.length ?? 0;
    this.undoBtn.disabled = count < 2;
    this.historyBtn.setText(tr("Historial") + (count ? ` (${count})` : ""));
    this.historyBtn.setAttribute("aria-expanded", this.historyOpen ? "true" : "false");
    if (this.historyOpen) this.renderHistoryPanel();
  }

  private historyOriginLabel(origin: HistoryOrigin): string {
    if (origin === "ia") return tr("Generado por IA");
    if (origin === "dia") return tr("Nuevo día (base)");
    if (origin === "restore") return tr("Restaurado");
    return tr("Cambio manual");
  }

  private renderHistoryPanel(): void {
    this.historyEl.empty();
    const bed = this.activeBed();
    const history: HistoryVersion[] = bed?.history ?? [];
    const head = this.historyEl.createDiv({ cls: "evolucion-history-head" });
    head.createDiv({ cls: "evolucion-history-title", text: tr("Historial de versiones") });
    if (!history.length) {
      this.historyEl.createDiv({ cls: "evolucion-history-empty", text: tr("Todavía no hay versiones.") });
      return;
    }
    for (let index = history.length - 1; index >= 0; index--) {
      const version = history[index];
      const prev = index > 0 ? history[index - 1].columns : { diagnostico: "", evolucion: "", plan: "" };
      const item = this.historyEl.createDiv({ cls: "evolucion-history-item" });
      item.dataset.version = String(index);
      const meta = item.createDiv({ cls: "evolucion-history-meta" });
      const left = meta.createDiv({ cls: "evolucion-history-left" });
      left.createSpan({ text: new Date(version.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
      left.createSpan({
        cls: version.origin === "ia" ? "evolucion-history-badge" : "evolucion-history-badge is-manual",
        text: this.historyOriginLabel(version.origin),
      });
      const restore = meta.createEl("button", {
        cls: "evolucion-history-restore",
        text: tr("Restaurar"),
        attr: { type: "button", "data-restore-version": String(index) },
      });
      restore.addEventListener("click", (event) => {
        event.stopPropagation();
        this.restoreHistory(index);
      });
      const diff = diffColumns(prev, version.columns);
      for (const key of COLUMN_KEYS) {
        if (!hasChanges(diff[key])) continue;
        item.createDiv({ cls: "evolucion-diff-col", text: this.spec(key).title.toUpperCase() });
        const box = item.createDiv({ cls: "evolucion-diff" });
        for (const line of diff[key]) {
          if (line.type === "same") continue;
          const cls =
            "diff-line " +
            (line.type === "del" ? "is-del" : "is-add" + (version.origin === "ia" ? " is-ai" : ""));
          box.createSpan({ cls, text: (line.type === "del" ? "− " : "+ ") + line.text });
        }
      }
    }
  }

  private applyHistoryVersion(columns: Columns): void {
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      box.textEl.value = columns[key] ?? "";
      this.markCopied(key, false);
      this.updateCounter(key);
    }
    const bed = this.activeBed();
    if (bed) {
      bed.columns = {
        diagnostico: columns.diagnostico ?? "",
        evolucion: columns.evolucion ?? "",
        plan: columns.plan ?? "",
      };
    }
    this.plain.updatePlainText();
    this.updateChecklist();
    this.renderHistoryTools();
    this.scheduleAutosize();
  }

  private restoreHistory(index: number): void {
    const bed = this.activeBed();
    if (!bed || !bed.history) return;
    const target = bed.history[index];
    if (!target) return;
    bed.history = bed.history.slice(0, index + 1);
    this.applyHistoryVersion(target.columns);
    void saveBed(bed);
    this.renderHistoryTools();
    new Notice(tr("Versión restaurada."), 2500);
  }

  private undoHistory(): void {
    const bed = this.activeBed();
    if (!bed || !bed.history || bed.history.length < 2) {
      new Notice(tr("No hay versiones para deshacer."), 2500);
      return;
    }
    const previous = bed.history[bed.history.length - 2];
    if (!previous) return;
    bed.history = bed.history.slice(0, bed.history.length - 1);
    this.applyHistoryVersion(previous.columns);
    void saveBed(bed);
    this.renderHistoryTools();
    new Notice(tr("Versión restaurada."), 2500);
  }

  private escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  private fillReviewMirror(mirrorEl: HTMLElement, text: string, violations: GuardianViolation[]): void {
    mirrorEl.empty();
    const tokens: string[] = [];
    for (const violation of violations) {
      if (violation.token && !tokens.includes(violation.token)) tokens.push(violation.token);
    }
    tokens.sort((a, b) => b.length - a.length);
    if (!tokens.length) {
      mirrorEl.setText(text);
      return;
    }
    const matcher = new RegExp("(" + tokens.map((token) => this.escapeRegExp(token)).join("|") + ")", "gi");
    const lookup = new Set(tokens.map((token) => token.toUpperCase()));
    const parts = text.split(matcher);
    for (const part of parts) {
      if (!part) continue;
      if (lookup.has(part.toUpperCase())) {
        mirrorEl.createEl("mark", { cls: "evolucion-review-hit", text: part });
      } else {
        mirrorEl.appendChild(document.createTextNode(part));
      }
    }
    if (text.endsWith("\n")) mirrorEl.appendChild(document.createTextNode(" "));
  }

  private setReviewMode(enabled: boolean): void {
    this.reviewMode = enabled;
    this.reviewModeBtn?.setAttribute("aria-pressed", enabled ? "true" : "false");
    this.updateColumnReviews();
  }

  private updateColumnReviews(violations?: GuardianViolation[]): void {
    const list = violations ?? this.ungroundedNow();
    for (const key of COLUMN_KEYS) {
      const box = this.boxes.get(key);
      if (!box) continue;
      const mine = list.filter((v) => v.column === key);
      const active = this.reviewMode && mine.length > 0;
      box.colEl.classList.toggle("has-ungrounded", active);
      box.colEl.classList.toggle("is-reviewing", active);
      box.reviewEl.empty();
      box.reviewEl.hidden = true;
      if (!active) {
        box.mirrorEl.hidden = true;
        box.mirrorEl.empty();
        continue;
      }
      box.mirrorEl.hidden = false;
      this.fillReviewMirror(box.mirrorEl, box.textEl.value, mine);
      box.mirrorEl.scrollTop = box.textEl.scrollTop;
    }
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
    this.setReviewMode(true);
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

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.processBtn.disabled = busy;
    this.processAllBtn.disabled = busy;
    this.shortenBtn.disabled = busy;
    this.galleryBtn.disabled = busy;
    this.exportAllBtn.disabled = busy;
    this.handoffToolbarBtn.disabled = busy;
    if (this.staleUpdateBtn) this.staleUpdateBtn.disabled = busy;
    this.bedsEl?.classList.toggle("is-busy", busy);
    this.processBtn.setText(busy ? tr("Procesando…") : tr("Procesar"));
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
      this.progressBarEl.setCssStyles({ width: "0%" });
      this.progressEl.setAttribute("aria-valuenow", "0");
      return;
    }
    this.progressEl.classList.remove("evolucion-hidden");
    const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
    this.progressBarEl.setCssStyles({ width: `${pct}%` });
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

  private setPlainNoteLink(path: string | null): void {
    if (!path) {
      this.plainNoteLink.empty();
      this.plainNoteLink.removeAttribute("data-path");
      this.plainNoteLink.addClass("evolucion-hidden");
      return;
    }
    this.plainNoteLink.setText(noteDisplayTitle(path));
    this.plainNoteLink.setAttr("data-path", path);
    this.plainNoteLink.setAttr("title", tr("Abrir nota en el vault"));
    this.plainNoteLink.removeClass("evolucion-hidden");
  }

  private showSaved(file: TFile): void {
    this.savedEl.empty();
    this.setPlainNoteLink(file.path);
  }

  private renderThumbs(): void {
    this.thumbsEl.empty();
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

    this.galleryBtn.disabled = true;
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
      this.galleryBtn.disabled = this.busy;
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
    this.warnDailyBudget();
    this.setBusy(true);
    this.setStatus("");
    this.showRaw(null);
    this.savedEl.empty();
    this.setPlainNoteLink(null);
    const model = this.plugin.settings.model;
    this.setStatus(
      this.images.length
        ? tf("Procesando con {model} (texto + {n} imagen(es))…", { model, n: this.images.length })
        : tf("Procesando con {model}…", { model }),
    );

    try {
      this.commitHistorySnapshot("manual");
      const template = this.activeTemplate();
      const activeBefore = this.activeBed();
      const extras = activeBefore;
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
        bed.history = pushHistory(bed.history, result.columns, "ia");
        this.rememberNote(bed, result);
        markBedProcessed(bed, this.images);
        this.pendingIds.delete(bed.id);
        this.updateStaleBanner();
        void saveBed(bed);
      }
      this.setStatus("");
      if (result.savedFile) this.showSaved(result.savedFile);
      this.setStage("resultado");
      this.setResultTab("evolucion");
      this.renderHistoryTools();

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
    this.setPlainNoteLink(null);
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
          const result = await this.plugin.runPipeline(
            bed.input,
            images,
            bed.patient.trim(),
            bed.name,
            bed.templateId,
            extras,
          );
          if (COLUMN_KEYS.some((key) => (bed.columns[key] ?? "").trim())) {
            bed.history = pushHistory(bed.history, bed.columns, "manual");
          }
          bed.columns = { ...result.columns };
          bed.history = pushHistory(bed.history, result.columns, "ia");
          bed.updatedAt = Date.now();
          markBedProcessed(bed, images);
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
      const limit = effectiveLimit(spec);
      if (!box || limit <= 0) return false;
      return limitStatus(box.textEl.value, limit, spec.unit).over > 0;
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
      this.plain.updatePlainText();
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
    new Notice(tf("{title} copiado.", { title: this.spec(key).title }));
  }
}
