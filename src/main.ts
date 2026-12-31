import { Notice, Plugin, TFile, getLanguage } from "obsidian";
import type { ChatMessage, ColumnKey, ColumnSpec, Columns } from "./core";
import { PROVIDER_PRESETS, buildEvoExtrasBlock, providerIdFor, type EvolutionExtrasInput } from "./core";
import { resolveUiLanguage, setUiLanguage, tf, tr } from "./i18n";
import {
  EvolucionSettingTab,
  mergeSettings,
  providerKeyFor,
  secretIdForProvider,
  setProviderKey,
  settingsForStorage,
  type EvolucionSettings,
} from "./settings";
import { EvolucionView, VIEW_TYPE_EVOLUCION } from "./view";
import { HandoffView, VIEW_TYPE_ENTREGA } from "./handoffView";
import { chatWithMeta, remoteConsentHost, type ChatConfig, type ChatMeta } from "./ai";
import { RemoteConsentModal } from "./viewModals";
import { OnboardingModal } from "./onboarding";
import { builtinTemplates, findTemplate, type ClinicalTemplate } from "./templates";
import { listAllTemplates } from "./templateStore";
import { saveEvolucionNote, updateEvolucionNote } from "./notes";
import type { PendingImage } from "./images";
import type { BedRecord } from "./draft";
import type { GuardianReport } from "./guardians";
import {
  buildDonePendingHandoffBlock,
  buildHandoffSystemPrompt,
  buildHandoffUserPrompt,
  handoffSignature,
  joinHandoffPlanes,
  parseHandoffResponse,
  type HandoffData,
} from "./handoff";
import {
  runPipelineSteps,
  shortenColumnStep,
  specFor,
  type ChatFn,
  type PipelineConfig,
} from "./pipeline";

export interface PipelineResult {
  columns: Columns;
  savedFile: TFile | null;
  savedAttachments: TFile[];
  shortened: ColumnKey[];
  remainingOver: ColumnKey[];
  guardians: GuardianReport;
}

export default class EvolucionPlugin extends Plugin {
  declare settings: EvolucionSettings;
  templates: ClinicalTemplate[] = builtinTemplates();
  private views = new Set<EvolucionView>();
  private handoffViews = new Set<HandoffView>();

  async onload(): Promise<void> {
    await this.loadSettings();
    this.applyLanguage();
    await this.refreshTemplates();

    this.registerView(
      VIEW_TYPE_EVOLUCION,
      (leaf) => new EvolucionView(leaf, this),
    );
    this.registerView(
      VIEW_TYPE_ENTREGA,
      (leaf) => new HandoffView(leaf, this),
    );

    this.addRibbonIcon("stethoscope", tr("Evolución AI"), () => {
      void this.activateView();
    });

    this.addRibbonIcon("clipboard-list", tr("Entrega de guardia"), () => {
      void this.activateHandoffView();
    });

    this.addCommand({
      id: "open",
      name: tr("Abrir Evolución AI"),
      callback: () => {
        void this.activateView();
      },
    });

    this.addCommand({
      id: "open-handoff",
      name: tr("Abrir entrega de guardia"),
      callback: () => {
        void this.activateHandoffView();
      },
    });

    this.addCommand({
      id: "process-clipboard",
      name: tr("Procesar texto del portapapeles"),
      callback: () => {
        void this.processClipboard();
      },
    });

    this.addSettingTab(new EvolucionSettingTab(this.app, this));

    this.app.workspace.onLayoutReady?.(() => {
      if (this.settings.onboardingSeen) return;
      this.settings.onboardingSeen = true;
      void this.saveSettings();
      new OnboardingModal(this.app, this).open();
    });
  }

  onunload(): void {
    // Views and leaves are managed by Obsidian; detaching leaves here breaks the user's layout.
  }

  private secretStorage(): {
    getSecret(id: string): string | null;
    setSecret(id: string, value: string): void;
  } | null {
    try {
      const storage = (
        this.app as unknown as {
          secretStorage?: {
            getSecret?: (id: string) => string | null;
            setSecret?: (id: string, value: string) => void;
          };
        }
      ).secretStorage;
      if (
        storage &&
        typeof storage.getSecret === "function" &&
        typeof storage.setSecret === "function"
      ) {
        return storage as { getSecret(id: string): string | null; setSecret(id: string, value: string): void };
      }
    } catch {
      // fall through
    }
    return null;
  }

