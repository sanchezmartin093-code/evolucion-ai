import type { ColumnSpec } from "./core";
import { DEFAULT_COLUMNS, PROVIDER_PRESETS, mergeColumnSpecs, providerIdFor } from "./core";
import type { ModelInfo, RateLimits } from "./ai";
import type { ModelPrice } from "./pricing";
import { DEFAULT_TEMPLATE_ID, type TemplateSystem } from "./templates";
import { DEFAULT_TEMPLATES_FOLDER } from "./templateStore";
import { tr, type LanguageSetting } from "./i18n";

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
  /** Interface language: auto (Obsidian locale), Spanish or English. */
  language: LanguageSetting;
  /** UI preferences (previously localStorage). */
  advancedMode: boolean;
  handoffFontSize: number;
  handoffColWidths: number[] | null;
  /** Remote provider host for which the user accepted sending clinical data. */
  remoteConsentHost: string;
  /** Whether the guided first-run onboarding was already shown. */
  onboardingSeen: boolean;
  /** Saved progress of the 3-step guided onboarding. */
  onboardingProgress: { connect: boolean; example: boolean; panel: boolean };
  /** User-configured prices per model (USD per 1M tokens) overriding the curated table. */
  customPrices: Record<string, ModelPrice>;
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
  language: "auto",
  advancedMode: false,
  handoffFontSize: 12,
  handoffColWidths: null,
  remoteConsentHost: "",
  onboardingSeen: false,
  onboardingProgress: { connect: false, example: false, panel: false },
  customPrices: {},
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

function sanitizeCustomPrices(input: unknown): Record<string, ModelPrice> {
  const out: Record<string, ModelPrice> = {};
  if (!input || typeof input !== "object") return out;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const item = value as Record<string, unknown>;
    const inputPrice = typeof item.input === "number" && Number.isFinite(item.input) && item.input >= 0 ? item.input : null;
    const outputPrice = typeof item.output === "number" && Number.isFinite(item.output) && item.output >= 0 ? item.output : null;
    if (inputPrice !== null && outputPrice !== null && key.trim()) {
      out[key.trim()] = { input: inputPrice, output: outputPrice };
    }
  }
  return out;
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
    language:
      loaded.language === "es" || loaded.language === "en" ? loaded.language : "auto",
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
    remoteConsentHost:
      typeof loaded.remoteConsentHost === "string"
        ? loaded.remoteConsentHost.trim().toLowerCase()
        : defaults.remoteConsentHost,
    onboardingSeen:
      typeof loaded.onboardingSeen === "boolean"
        ? loaded.onboardingSeen
        : defaults.onboardingSeen,
    onboardingProgress: {
      connect: Boolean(loaded.onboardingProgress?.connect),
      example: Boolean(loaded.onboardingProgress?.example),
      panel: Boolean(loaded.onboardingProgress?.panel),
    },
    customPrices: sanitizeCustomPrices(loaded.customPrices),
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
  return tr(PROVIDER_PRESETS.find((preset) => preset.id === id)?.name ?? id);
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

