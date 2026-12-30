import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type EvolucionPlugin from "./main";
import type { ColumnSpec } from "./core";
import { DEFAULT_COLUMNS, PROVIDER_PRESETS, mergeColumnSpecs, providerIdFor } from "./core";
import {
  fetchQuota,
  listModels,
  modelInfoFor,
  testConnection,
  type ModelInfo,
  type QuotaInfo,
  type RateLimits,
} from "./ai";
import { exportAllData, importAllData, parseBackupJson } from "./draft";
import { saveBackupFile } from "./notes";
import {
  DEFAULT_TEMPLATE_ID,
  builtinTemplates,
  type ClinicalTemplate,
  type TemplateSystem,
} from "./templates";
import {
  DEFAULT_TEMPLATES_FOLDER,
  deleteVaultTemplate,
  listAllTemplates,
  saveTemplateToVault,
} from "./templateStore";

export interface ProviderUsageDay {
  date: string;
  requests: number;
  promptTokens: number;
  completionTokens: number;
}

export type UsageLedger = Record<string, ProviderUsageDay>;

export interface ModelsCache {
  providerId: string;
  fetchedAt: string;
  models: ModelInfo[];
}

export interface StoredRateLimits {
  providerId: string;
  at: string;
  limits: RateLimits;
}

export interface EvolucionSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  columns: ColumnSpec[];
  extraInstructions: string;
  autoShorten: boolean;
  leadWithChanges: boolean;
  showClinicalDays: boolean;
  saveNote: boolean;
  notesFolder: string;
  activeBedId: string;
  providerKeys: Record<string, string>;
  modelCache: ModelsCache | null;
  usage: UsageLedger;
  rateLimits: StoredRateLimits | null;
  dailyTokenBudget: number;
  templateId: string;
  templatesFolder: string;
  /** UI preferences (previously localStorage). */
  advancedMode: boolean;
  handoffFontSize: number;
  handoffColWidths: number[] | null;
}

export const DEFAULT_SETTINGS: EvolucionSettings = {
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  apiKey: "",
  model: "gemini-2.5-flash",
  temperature: 0,
  columns: DEFAULT_COLUMNS,
  extraInstructions: "",
  autoShorten: true,
  leadWithChanges: true,
  showClinicalDays: true,
  saveNote: true,
  notesFolder: "Evoluciones",
  activeBedId: "",
  providerKeys: {},
  modelCache: null,
  usage: {},
  rateLimits: null,
  dailyTokenBudget: 0,
  templateId: DEFAULT_TEMPLATE_ID,
  templatesFolder: DEFAULT_TEMPLATES_FOLDER,
  advancedMode: false,
  handoffFontSize: 11,
  handoffColWidths: null,
};

function sanitizeProviderKeys(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== "object") return out;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === "string" && key.trim()) out[key.trim()] = value.trim();
  }
  return out;
}

function sanitizeUsage(input: unknown): UsageLedger {
  const out: UsageLedger = {};
  if (!input || typeof input !== "object") return out;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const record = value as Record<string, unknown>;
    if (typeof record.date !== "string") continue;
    out[key] = {
      date: record.date,
      requests: typeof record.requests === "number" ? record.requests : 0,
      promptTokens: typeof record.promptTokens === "number" ? record.promptTokens : 0,
      completionTokens:
        typeof record.completionTokens === "number" ? record.completionTokens : 0,
    };
  }
  return out;
}

function sanitizeModelCache(input: unknown): ModelsCache | null {
  if (!input || typeof input !== "object") return null;
  const record = input as Record<string, unknown>;
  if (typeof record.providerId !== "string" || !Array.isArray(record.models)) return null;
  const models: ModelInfo[] = [];
  for (const raw of record.models as unknown[]) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.id !== "string" || !item.id) continue;
    models.push({
      id: item.id,
      name: typeof item.name === "string" && item.name ? item.name : item.id,
      provider: typeof item.provider === "string" ? item.provider : record.providerId,
      contextWindow: typeof item.contextWindow === "number" ? item.contextWindow : undefined,
      maxOutput: typeof item.maxOutput === "number" ? item.maxOutput : undefined,
      vision: typeof item.vision === "boolean" ? item.vision : undefined,
      inputPricePerM:
        typeof item.inputPricePerM === "number" ? item.inputPricePerM : undefined,
      outputPricePerM:
        typeof item.outputPricePerM === "number" ? item.outputPricePerM : undefined,
    });
  }
  return {
    providerId: record.providerId,
    fetchedAt: typeof record.fetchedAt === "string" ? record.fetchedAt : "",
    models,
  };
}

function sanitizeRateLimits(input: unknown): StoredRateLimits | null {
  if (!input || typeof input !== "object") return null;
  const record = input as Record<string, unknown>;
  if (typeof record.providerId !== "string" || !record.limits) return null;
  const limits = record.limits as Record<string, unknown>;
  const out: RateLimits = {};
  for (const key of [
    "limitTokens",
    "remainingTokens",
    "limitRequests",
    "remainingRequests",
  ] as const) {
    if (typeof limits[key] === "number") out[key] = limits[key] as number;
  }
  if (typeof limits.resetTokens === "string") out.resetTokens = limits.resetTokens;
  if (typeof limits.resetRequests === "string") out.resetRequests = limits.resetRequests;
  return {
    providerId: record.providerId,
    at: typeof record.at === "string" ? record.at : "",
    limits: out,
  };
}