  async loadSettings(): Promise<void> {
    const loaded = (await this.loadData()) as Partial<EvolucionSettings> | null;
    this.settings = mergeSettings(loaded);
    const storage = this.secretStorage();

    // Legacy keys stored in data.json (pre-1.0) are migrated to SecretStorage.
    const legacy: Record<string, string> = {};
    if (loaded?.providerKeys && typeof loaded.providerKeys === "object") {
      for (const [id, value] of Object.entries(loaded.providerKeys)) {
        if (typeof value === "string" && value.trim()) legacy[id] = value.trim();
      }
    }
    if (typeof loaded?.apiKey === "string" && loaded.apiKey.trim()) {
      const active = providerIdFor(this.settings.baseUrl);
      if (!legacy[active]) legacy[active] = loaded.apiKey.trim();
    }

    if (storage) {
      const keys: Record<string, string> = {};
      for (const preset of PROVIDER_PRESETS) {
        const value = storage.getSecret(secretIdForProvider(preset.id));
        if (value && value.trim()) keys[preset.id] = value.trim();
      }
      let migrated = false;
      for (const [id, key] of Object.entries(legacy)) {
        if (!keys[id]) {
          try {
            storage.setSecret(secretIdForProvider(id), key);
            keys[id] = key;
            migrated = true;
          } catch {
            keys[id] = key;
          }
        }
      }
      this.settings.providerKeys = keys;
      this.settings.apiKey = keys[providerIdFor(this.settings.baseUrl)] ?? "";
      const hadLegacy =
        Boolean(loaded) &&
        (Object.prototype.hasOwnProperty.call(loaded, "apiKey") ||
          Object.prototype.hasOwnProperty.call(loaded, "providerKeys"));
      if (migrated || hadLegacy) await this.saveData(settingsForStorage(this.settings));
    } else {
      this.settings.providerKeys = { ...legacy };
      this.settings.apiKey = legacy[providerIdFor(this.settings.baseUrl)] ?? "";
    }
  }

  /** Stores the per-provider API key in Obsidian SecretStorage (never in data.json). */
  saveProviderKey(providerId: string, key: string): void {
    setProviderKey(this.settings, providerId, key);
    const storage = this.secretStorage();
    if (storage) {
      try {
        storage.setSecret(secretIdForProvider(providerId), key.trim());
      } catch (error) {
        new Notice(
          tf("No se pudo guardar la API key en SecretStorage: {error}", {
            error: error instanceof Error ? error.message : String(error),
          }),
          7000,
        );
      }
    }
    void this.saveSettings();
  }

  applyLanguage(): void {
    setUiLanguage(resolveUiLanguage(this.settings.language, getLanguage()));
  }

  async saveSettings(): Promise<void> {
    this.applyLanguage();
    await this.saveData(settingsForStorage(this.settings));
    this.refreshViews();
  }

  refreshViews(): void {
    for (const view of this.views) view.refreshFromSettings();
  }

  async refreshTemplates(): Promise<void> {
    try {
      this.templates = await listAllTemplates(this.app, this.settings.templatesFolder);
    } catch {
      this.templates = builtinTemplates();
    }
  }

  templateFor(templateId?: string | null): ClinicalTemplate {
    return findTemplate(this.templates, templateId || this.settings.templateId);
  }

  addViewInstance(view: EvolucionView): void {
    this.views.add(view);
  }

  removeViewInstance(view: EvolucionView): void {
    this.views.delete(view);
  }

  addHandoffView(view: HandoffView): void {
    this.handoffViews.add(view);
  }

  removeHandoffView(view: HandoffView): void {
    this.handoffViews.delete(view);
  }

  reloadHandoffViews(): void {
    for (const view of this.handoffViews) void view.reload();
  }

  /** Pushes a saved bed change to the open handoff views (linked fields). */
  notifyHandoffViewsBed(bed: BedRecord): void {
    for (const view of this.handoffViews) view.applyExternalBed(bed);
  }

  /** Pushes a handoff edit back to the open main views (same data source). */
  notifyMainViewsBed(bed: BedRecord): void {
    for (const view of this.views) view.applyExternalBed(bed);
  }

  async reloadViewBeds(): Promise<void> {
    await Promise.all(Array.from(this.views).map((view) => view.reloadBeds()));
  }

  async flushAllViews(): Promise<void> {
    await Promise.all(Array.from(this.views).map((view) => view.flushNow()));
  }

  /**
   * Explicit first-use confirmation before sending clinical text/images to a
   * remote provider host. Local/LAN endpoints and Ollama never prompt.
   */
  ensureRemoteConsent(): Promise<boolean> {
    const host = remoteConsentHost(this.settings.baseUrl);
    if (!host) return Promise.resolve(true);
    if (this.settings.remoteConsentHost === host) return Promise.resolve(true);
    return new Promise((resolve) => {
      let settled = false;
      new RemoteConsentModal(this.app, host, (accepted) => {
        if (settled) return;
        settled = true;
        if (accepted) {
          this.settings.remoteConsentHost = host;
          void this.saveSettings();
        }
        resolve(accepted);
      }).open();
    });
  }

  openSettings(): void {
    const setting = (
      this.app as unknown as {
        setting?: { open(): void; openTabById(id: string): void };
      }
    ).setting;
    if (!setting) {
      new Notice(tr("Abrí Ajustes → Evolución AI."), 5000);
      return;
    }
    setting.open();
    setting.openTabById(this.manifest.id);
  }

  /** Keeps the saved note in sync after manual edits or shortening. Best-effort. */
  async syncBedNote(bed: BedRecord): Promise<void> {
    const note = bed.note;
    if (!note || !this.settings.saveNote) return;
    try {
      await updateEvolucionNote(this.app, {
        path: note.path,
        createdAt: new Date(note.createdAt),
        model: note.model || this.settings.model,
        template: this.templateFor(bed.templateId).name,
        columns: bed.columns,
        specs: this.settings.columns,
        sourceText: bed.input,
        attachmentPaths: note.attachmentPaths,
        patientLabel: bed.patient,
        bedName: bed.name,
      });
    } catch {
      // Note sync is best-effort; the draft in IndexedDB is the source of truth.
    }
  }

  columnSpec(key: ColumnKey): ColumnSpec {
    return specFor(this.settings.columns, key);
  }

  private chatConfig(): ChatConfig {
    return {
      baseUrl: this.settings.baseUrl,
      apiKey: providerKeyFor(this.settings),
      model: this.settings.model,
      temperature: this.settings.temperature,
    };
  }

  /** Persists token usage and rate-limit headers reported by the provider. */
  private recordMeta(meta: ChatMeta): void {
    const provider = providerIdFor(this.settings.baseUrl);
    const today = new Date().toISOString().slice(0, 10);
    const previous = this.settings.usage[provider];
    const day =
      previous && previous.date === today
        ? { ...previous }
        : { date: today, requests: 0, promptTokens: 0, completionTokens: 0 };
    day.requests += 1;
    if (meta.usage) {
      day.promptTokens += meta.usage.promptTokens;
      day.completionTokens += meta.usage.completionTokens;
    }
    this.settings.usage[provider] = day;
    if (meta.rateLimits) {
      this.settings.rateLimits = {
        providerId: provider,
        at: new Date().toISOString(),
        limits: meta.rateLimits,
      };
    }
    void this.saveData(settingsForStorage(this.settings));
  }

  private chatFn(): ChatFn {
    return async (messages: ChatMessage[], opts?: { json?: boolean }) => {
      const result = await chatWithMeta(this.chatConfig(), messages, {
        json: opts?.json,
        onMeta: (meta) => this.recordMeta(meta),
      });
      return result.text;
    };
  }

  private pipelineConfig(template?: ClinicalTemplate | null): PipelineConfig {
    return {
      columns: this.settings.columns,
      extraInstructions: this.settings.extraInstructions,
      promptOptions: {
        leadWithChanges: this.settings.leadWithChanges,
        showClinicalDays: this.settings.showClinicalDays,
      },
      autoShorten: this.settings.autoShorten,
      template: template ?? this.templateFor(),
    };
  }