export function mergeSettings(
  loaded: Partial<EvolucionSettings> | null | undefined,
): EvolucionSettings {
  const defaults: EvolucionSettings = {
    ...DEFAULT_SETTINGS,
    columns: mergeColumnSpecs(null),
    providerKeys: {},
    usage: {},
  };
  if (!loaded || typeof loaded !== "object") return defaults;
  const temperature =
    typeof loaded.temperature === "number" && Number.isFinite(loaded.temperature)
      ? Math.min(1, Math.max(0, loaded.temperature))
      : defaults.temperature;
  const budget =
    typeof loaded.dailyTokenBudget === "number" &&
    Number.isFinite(loaded.dailyTokenBudget) &&
    loaded.dailyTokenBudget >= 0
      ? Math.floor(loaded.dailyTokenBudget)
      : defaults.dailyTokenBudget;
  return {
    baseUrl: typeof loaded.baseUrl === "string" ? loaded.baseUrl : defaults.baseUrl,
    apiKey: typeof loaded.apiKey === "string" ? loaded.apiKey : defaults.apiKey,
    model: typeof loaded.model === "string" ? loaded.model : defaults.model,
    temperature,
    columns: mergeColumnSpecs(loaded.columns),
    extraInstructions:
      typeof loaded.extraInstructions === "string"
        ? loaded.extraInstructions
        : defaults.extraInstructions,
    autoShorten:
      typeof loaded.autoShorten === "boolean" ? loaded.autoShorten : defaults.autoShorten,
    leadWithChanges:
      typeof loaded.leadWithChanges === "boolean"
        ? loaded.leadWithChanges
        : defaults.leadWithChanges,
    showClinicalDays:
      typeof loaded.showClinicalDays === "boolean"
        ? loaded.showClinicalDays
        : defaults.showClinicalDays,
    saveNote: typeof loaded.saveNote === "boolean" ? loaded.saveNote : defaults.saveNote,
    notesFolder:
      typeof loaded.notesFolder === "string" && loaded.notesFolder.trim()
        ? loaded.notesFolder.trim()
        : defaults.notesFolder,
    activeBedId: typeof loaded.activeBedId === "string" ? loaded.activeBedId : "",
    providerKeys: sanitizeProviderKeys(loaded.providerKeys),
    modelCache: sanitizeModelCache(loaded.modelCache),
    usage: sanitizeUsage(loaded.usage),
    rateLimits: sanitizeRateLimits(loaded.rateLimits),
    dailyTokenBudget: budget,
    templateId:
      typeof loaded.templateId === "string" && loaded.templateId.trim()
        ? loaded.templateId.trim()
        : defaults.templateId,
    templatesFolder:
      typeof loaded.templatesFolder === "string" && loaded.templatesFolder.trim()
        ? loaded.templatesFolder.trim()
        : defaults.templatesFolder,
    advancedMode:
      typeof loaded.advancedMode === "boolean" ? loaded.advancedMode : defaults.advancedMode,
    handoffFontSize:
      typeof loaded.handoffFontSize === "number" &&
      Number.isFinite(loaded.handoffFontSize) &&
      loaded.handoffFontSize >= 7 &&
      loaded.handoffFontSize <= 24
        ? loaded.handoffFontSize
        : defaults.handoffFontSize,
    handoffColWidths:
      Array.isArray(loaded.handoffColWidths) &&
      loaded.handoffColWidths.length === 4 &&
      loaded.handoffColWidths.every(
        (value) => typeof value === "number" && Number.isFinite(value) && value >= 30,
      )
        ? loaded.handoffColWidths.slice()
        : null,
  };
}

/** SecretStorage id (lowercase alphanumeric + dashes) for a provider's API key. */
export function secretIdForProvider(providerId: string): string {
  const safe = providerId
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return `evolucion-ai-key-${safe || "custom"}`;
}

/** Settings payload safe to write to data.json: API keys live in Obsidian SecretStorage. */
export function settingsForStorage(settings: EvolucionSettings): Record<string, unknown> {
  const copy = { ...settings } as Partial<EvolucionSettings>;
  delete copy.apiKey;
  delete copy.providerKeys;
  return copy as Record<string, unknown>;
}

/** Key stored for a provider; falls back to the legacy single apiKey for the active provider. */
export function providerKeyFor(settings: EvolucionSettings, providerId?: string): string {
  const active = providerIdFor(settings.baseUrl);
  const id = providerId ?? active;
  if (Object.prototype.hasOwnProperty.call(settings.providerKeys, id)) {
    return settings.providerKeys[id] ?? "";
  }
  return id === active ? settings.apiKey : "";
}

export function setProviderKey(
  settings: EvolucionSettings,
  providerId: string,
  key: string,
): void {
  const trimmed = key.trim();
  settings.providerKeys[providerId] = trimmed;
  if (providerIdFor(settings.baseUrl) === providerId) settings.apiKey = trimmed;
}

export function providerName(id: string): string {
  return PROVIDER_PRESETS.find((preset) => preset.id === id)?.name ?? id;
}

export function formatTokenCount(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString("es-AR");
}