  async shortenText(key: ColumnKey, current: string, templateId?: string): Promise<string> {
    return shortenColumnStep(
      this.chatFn(),
      this.pipelineConfig(this.templateFor(templateId)),
      key,
      current,
    );
  }

  async runPipeline(
    input: string,
    images: PendingImage[],
    patientLabel = "",
    bedName = "",
    templateId?: string,
    extras?: EvolutionExtrasInput,
  ): Promise<PipelineResult> {
    const template = this.templateFor(templateId);
    // La recorrida y los pendientes hechos (si están incluidos) se envían al modelo para que
    // actualice diagnóstico, evolución y plan en una nueva corrida.
    const extrasText = buildEvoExtrasBlock(extras);
    const result = await runPipelineSteps({
      input,
      images: images.map((image) => ({
        name: image.name,
        dataUrl: image.dataUrl,
        date: image.date,
      })),
      config: this.pipelineConfig(template),
      chat: this.chatFn(),
      extras: extrasText,
    });

    let savedFile: TFile | null = null;
    let savedAttachments: TFile[] = [];
    if (this.settings.saveNote) {
      try {
        const saved = await saveEvolucionNote(this.app, {
          notesFolder: this.settings.notesFolder,
          createdAt: new Date(),
          model: this.settings.model,
          template: template.name,
          columns: result.columns,
          specs: this.settings.columns,
          sourceText: input,
          images: images.map((image) => ({
            name: image.name,
            dataUrl: image.dataUrl,
            date: image.date,
          })),
          patientLabel,
          bedName,
        });
        savedFile = saved.file;
        savedAttachments = saved.attachments;
      } catch (error) {
        new Notice(
          tf("No se pudo guardar la nota: {error}", {
            error: error instanceof Error ? error.message : String(error),
          }),
          6000,
        );
      }
    }

    return {
      columns: result.columns,
      savedFile,
      savedAttachments,
      shortened: result.shortened,
      remainingOver: result.remainingOver,
      guardians: result.guardians,
    };
  }

  /** Extracts the 4 guardia-handoff columns for one bed using the configured AI model. */
  async generateHandoff(bed: BedRecord): Promise<HandoffData> {
    const today = new Date();
    const template = this.templateFor(bed.templateId);
    const raw = await this.chatFn()(
      [
        { role: "system", content: buildHandoffSystemPrompt() },
        {
          role: "user",
          content: buildHandoffUserPrompt({
            bedName: bed.name,
            patient: bed.patient,
            sourceText: bed.input,
            columns: bed.columns,
            templateName: template.name,
            today,
          }),
        },
      ],
      { json: true },
    );
    const parsed = parseHandoffResponse(raw, {
      box: bed.name,
      today,
      patient: bed.patient,
      columns: bed.columns,
    });
    const pendingBlock =
      bed.includePendientes === false ? "" : buildDonePendingHandoffBlock(bed.pendientes);
    return {
      ...parsed,
      planes: joinHandoffPlanes(parsed.planes, pendingBlock),
      pendingBlock,
      updatedAt: Date.now(),
      sourceSig: handoffSignature(bed),
    };
  }

  async activateHandoffView(): Promise<HandoffView | null> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE_ENTREGA)[0];
    const leaf = existing ?? workspace.getLeaf(true);
    if (!existing) {
      await leaf.setViewState({ type: VIEW_TYPE_ENTREGA, active: true });
    }
    await workspace.revealLeaf(leaf);
    return leaf.view instanceof HandoffView ? leaf.view : null;
  }

  async activateView(bedId?: string): Promise<EvolucionView | null> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE_EVOLUCION)[0];
    const leaf = existing ?? workspace.getLeaf(true);
    if (!existing) {
      await leaf.setViewState({ type: VIEW_TYPE_EVOLUCION, active: true });
    }
    await workspace.revealLeaf(leaf);
    const view = leaf.view instanceof EvolucionView ? leaf.view : null;
    if (view && bedId) await view.openBed(bedId);
    return view;
  }

  private async processClipboard(): Promise<void> {
    let text: string;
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
    const view = await this.activateView();
    if (!view) return;
    await view.setInput(text);
    await view.process();
  }
}