export function parseSystemsEditor(text: string): TemplateSystem[] {
  const systems: TemplateSystem[] = [];
  for (const rawLine of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim().replace(/^[-*]\s+/, "");
    if (!line || line.startsWith("#")) continue;
    const colon = line.indexOf(":");
    const name = (colon >= 0 ? line.slice(0, colon) : line).trim().toUpperCase();
    const guide = colon >= 0 ? line.slice(colon + 1).trim() : "";
    if (name) systems.push({ name, guide });
  }
  return systems;
}

export function formatSystemsEditor(systems: TemplateSystem[]): string {
  return systems.map((system) => (system.guide ? `${system.name}: ${system.guide}` : system.name)).join("\n");
}

export class EvolucionSettingTab extends PluginSettingTab {
  private plugin: EvolucionPlugin;
  private templates: ClinicalTemplate[] = builtinTemplates();
  private templatesLoadedFor = "";
  private editorTemplateId = "";
  private quotaInfo: QuotaInfo | null = null;
  private editorDraft: {
    name: string;
    specialty: string;
    systems: string;
    instructions: string;
    omitEmpty: boolean;
    uppercase: boolean;
  } | null = null;

  constructor(app: App, plugin: EvolucionPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    this.render();
    const folder = this.plugin.settings.templatesFolder;
    if (this.templatesLoadedFor !== folder) {
      void this.reloadTemplates();
    }
  }

  private async reloadTemplates(): Promise<void> {
    const folder = this.plugin.settings.templatesFolder;
    this.templates = await listAllTemplates(this.app, folder);
    this.templatesLoadedFor = folder;
    this.plugin.templates = this.templates;
    this.render();
  }

  private selectedTemplate(): ClinicalTemplate {
    const id = this.editorTemplateId || this.plugin.settings.templateId;
    return (
      this.templates.find((template) => template.id === id) ??
      this.templates.find((template) => template.id === this.plugin.settings.templateId) ??
      this.templates.find((template) => template.id === DEFAULT_TEMPLATE_ID) ??
      this.templates[0]
    );
  }

  private loadEditorDraft(): void {
    const template = this.selectedTemplate();
    if (!template) return;
    this.editorDraft = {
      name: template.name,
      specialty: template.specialty,
      systems: formatSystemsEditor(template.systems),
      instructions: template.instructions.join("\n"),
      omitEmpty: template.omitEmpty,
      uppercase: template.uppercase,
    };
  }

  private modelInfo(): ModelInfo {
    const settings = this.plugin.settings;
    const provider = providerIdFor(settings.baseUrl);
    const cache = settings.modelCache;
    if (cache && cache.providerId === provider) {
      const found = cache.models.find((model) => model.id === settings.model);
      if (found) return found;
    }
    return modelInfoFor(provider, settings.model);
  }

  private async refreshModels(button?: { setDisabled(value: boolean): unknown; setButtonText(value: string): unknown }): Promise<void> {
    const settings = this.plugin.settings;
    const provider = providerIdFor(settings.baseUrl);
    const original = this.modelInfo();
    button?.setDisabled(true);
    button?.setButtonText("Actualizando…");
    try {
      const models = await listModels({
        baseUrl: settings.baseUrl,
        apiKey: providerKeyFor(settings, provider),
      });
      if (!models.length) {
        new Notice("El proveedor no devolvió modelos.", 5000);
        return;
      }
      settings.modelCache = {
        providerId: provider,
        fetchedAt: new Date().toISOString(),
        models: models.slice(0, 300),
      };
      await this.plugin.saveSettings();
      new Notice(`Modelos actualizados: ${models.length}.`, 4000);
      this.render();
    } catch (error) {
      new Notice(error instanceof Error ? error.message : String(error), 8000);
    } finally {
      button?.setDisabled(false);
      button?.setButtonText(original.id ? "Actualizar modelos" : "Actualizar");
    }
  }

  private render(): void {
    const { containerEl } = this;
    const settings = this.plugin.settings;
    const provider = providerIdFor(settings.baseUrl);
    const providerLabel = providerName(provider);
    containerEl.empty();

    /* ---------- Primeros pasos ---------- */
    new Setting(containerEl).setName("Primeros pasos").setHeading();
    new Setting(containerEl)
      .setName("Probá el plugin con datos ficticios")
      .setDesc(
        "1) Elegí proveedor, pegá tu API key y tocá «Probar conexión». 2) En el panel, «Cargar ejemplo» agrega una cama con datos ficticios. 3) Tocá Procesar y revisá DX, EVO y PLAN. 4) «Entrega de guardia» arma la tabla y exporta Word (.docx). Las API keys se guardan en SecretStorage de Obsidian, no en data.json.",
      )
      .addButton((button) =>
        button.setButtonText("Cargar ejemplo en el panel").onClick(() => {
          void this.plugin.activateView().then((view) => view?.loadExample());
        }),
      );

    /* ---------- API y modelo ---------- */
    new Setting(containerEl).setName("Proveedor y modelo").setHeading();

    new Setting(containerEl)
      .setName("Proveedor")
      .setDesc(
        "Cada proveedor guarda su propia API key, URL base y modelo. Cambiá de proveedor sin volver a pegar la clave.",
      )
      .addDropdown((dropdown) => {
        for (const preset of PROVIDER_PRESETS) dropdown.addOption(preset.id, preset.name);
        dropdown.setValue(provider);
        dropdown.onChange(async (value) => {
          const preset = PROVIDER_PRESETS.find((item) => item.id === value);
          if (!preset || !preset.baseUrl) return;
          settings.baseUrl = preset.baseUrl;
          settings.model = preset.model;
          settings.apiKey = settings.providerKeys[preset.id] ?? "";
          await this.plugin.saveSettings();
          this.render();
        });
      });

    new Setting(containerEl)
      .setName("URL base del API")
      .setDesc(
        "Endpoint compatible con OpenAI. Debe usar https:// (solo localhost/LAN y Ollama pueden usar http://). Por defecto Google Gemini (necesita clave de Google AI Studio). Otros: OpenAI https://api.openai.com/v1 · OpenRouter https://openrouter.ai/api/v1 · Ollama local http://localhost:11434/v1 · Ollama en tu Mac desde el Pixel http://IP-DE-TU-MAC:11434/v1",
      )
      .addText((text) => {
        text.inputEl.addClass("evolucion-setting-wide");
        text
          .setPlaceholder(DEFAULT_SETTINGS.baseUrl)
          .setValue(settings.baseUrl)
          .onChange(async (value) => {
            settings.baseUrl = value.trim();
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName(`API key de ${providerLabel}`)
      .setDesc(
        "Se guarda en el llavero seguro de Obsidian (SecretStorage), fuera de data.json y de Obsidian Sync. Dejala vacía si usás Ollama local.",
      )
      .addText((text) => {
        text.inputEl.type = "password";
        text.inputEl.autocomplete = "off";
        text.inputEl.addClass("evolucion-setting-wide");
        text
          .setPlaceholder("AIza…")
          .setValue(providerKeyFor(settings, provider))
          .onChange((value) => {
            this.plugin.saveProviderKey(provider, value);
          });
      });

    if (provider === "ollama") {
      new Setting(containerEl)
        .setName("Modelos locales con Ollama (MedGemma 2)")
        .setDesc(
          "1) Instalá Ollama y bajá el modelo: ollama pull medgemma2:e4b (4B, ~7 GB, corre con 8–12 GB de RAM) o ollama pull medgemma2:26b (MoE, ~18 GB, pide 24 GB+ de RAM). " +
            "2) Usá «Actualizar modelos» y elegí el que quieras; «Probar conexión» verifica que responda. " +
            "3) Subí el contexto en la app de Ollama (Settings → Context length, 16K o más) o arrancá con OLLAMA_CONTEXT_LENGTH=16384 ollama serve: por defecto usa 4K y puede cortar notas largas. " +
            "4) Para usarlo desde el Pixel en la misma Wi-Fi: arrancá Ollama con OLLAMA_HOST=0.0.0.0 ollama serve y poné en la URL base http://IP-DE-TU-MAC:11434/v1 (sin API key). " +
            "El modelo corre en tu equipo: los datos no salen de tu red, pero la velocidad y la calidad dependen de la RAM y del modelo elegido.",
        );
    }

    const cache = settings.modelCache;
    const providerModels = cache && cache.providerId === provider ? cache.models : [];
    const info = this.modelInfo();
    const infoChips: string[] = [
      `Modelo: ${settings.model || "—"}`,
      `Contexto: ${formatTokenCount(info.contextWindow)} tokens`,
      `Salida máxima: ${formatTokenCount(info.maxOutput)} tokens`,
      info.vision ? "Visión: sí (lee fotos)" : "Visión: no verificada",
    ];
    new Setting(containerEl)
      .setName("Modelo")
      .setDesc(infoChips.join(" · "))
      .addDropdown((dropdown) => {
        dropdown.addOption("", providerModels.length ? "Elegí un modelo…" : "Actualizá la lista…");
        for (const model of providerModels.slice(0, 200)) {
          const ctx = model.contextWindow
            ? ` · ${formatTokenCount(model.contextWindow)} ctx`
            : "";
          const vis = model.vision ? " · 👁" : "";
          dropdown.addOption(model.id, `${model.id}${ctx}${vis}`);
        }
        const known = providerModels.some((model) => model.id === settings.model);
        if (settings.model && !known) dropdown.addOption(settings.model, settings.model);
        dropdown.setValue(settings.model);
        dropdown.onChange(async (value) => {
          if (!value) return;
          settings.model = value;
          await this.plugin.saveSettings();
          this.render();
        });
      })
      .addButton((button) => {
        button.setButtonText("Actualizar modelos").onClick(async () => {
          await this.refreshModels(button);
        });
      });

    new Setting(containerEl)
      .setName("Modelo (editable)")
      .setDesc(
        "Para leer fotos de estudios tiene que ser un modelo con visión (p. ej. gemini-2.5-flash, gpt-4o, medgemma2:e4b o medgemma2:26b en Ollama). En Ollama usá el nombre exacto que muestra ollama list.",
      )
      .addText((text) => {
        text.inputEl.addClass("evolucion-setting-wide");
        text
          .setPlaceholder("gemini-2.5-flash")
          .setValue(settings.model)
          .onChange(async (value) => {
            settings.model = value.trim();
            await this.plugin.saveSettings();
          });
      });

    const usage = settings.usage[provider];
    const today = new Date().toISOString().slice(0, 10);
    const todayUsage = usage && usage.date === today ? usage : null;
    const usedToday = todayUsage
      ? todayUsage.promptTokens + todayUsage.completionTokens
      : 0;
    const budget = settings.dailyTokenBudget;
    const tokensLines: string[] = [];
    tokensLines.push(
      todayUsage
        ? `Consumo local de hoy: ${todayUsage.requests} solicitud(es) · ${formatTokenCount(todayUsage.promptTokens)} entrada + ${formatTokenCount(todayUsage.completionTokens)} salida = ${formatTokenCount(usedToday)} tokens.`
        : "Consumo local de hoy: sin solicitudes registradas todavía.",
    );
    if (budget > 0) {
      tokensLines.push(
        `Presupuesto diario: ${formatTokenCount(budget)} tokens · restante estimado: ${formatTokenCount(Math.max(0, budget - usedToday))}.`,
      );
    }
    const limits = settings.rateLimits;
    if (limits && limits.providerId === provider) {
      const parts: string[] = [];
      if (limits.limits.remainingTokens !== undefined) {
        parts.push(
          `${formatTokenCount(limits.limits.remainingTokens)}${limits.limits.limitTokens !== undefined ? ` / ${formatTokenCount(limits.limits.limitTokens)}` : ""} tokens restantes`,
        );
      }
      if (limits.limits.remainingRequests !== undefined) {
        parts.push(`${formatTokenCount(limits.limits.remainingRequests)} requests restantes`);
      }
      if (parts.length) {
        tokensLines.push(`Último request (${limits.at || "hoy"}): ${parts.join(" · ")}.`);
      }
    }
    if (provider === "openrouter") {
      tokensLines.push(
        this.quotaInfo
          ? this.quotaInfo.note
          : "OpenRouter informa saldo y crédito: usá «Consultar saldo».",
      );
    } else if (provider === "gemini") {
      tokensLines.push(
        "Google Gemini no expone la cuota restante por API: se muestra el consumo local y tu presupuesto diario (también podes configurar RPD/TPM en tu plan de AI Studio).",
      );
    } else if (provider === "ollama") {
      tokensLines.push(
        `Modelo local: sin costo ni cuota de tokens; el único límite es la ventana de contexto del modelo (${info.contextWindow ? `${formatTokenCount(info.contextWindow)} tokens` : "desconocida: actualizá la lista de modelos"}) y la memoria de tu equipo.`,
      );
    } else {
      tokensLines.push(
        "Si el proveedor envía cabeceras x-ratelimit-* en sus respuestas, el contador de arriba se completa solo.",
      );
    }

    const tokensBlock = containerEl.createDiv({ cls: "evolucion-setting-block" });
    new Setting(tokensBlock)
      .setName("Tokens disponibles y consumo")
      .setDesc(tokensLines.join(" "))
      .addButton((button) => {
        if (provider === "openrouter") {
          button.setButtonText("Consultar saldo").onClick(async () => {
            button.setDisabled(true);
            try {
              this.quotaInfo = await fetchQuota({
                baseUrl: settings.baseUrl,
                apiKey: providerKeyFor(settings, provider),
              });
              new Notice(this.quotaInfo?.note ?? "Sin datos de saldo.", 6000);
            } catch (error) {
              new Notice(error instanceof Error ? error.message : String(error), 8000);
            } finally {
              button.setDisabled(false);
              this.render();
            }
          });
        } else {
          button.setButtonText("Actualizar modelos").onClick(async () => {
            await this.refreshModels(button);
          });
        }
      });

    new Setting(containerEl)
      .setName("Presupuesto diario de tokens")
      .setDesc(
        "Tope estimado por día para tu control (0 = sin tope). El plugin cuenta los tokens que el proveedor informa en cada respuesta.",
      )
      .addText((text) => {
        text.inputEl.type = "number";
        text.inputEl.min = "0";
        text.inputEl.step = "1000";
        text.inputEl.addClass("evolucion-setting-limit");
        text.setValue(String(settings.dailyTokenBudget)).onChange(async (value) => {
          const parsed = Number.parseInt(value, 10);
          settings.dailyTokenBudget =
            Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Temperatura")
      .setDesc("Qué tan creativo es el modelo. Bajo = más fiel al texto original.")
      .addSlider((slider) =>
        slider
          .setLimits(0, 1, 0.1)
          .setValue(settings.temperature)
          .setDynamicTooltip()
          .onChange(async (value) => {
            settings.temperature = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Probar conexión")
      .setDesc("Envía un mensaje mínimo al modelo para verificar URL, clave y modelo.")
      .addButton((button) => {
        button.setButtonText("Probar").onClick(async () => {
          const original = button.buttonEl.textContent ?? "Probar";
          button.setDisabled(true);
          button.setButtonText("Probando…");
          try {
            const reply = await testConnection({
              baseUrl: settings.baseUrl,
              apiKey: providerKeyFor(settings, provider),
              model: settings.model,
            });
            new Notice(`Conexión OK: ${reply || "(respuesta vacía)"}`, 5000);
          } catch (error) {
            new Notice(
              error instanceof Error ? error.message : String(error),
              8000,
            );
          } finally {
            button.setDisabled(false);
            button.setButtonText(original);
          }
        });
      });

    /* ---------- Plantillas ---------- */
    new Setting(containerEl).setName("Plantillas por especialidad").setHeading();

    const activeTemplate = this.selectedTemplate();
    new Setting(containerEl)
      .setName("Plantilla activa")
      .setDesc(
        activeTemplate
          ? `${activeTemplate.specialty} · ${activeTemplate.systems.length} sistemas · ${activeTemplate.builtin ? "incluida en el plugin" : `nota del vault: ${activeTemplate.path ?? activeTemplate.name}`}${activeTemplate.omitEmpty ? " · omite sistemas sin datos" : " · muestra SIN DATOS REGISTRADOS"}${activeTemplate.uppercase ? " · MAYÚSCULAS" : ""}`
          : "Elegí la plantilla que define el orden de sistemas y las guías de la evolución.",
      )
      .addDropdown((dropdown) => {
        for (const template of this.templates) {
          dropdown.addOption(
            template.id,
            `${template.name}${template.source === "vault" ? " (vault)" : ""}`,
          );
        }
        dropdown.setValue(activeTemplate?.id ?? settings.templateId);
        dropdown.onChange(async (value) => {
          settings.templateId = value;
          this.editorTemplateId = "";
          this.editorDraft = null;
          await this.plugin.saveSettings();
          this.render();
        });
      })
      .addButton((button) => {
        button.setButtonText("Ver nota").onClick(() => {
          const template = this.selectedTemplate();
          if (!template?.path) return;
          const file = this.app.vault.getAbstractFileByPath(template.path);
          if (file) void this.app.workspace.getLeaf(true).openFile(file as never);
        });
      });

    new Setting(containerEl)
      .setName("Carpeta de plantillas en el vault")
      .setDesc(
        "Cada plantilla propia es una nota .md editable en esta carpeta (en la raíz de la bóveda) y se sincroniza con Obsidian Sync.",
      )
      .addText((text) => {
        text
          .setPlaceholder(DEFAULT_TEMPLATES_FOLDER)
          .setValue(settings.templatesFolder)
          .onChange(async (value) => {
            settings.templatesFolder = value.trim() || DEFAULT_TEMPLATES_FOLDER;
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("Editar o duplicar plantilla")
      .setDesc(
        "Elegí una plantilla para editarla. Las incluidas se pueden duplicar como nota nueva; las del vault se pueden modificar o borrar.",
      )
      .addDropdown((dropdown) => {
        const selected = this.selectedTemplate();
        for (const template of this.templates) {
          dropdown.addOption(
            template.id,
            `${template.name}${template.source === "vault" ? " (vault)" : ""}`,
          );
        }
        dropdown.setValue(selected?.id ?? settings.templateId);
        dropdown.onChange((value) => {
          this.editorTemplateId = value;
          this.editorDraft = null;
          this.render();
        });
      });

    if (!this.editorDraft) this.loadEditorDraft();
    const draft = this.editorDraft;
    const template = this.selectedTemplate();
    if (draft && template) {
      const block = containerEl.createDiv({ cls: "evolucion-setting-block evolucion-template-editor" });
      new Setting(block)
        .setName("Nombre de la plantilla")
        .addText((text) => {
          text.inputEl.addClass("evolucion-setting-wide");
          text.setValue(draft.name).onChange((value) => {
            draft.name = value;
          });
        });

      new Setting(block).setName("Especialidad").addText((text) => {
        text.setValue(draft.specialty).onChange((value) => {
          draft.specialty = value;
        });
      });

      new Setting(block)
        .setName("Sistemas (uno por línea: SISTEMA: guía)")
        .setDesc("El orden de las líneas es el orden en que salen en la Evolución. Ej.: HEMODINÁMICO: Estable o inestable; vasoactivos...")
        .addTextArea((area) => {
          area.inputEl.rows = Math.min(18, Math.max(6, template.systems.length + 2));
          area.inputEl.addClass("evolucion-setting-textarea");
          area.setValue(draft.systems).onChange((value) => {
            draft.systems = value;
          });
        });

      new Setting(block)
        .setName("Instrucciones de la plantilla (una por línea)")
        .addTextArea((area) => {
          area.inputEl.rows = 3;
          area.inputEl.addClass("evolucion-setting-textarea");
          area.setValue(draft.instructions).onChange((value) => {
            draft.instructions = value;
          });
        });

      new Setting(block)
        .setName("Omitir sistemas sin datos")
        .setDesc(
          "Desactivado: escribe SIN DATOS REGISTRADOS en los sistemas vacíos. Activado: omite la línea del sistema vacío.",
        )
        .addToggle((toggle) =>
          toggle.setValue(draft.omitEmpty).onChange((value) => {
            draft.omitEmpty = value;
          }),
        );

      new Setting(block)
        .setName("Escribir en MAYÚSCULAS")
        .addToggle((toggle) =>
          toggle.setValue(draft.uppercase).onChange((value) => {
            draft.uppercase = value;
          }),
        );

      const buildEdited = (name: string): ClinicalTemplate | null => {
        const systems = parseSystemsEditor(draft.systems);
        if (!systems.length) {
          new Notice("La plantilla necesita al menos un sistema (uno por línea).");
          return null;
        }
        return {
          id: template.source === "vault" ? template.id : `vault-${name}`,
          name,
          specialty: draft.specialty.trim() || "Personalizada",
          description: template.description,
          systems,
          omitEmpty: draft.omitEmpty,
          uppercase: draft.uppercase,
          leadWithChanges: template.leadWithChanges,
          showClinicalDays: template.showClinicalDays,
          instructions: draft.instructions
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean),
          studyRules: template.studyRules,
          builtin: false,
          source: "vault",
          path: template.path,
        };
      };

      const actions = block.createDiv({ cls: "evolucion-setting-actions" });
      if (template.source === "vault") {
        actions.createEl("button", { cls: "mod-cta", text: "Guardar cambios" }).addEventListener(
          "click",
          () => {
            void (async () => {
              const name = draft.name.trim() || template.name;
              const edited = buildEdited(name);
              if (!edited) return;
              await saveTemplateToVault(this.app, settings.templatesFolder, edited, template.path);
              await this.reloadTemplates();
              this.plugin.refreshViews();
              new Notice(`Plantilla actualizada: ${name}`, 4000);
            })();
          },
        );
        actions.createEl("button", { text: "Eliminar del vault" }).addEventListener("click", () => {
          void (async () => {
            await deleteVaultTemplate(this.app, template.path ?? "");
            if (settings.templateId === template.id) settings.templateId = DEFAULT_TEMPLATE_ID;
            await this.plugin.saveSettings();
            this.editorTemplateId = "";
            this.editorDraft = null;
            await this.reloadTemplates();
            new Notice("Plantilla eliminada.", 4000);
          })();
        });
      }
      actions.createEl("button", {
        cls: "mod-cta",
        text: "Guardar como plantilla nueva en el vault",
      }).addEventListener("click", () => {
        void (async () => {
          let name = draft.name.trim() || template.name;
          if (template.source === "vault" && name === template.name) {
            name = `${name} (copia)`;
          }
          const edited = buildEdited(name);
          if (!edited) return;
          edited.id = `vault-${name}`;
          edited.path = undefined;
          try {
            const file = await saveTemplateToVault(this.app, settings.templatesFolder, edited);
            await this.reloadTemplates();
            const saved = this.templates.find((item) => item.path === file.path);
            if (saved) {
              settings.templateId = saved.id;
              this.editorTemplateId = saved.id;
              this.editorDraft = null;
              await this.plugin.saveSettings();
            }
            this.plugin.refreshViews();
            new Notice(`Plantilla guardada en el vault: ${file.path}`, 5000);
            this.render();
          } catch (error) {
            new Notice(
              `No se pudo guardar la plantilla: ${error instanceof Error ? error.message : String(error)}`,
              6000,
            );
          }
        })();
      });
    }

    /* ---------- Columnas y límites ---------- */
    new Setting(containerEl).setName("Columnas y límites").setHeading();
    new Setting(containerEl).setDesc(
      "Cada columna tiene su título, la instrucción que recibe la IA y su límite máximo de extensión. Límite 0 = sin límite. El contador del panel usa la unidad elegida.",
    ).setClass("evolucion-setting-note");

    settings.columns.forEach((column, index) => {
      new Setting(containerEl)
        .setName(`Columna ${index + 1}: título`)
        .addText((text) => {
          text.setValue(column.title).onChange(async (value) => {
            const trimmed = value.trim();
            column.title = trimmed || DEFAULT_COLUMNS[index].title;
            await this.plugin.saveSettings();
          });
        });

      const block = containerEl.createDiv({ cls: "evolucion-setting-block" });
      new Setting(block)
        .setName("Instrucción para la IA")
        .setDesc("Qué debe contener esta columna y con qué formato.")
        .addTextArea((area) => {
          area.inputEl.rows = 3;
          area.inputEl.addClass("evolucion-setting-textarea");
          area.setValue(column.instruction).onChange(async (value) => {
            column.instruction = value;
            await this.plugin.saveSettings();
          });
        });

      new Setting(containerEl)
        .setName(`Límite de "${column.title}"`)
        .setDesc("0 = sin límite.")
        .addText((text) => {
          text.inputEl.type = "number";
          text.inputEl.min = "0";
          text.inputEl.step = "1";
          text.inputEl.addClass("evolucion-setting-limit");
          text.setPlaceholder("0").setValue(String(column.limit));
          text.onChange(async (value) => {
            const parsed = Number.parseInt(value, 10);
            column.limit =
              Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
            await this.plugin.saveSettings();
          });
          text.inputEl.addEventListener("blur", () => {
            text.setValue(String(column.limit));
          });
        })
        .addDropdown((dropdown) =>
          dropdown
            .addOption("chars", "Caracteres")
            .addOption("words", "Palabras")
            .setValue(column.unit)
            .onChange(async (value) => {
              column.unit = value === "words" ? "words" : "chars";
              await this.plugin.saveSettings();
            }),
        );
    });

    new Setting(containerEl).setName("Opciones").setHeading();

    new Setting(containerEl)
      .setName("Acortar automáticamente")
      .setDesc(
        "Si una columna supera su límite, el plugin hace una pasada extra de IA para acortarla, conservando diagnósticos, fechas, valores alterados, dosis y plan.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.autoShorten).onChange(async (value) => {
          settings.autoShorten = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Empezar cada sistema con lo nuevo")
      .setDesc(
        "En la Evolución, cada sistema (neurológico, hemodinámico, etc.) empieza directamente con los cambios respecto de las notas previas, si los hay; si no, con SIN CAMBIOS. Sin línea general de cambios.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.leadWithChanges).onChange(async (value) => {
          settings.leadWithChanges = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Días clínicos")
      .setDesc(
        "Agrega DÍA X DE INTERNACIÓN / DÍA X DE ANTIBIÓTICO cuando las fechas del texto lo permiten. Si el texto no alcanza, no se inventa.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.showClinicalDays).onChange(async (value) => {
          settings.showClinicalDays = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Guardar nota en el vault")
      .setDesc(
        "Guarda el resultado (3 columnas en mayúsculas) junto con el texto original y las fotos adjuntas. Nombre: YY-MM-DD + cama o paciente.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.saveNote).onChange(async (value) => {
          settings.saveNote = value;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Carpeta de notas")
      .setDesc("Carpeta del vault donde se guardan las notas y la subcarpeta adjuntos/.")
      .addText((text) => {
        text
          .setPlaceholder("Evoluciones")
          .setValue(settings.notesFolder)
          .onChange(async (value) => {
            settings.notesFolder = value.trim() || "Evoluciones";
            await this.plugin.saveSettings();
          });
      });

    const extraBlock = containerEl.createDiv({ cls: "evolucion-setting-block" });
    new Setting(extraBlock)
      .setName("Instrucciones adicionales")
      .setDesc(
        "Se agregan al final del prompt del sistema. Útil para ajustar estilo o agregar reglas propias del servicio.",
      )
      .addTextArea((area) => {
        area.inputEl.rows = 4;
        area.inputEl.addClass("evolucion-setting-textarea");
        area.setValue(settings.extraInstructions).onChange(async (value) => {
          settings.extraInstructions = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl).setName("Backup de camas").setHeading();

    new Setting(containerEl)
      .setName("Exportar camas a JSON")
      .setDesc(
        "Guarda todas las camas con sus borradores, columnas y fotos en Evoluciones/Exportadas/Backup camas <fecha>.json",
      )
      .addButton((button) =>
        button.setButtonText("Exportar JSON").onClick(async () => {
          button.setDisabled(true);
          try {
            await this.plugin.flushAllViews();
            const payload = await exportAllData();
            const file = await saveBackupFile(this.app, {
              notesFolder: settings.notesFolder,
              createdAt: new Date(),
              json: JSON.stringify(payload, null, 2),
            });
            new Notice(`Backup guardado: ${file.path}`, 6000);
          } catch (error) {
            new Notice(
              `No se pudo exportar: ${error instanceof Error ? error.message : String(error)}`,
              6000,
            );
          } finally {
            button.setDisabled(false);
          }
        }),
      );

    new Setting(containerEl)
      .setName("Importar camas desde JSON")
      .setDesc(
        "Reemplaza todas las camas actuales por las del backup. Pide confirmación antes de abrir el archivo.",
      )
      .addButton((button) => {
        let armed = false;
        let armTimer: number | null = null;
        const input = containerEl.createEl("input", {
          cls: "evolucion-visually-hidden",
          attr: { type: "file", accept: ".json,application/json" },
        });
        const disarm = (): void => {
          armed = false;
          if (armTimer !== null) {
            window.clearTimeout(armTimer);
            armTimer = null;
          }
          button.setButtonText("Importar JSON");
          button.buttonEl.removeClass("mod-warning");
        };
        input.addEventListener("change", () => {
          void (async () => {
            const file = input.files?.[0];
            input.value = "";
            if (!file) return;
            try {
              const payload = parseBackupJson(await file.text());
              const count = await importAllData(payload);
              this.plugin.reloadViewBeds();
              new Notice(
                `Importadas ${count} camas. Se reemplazaron las camas actuales.`,
                6000,
              );
            } catch (error) {
              new Notice(
                `No se pudo importar: ${error instanceof Error ? error.message : String(error)}`,
                6000,
              );
            }
          })();
        });
        button.onClick(() => {
          if (!armed) {
            armed = true;
            button.setButtonText("¿Reemplazar camas?");
            button.setWarning();
            armTimer = window.setTimeout(() => {
              armTimer = null;
              disarm();
            }, 4000);
            return;
          }
          disarm();
          input.value = "";
          input.click();
        });
      });

    new Setting(containerEl)
      .setName("Restaurar columnas y opciones")
      .setDesc(
        "Vuelve a los valores por defecto sin tocar la URL base, las claves, el modelo ni las plantillas.",
      )
      .addButton((button) =>
        button
          .setButtonText("Restaurar")
          .setWarning()
          .onClick(async () => {
            const fresh = mergeSettings(null);
            this.plugin.settings = {
              ...fresh,
              baseUrl: settings.baseUrl,
              apiKey: settings.apiKey,
              model: settings.model,
              providerKeys: settings.providerKeys,
              templateId: settings.templateId,
              templatesFolder: settings.templatesFolder,
            };
            await this.plugin.saveSettings();
            new Notice("Columnas y opciones restauradas.");
            this.render();
          }),
      );
  }
}
