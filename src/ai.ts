import { requestUrl } from "obsidian";
import type { ChatMessage } from "./core";
import { providerIdFor } from "./core";
import { tr, tf } from "./i18n";

export class AIError extends Error {
  constructor(
    message: string,
    readonly detail = "",
  ) {
    super(message);
    this.name = "AIError";
  }
}

export interface ChatConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature?: number;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface RateLimits {
  limitTokens?: number;
  remainingTokens?: number;
  limitRequests?: number;
  remainingRequests?: number;
  resetTokens?: string;
  resetRequests?: string;
}

export interface ChatMeta {
  usage?: TokenUsage;
  rateLimits?: RateLimits;
}

export interface ChatOptions {
  json?: boolean;
  timeoutMs?: number;
  onMeta?: (meta: ChatMeta) => void;
}

export interface ChatResult {
  text: string;
  meta: ChatMeta;
}

export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  contextWindow?: number;
  maxOutput?: number;
  vision?: boolean;
  inputPricePerM?: number;
  outputPricePerM?: number;
}

export interface QuotaInfo {
  provider: string;
  limitUsd?: number;
  usedUsd?: number;
  remainingUsd?: number;
  freeTier?: boolean;
  note: string;
}

export const DEFAULT_TIMEOUT_MS = 120_000;
export const LOCAL_TIMEOUT_MS = 600_000;

export const CURATED_MODELS: Record<
  string,
  { contextWindow?: number; maxOutput?: number; vision?: boolean }
> = {
  "gemini-2.5-flash": { contextWindow: 1_048_576, maxOutput: 65_536, vision: true },
  "gemini-2.5-pro": { contextWindow: 1_048_576, maxOutput: 65_536, vision: true },
  "gemini-2.5-flash-lite": { contextWindow: 1_048_576, maxOutput: 65_536, vision: true },
  "gemini-2.0-flash": { contextWindow: 1_048_576, maxOutput: 8_192, vision: true },
  "google/gemini-2.5-flash": { contextWindow: 1_048_576, maxOutput: 65_536, vision: true },
  "google/gemini-2.5-pro": { contextWindow: 1_048_576, maxOutput: 65_536, vision: true },
  "google/gemini-2.0-flash-001": { contextWindow: 1_048_576, maxOutput: 8_192, vision: true },
  "gpt-4o": { contextWindow: 128_000, maxOutput: 16_384, vision: true },
  "gpt-4o-mini": { contextWindow: 128_000, maxOutput: 16_384, vision: true },
  "gpt-4.1": { contextWindow: 1_047_576, maxOutput: 32_768, vision: true },
  "gpt-4.1-mini": { contextWindow: 1_047_576, maxOutput: 32_768, vision: true },
  "gpt-4.1-nano": { contextWindow: 1_047_576, maxOutput: 32_768, vision: true },
  o3: { contextWindow: 200_000, maxOutput: 100_000, vision: true },
  "o4-mini": { contextWindow: 200_000, maxOutput: 100_000, vision: true },
  "llama3.2-vision": { contextWindow: 128_000, vision: true },
  "medgemma2:26b": { contextWindow: 262_144, vision: true },
  "medgemma2:e4b": { contextWindow: 131_072, vision: true },
  medgemma2: { contextWindow: 131_072, vision: true },
  "medgemma-2-26b": { contextWindow: 262_144, vision: true },
  "medgemma-2-e4b": { contextWindow: 131_072, vision: true },
  "medgemma:27b": { contextWindow: 131_072, vision: true },
  "medgemma:4b": { contextWindow: 131_072, vision: true },
  medgemma: { contextWindow: 131_072, vision: true },
  "meditron:70b": { contextWindow: 4_096 },
  "meditron:7b": { contextWindow: 2_048 },
  meditron: { contextWindow: 2_048 },
  biomistral: { contextWindow: 32_768 },
  marmoka: { contextWindow: 131_072 },
};

export const QUICK_MODELS: Record<string, string[]> = {
  gemini: [
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
  ],
  openai: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1"],
  openrouter: [
    "google/gemini-2.5-flash",
    "google/gemini-2.5-pro",
    "openai/gpt-4o-mini",
    "anthropic/claude-sonnet-4",
  ],
  ollama: ["medgemma2:e4b", "medgemma2:26b", "llama3.2-vision"],
  custom: [],
};

export function modelInfoFor(provider: string, modelId: string): ModelInfo {
  const id = modelId.trim();
  const exact = CURATED_MODELS[id];
  let curated = exact;
  if (!curated) {
    const key = Object.keys(CURATED_MODELS)
      .filter((name) => id.startsWith(name))
      .sort((a, b) => b.length - a.length)[0];
    if (key) curated = CURATED_MODELS[key];
  }
  return {
    id,
    name: id,
    provider,
    contextWindow: curated?.contextWindow,
    maxOutput: curated?.maxOutput,
    vision: curated?.vision,
  };
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout: () => Error,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(onTimeout()), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

export function isOllamaEndpoint(baseUrl: string): boolean {
  const base = baseUrl.trim();
  if (!base) return false;
  try {
    const url = new URL(base);
    const host = url.hostname.toLowerCase();
    if (/^[a-z0-9.-]+$/i.test(host)) {
      if (url.port === "11434") return true;
      return host === "ollama" || host.startsWith("ollama.") || host.includes(".ollama");
    }
    return false;
  } catch {
    return /:11434(?:\/|$)/i.test(base);
  }
}

/** Hostname that requires a first-use privacy confirmation, or "" for local/LAN/empty URLs. */
export function remoteConsentHost(baseUrl: string): string {
  const trimmed = baseUrl.trim();
  if (!trimmed) return "";
  if (isLocalEndpoint(trimmed)) return "";
  try {
    return new URL(trimmed).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** Rejects remote plain-HTTP endpoints so clinical data never travels unencrypted. */
export function assertSecureEndpoint(baseUrl: string): void {
  const trimmed = baseUrl.trim();
  if (!trimmed) throw new AIError(tr("Falta la URL base del proveedor en Ajustes."));
  let protocol = "";
  try {
    protocol = new URL(trimmed).protocol;
  } catch {
    throw new AIError(tr("La URL base del proveedor no es válida (debe empezar con https://)."));
  }
  if (protocol === "https:") return;
  if (protocol === "http:" && isLocalEndpoint(trimmed)) return;
  throw new AIError(
    tr("La URL base debe usar https:// para proteger los datos clínicos. Solo localhost, Ollama local o direcciones de tu red (LAN) pueden usar http://."),
  );
}

/** Localhost, LAN and Ollama hosts: no key needed and slower generation allowed. */
export function isLocalEndpoint(baseUrl: string): boolean {
  const base = baseUrl.trim();
  if (!base) return false;
  try {
    const host = new URL(base).hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (!host) return false;
    if (host === "localhost" || host === "::1" || host.endsWith(".local")) return true;
    // Docker/LAN single-label hostname for a local Ollama container.
    if (host === "ollama") return true;
    if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
    return false;
  } catch {
    return false;
  }
}

export function chatEndpoint(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
  if (!base) return "";
  if (/\/chat\/completions$/i.test(base)) return base;
  if (isOllamaEndpoint(base) && !/\/v1$/i.test(base)) {
    return `${base.replace(/\/api$/i, "")}/v1/chat/completions`;
  }
  return `${base}/chat/completions`;
}

export function errorDetail(text: string): string {
  const pick = (value: unknown): string | undefined => {
    if (typeof value === "string") return value.trim() || undefined;
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = pick(item);
        if (found) return found;
      }
      return undefined;
    }
    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const key of ["message", "detail", "error", "errors", "cause"]) {
        const found = pick(record[key]);
        if (found) return found;
      }
    }
    return undefined;
  };
  try {
    const found = pick(JSON.parse(text) as unknown);
    if (found) return found.slice(0, 400);
  } catch {
    // not JSON
  }
  return text.slice(0, 400);
}

function statusHint(status: number, detail = ""): string {
  if (status === 401 || status === 403) return tr(" Revisá la API key en Ajustes.");
  if (
    status === 400 &&
    /(api key|authorization|unauthorized|invalid.*key|missing.*key)/i.test(detail)
  ) {
    return tr(" Revisá la API key en Ajustes.");
  }
  if (status === 404) return tr(" Revisá la URL base y el nombre del modelo en Ajustes.");
  if (status === 429) return tr(" Límite de uso o cuota agotada; probá más tarde o revisá tu plan.");
  return "";
}

function isRemoteProvider(baseUrl: string): boolean {
  return !isLocalEndpoint(baseUrl) && /^https:\/\//i.test(baseUrl.trim());
}

function extractContent(data: unknown): string {
  const choices = (
    data as {
      choices?: Array<{ message?: { content?: unknown }; text?: unknown }>;
    }
  )?.choices;
  const choice = choices?.[0];
  const content: unknown = choice?.message?.content ?? choice?.text;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part: unknown) => {
        if (typeof part === "string") return part;
        const text = (part as { text?: unknown } | null)?.text;
        return typeof text === "string" ? text : "";
      })
      .join("")
      .trim();
  }
  return "";
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function extractUsage(data: unknown): TokenUsage | undefined {
  const record = data as { usage?: Record<string, unknown> } | null | undefined;
  const usage = record?.usage;
  if (!usage || typeof usage !== "object") return undefined;
  const prompt = toNumber(usage.prompt_tokens) ?? toNumber(usage.input_tokens);
  const completion = toNumber(usage.completion_tokens) ?? toNumber(usage.output_tokens);
  const total = toNumber(usage.total_tokens) ?? (prompt ?? 0) + (completion ?? 0);
  if (prompt === undefined && completion === undefined) return undefined;
  return {
    promptTokens: Math.round(prompt ?? 0),
    completionTokens: Math.round(completion ?? 0),
    totalTokens: Math.round(total),
  };
}

function headerValue(headers: unknown, name: string): string | undefined {
  if (!headers || typeof headers !== "object") return undefined;
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (key.toLowerCase() !== wanted) continue;
    if (typeof value === "string") return value;
    if (Array.isArray(value) && typeof value[0] === "string") return value[0];
    if (typeof value === "number") return String(value);
  }
  return undefined;
}

export function extractRateLimits(headers: unknown): RateLimits | undefined {
  const limits: RateLimits = {};
  const tokens = headerValue(headers, "x-ratelimit-limit-tokens");
  const remainingTokens = headerValue(headers, "x-ratelimit-remaining-tokens");
  const limitRequests = headerValue(headers, "x-ratelimit-limit-requests");
  const remainingRequests = headerValue(headers, "x-ratelimit-remaining-requests");
  const resetTokens = headerValue(headers, "x-ratelimit-reset-tokens");
  const resetRequests = headerValue(headers, "x-ratelimit-reset-requests");
  if (tokens !== undefined) limits.limitTokens = toNumber(tokens);
  if (remainingTokens !== undefined) limits.remainingTokens = toNumber(remainingTokens);
  if (limitRequests !== undefined) limits.limitRequests = toNumber(limitRequests);
  if (remainingRequests !== undefined) limits.remainingRequests = toNumber(remainingRequests);
  if (resetTokens !== undefined) limits.resetTokens = resetTokens;
  if (resetRequests !== undefined) limits.resetRequests = resetRequests;
  return Object.keys(limits).length ? limits : undefined;
}

export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.ceil(trimmed.length / 4);
}

/** Rough pre-send token estimate: text plus about 1.000 tokens per attached photo. */
export function estimateRequestTokens(text: string, imageCount: number): number {
  return estimateTokens(text) + Math.max(0, Math.floor(imageCount)) * 1000;
}

export async function chatWithMeta(
  cfg: ChatConfig,
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<ChatResult> {
  assertSecureEndpoint(cfg.baseUrl);
  const url = chatEndpoint(cfg.baseUrl);
  if (!url) throw new AIError(tr("Falta la URL base del proveedor en Ajustes."));
  if (!cfg.model.trim()) throw new AIError(tr("Falta el nombre del modelo en Ajustes."));
  if (!cfg.apiKey.trim() && isRemoteProvider(cfg.baseUrl)) {
    throw new AIError(
      tr("Falta la API key. Andá a Ajustes → Evolución AI → API key, pegala y probá de nuevo."),
    );
  }

  const payload: Record<string, unknown> = {
    model: cfg.model.trim(),
    messages,
  };
  if (typeof cfg.temperature === "number" && Number.isFinite(cfg.temperature)) {
    payload.temperature = cfg.temperature;
  }
  if (opts.json) payload.response_format = { type: "json_object" };

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.apiKey.trim()) headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;

  const local = isLocalEndpoint(cfg.baseUrl);
  const timeoutMs = opts.timeoutMs ?? (local ? LOCAL_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);
  const send = async (body: Record<string, unknown>) => {
    try {
      return await withTimeout(
        requestUrl({
          url,
          method: "POST",
          headers,
          body: JSON.stringify(body),
          throw: false,
        }),
        timeoutMs,
        () =>
          new AIError(
            local
              ? tf("El modelo local tardó más de {n} s en responder. Puede estar cargando en memoria o sin contexto suficiente; probá de nuevo o usá un modelo más chico.", { n: Math.round(timeoutMs / 1000) })
              : tf("El proveedor tardó más de {n} s en responder. Revisá la conexión y reintentá.", { n: Math.round(timeoutMs / 1000) }),
          ),
      );
    } catch (error) {
      if (error instanceof AIError) throw error;
      throw new AIError(
        tf("No se pudo conectar con el proveedor ({error}). Revisá la conexión y la URL base.", {
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  };

  let res = await send(payload);

  // Some OpenAI-compatible providers reject response_format; retry once without it.
  if (opts.json && res.status >= 400 && res.status < 500) {
    const detail = errorDetail(res.text);
    if (/response_format|json/i.test(detail)) {
      const retry = { ...payload };
      delete retry.response_format;
      res = await send(retry);
    }
  }

  if (res.status >= 400) {
    const detail = errorDetail(res.text);
    throw new AIError(
      tf("Error del proveedor ({status}): {detail}{hint}", {
        status: res.status,
        detail,
        hint: statusHint(res.status, detail),
      }),
      res.text.slice(0, 2000),
    );
  }

  let data: unknown;
  try {
    data = res.json;
  } catch {
    throw new AIError(
      tr("El proveedor devolvió una respuesta que no es JSON."),
      res.text.slice(0, 2000),
    );
  }

  const text = extractContent(data);
  if (!text) {
    throw new AIError(tr("El modelo no devolvió texto."), JSON.stringify(data).slice(0, 2000));
  }
  const meta: ChatMeta = {};
  const usage = extractUsage(data);
  if (usage) meta.usage = usage;
  const rateLimits = extractRateLimits((res as { headers?: unknown }).headers);
  if (rateLimits) meta.rateLimits = rateLimits;
  opts.onMeta?.(meta);
  return { text, meta };
}

export async function chat(
  cfg: ChatConfig,
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<string> {
  const result = await chatWithMeta(cfg, messages, opts);
  return result.text;
}

export async function testConnection(cfg: ChatConfig): Promise<string> {
  const reply = await chat(
    { baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model: cfg.model },
    [{ role: "user", content: "Respondé únicamente: OK" }],
    { timeoutMs: 180_000 },
  );
  return reply.slice(0, 80);
}

/* ============================================================
 * Catálogo de modelos
 * ============================================================ */

function chatBase(baseUrl: string): string {
  let base = baseUrl.trim().replace(/\/+$/, "");
  base = base.replace(/\/chat\/completions$/i, "");
  return base;
}

function ollamaRoot(baseUrl: string): string {
  return chatBase(baseUrl)
    .replace(/\/v1$/i, "")
    .replace(/\/api$/i, "");
}

async function postJson(
  url: string,
  body: unknown,
  timeoutMs = 8_000,
): Promise<{ status: number; data: unknown; text: string }> {
  let res;
  try {
    res = await withTimeout(
      requestUrl({
        url,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        throw: false,
      }),
      timeoutMs,
      () => new AIError("timeout"),
    );
  } catch (error) {
    throw error instanceof AIError
      ? error
      : new AIError(tf("No se pudo conectar con el proveedor ({error}).", { error: error instanceof Error ? error.message : String(error) }));
  }
  let data: unknown;
  try {
    data = res.json;
  } catch {
    data = null;
  }
  return { status: res.status, data, text: res.text };
}

async function getJson(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 20_000,
): Promise<{ status: number; data: unknown; text: string }> {
  let res;
  try {
    res = await withTimeout(
      requestUrl({ url, method: "GET", headers, throw: false }),
      timeoutMs,
      () => new AIError(tf("El proveedor tardó más de {n} s en listar modelos.", { n: Math.round(timeoutMs / 1000) })),
    );
  } catch (error) {
    if (error instanceof AIError) throw error;
    throw new AIError(
      tf("No se pudo conectar con el proveedor ({error}).", {
        error: error instanceof Error ? error.message : String(error),
      }),
    );
  }
  let data: unknown;
  try {
    data = res.json;
  } catch {
    data = null;
  }
  return { status: res.status, data, text: res.text };
}

function failModels(status: number, text: string): AIError {
  const detail = errorDetail(text);
  return new AIError(
    tf("No se pudieron listar los modelos ({status}): {detail}{hint}", {
      status,
      detail,
      hint: statusHint(status, detail),
    }),
    text.slice(0, 2000),
  );
}

function parseGeminiModels(data: unknown, provider: string): ModelInfo[] {
  const models = (data as { models?: Array<Record<string, unknown>> })?.models;
  if (!Array.isArray(models)) return [];
  const out: ModelInfo[] = [];
  for (const model of models) {
    const rawName = typeof model.name === "string" ? model.name : "";
    if (!rawName) continue;
    const methods = Array.isArray(model.supportedGenerationMethods)
      ? (model.supportedGenerationMethods as unknown[])
      : [];
    if (methods.length && !methods.includes("generateContent")) continue;
    const id = rawName.replace(/^models\//, "");
    out.push({
      id,
      name: typeof model.displayName === "string" && model.displayName ? model.displayName : id,
      provider,
      contextWindow: toNumber(model.inputTokenLimit),
      maxOutput: toNumber(model.outputTokenLimit),
      vision:
        /gemini/i.test(id) && !/(embedding|aqa|tts|image|audio|live|embed)/i.test(id),
    });
  }
  return out;
}

function parseOpenRouterModels(data: unknown, provider: string): ModelInfo[] {
  const list = (data as { data?: Array<Record<string, unknown>> })?.data;
  if (!Array.isArray(list)) return [];
  const out: ModelInfo[] = [];
  for (const item of list) {
    const id = typeof item.id === "string" ? item.id : "";
    if (!id) continue;
    const top = (item.top_provider ?? {}) as Record<string, unknown>;
    const arch = (item.architecture ?? {}) as Record<string, unknown>;
    const modalities = Array.isArray(arch.input_modalities)
      ? (arch.input_modalities as unknown[])
      : [];
    const pricing = (item.pricing ?? {}) as Record<string, unknown>;
    const promptPrice = toNumber(pricing.prompt);
    const completionPrice = toNumber(pricing.completion);
    out.push({
      id,
      name: typeof item.name === "string" && item.name ? item.name : id,
      provider,
      contextWindow: toNumber(item.context_length),
      maxOutput: toNumber(top.max_completion_tokens),
      vision: modalities.includes("image"),
      inputPricePerM: promptPrice !== undefined ? promptPrice * 1_000_000 : undefined,
      outputPricePerM: completionPrice !== undefined ? completionPrice * 1_000_000 : undefined,
    });
  }
  return out;
}

function parseGenericModels(data: unknown, provider: string): ModelInfo[] {
  const list = (data as { data?: Array<Record<string, unknown>> })?.data;
  if (!Array.isArray(list)) return [];
  const out: ModelInfo[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const id = typeof item.id === "string" ? item.id : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(modelInfoFor(provider, id));
  }
  return out;
}

const OLLAMA_VISION_HINT =
  /vision|llava|minicpm-v|qwen2\.5-vl|qwen3-vl|moondream|pixtral|medgemma|gemma\s?3|gemma3|:-vl|vl:/i;

export function parseOllamaModels(data: unknown, provider: string): ModelInfo[] {
  const list = (data as { models?: Array<Record<string, unknown>> })?.models;
  if (!Array.isArray(list)) return [];
  const out: ModelInfo[] = [];
  for (const item of list) {
    const id = typeof item.name === "string" ? item.name : typeof item.model === "string" ? item.model : "";
    if (!id) continue;
    const info = modelInfoFor(provider, id);
    if (!info.vision && OLLAMA_VISION_HINT.test(id)) info.vision = true;
    out.push(info);
  }
  return out;
}

export interface OllamaShowInfo {
  contextWindow?: number;
  vision?: boolean;
}

/** Reads context length and vision support from Ollama's /api/show payload. */
export function parseOllamaShow(data: unknown): OllamaShowInfo {
  const record = (data ?? {}) as Record<string, unknown>;
  const info = (record.model_info ?? {}) as Record<string, unknown>;
  const arch = typeof info["general.architecture"] === "string" ? (info["general.architecture"] as string) : "";
  let contextWindow =
    (arch ? toNumber(info[`${arch}.context_length`]) : undefined) ??
    toNumber(info["context_length"]) ??
    toNumber(info["general.context_length"]);
  if (contextWindow === undefined) {
    for (const [key, value] of Object.entries(info)) {
      if (!/\.context_length$/i.test(key)) continue;
      contextWindow = toNumber(value);
      if (contextWindow !== undefined) break;
    }
  }
  const caps = Array.isArray(record.capabilities) ? (record.capabilities as unknown[]) : [];
  const vision = caps.includes("vision") || Boolean(record.projector_info);
  return {
    contextWindow: contextWindow && contextWindow > 0 ? Math.round(contextWindow) : undefined,
    vision: caps.length || record.projector_info ? vision : undefined,
  };
}

const OLLAMA_SHOW_LIMIT = 16;

/** Enriches the first models with /api/show details; failures keep the curated fallback. */
async function enrichOllamaModels(root: string, models: ModelInfo[]): Promise<ModelInfo[]> {
  await Promise.all(
    models.slice(0, OLLAMA_SHOW_LIMIT).map(async (model) => {
      try {
        const res = await postJson(`${root}/api/show`, { model: model.id });
        if (res.status >= 400) return;
        const data = res.data ?? (res.text ? (JSON.parse(res.text) as unknown) : null);
        const shown = parseOllamaShow(data);
        if (shown.contextWindow !== undefined) model.contextWindow = shown.contextWindow;
        if (shown.vision !== undefined) model.vision = shown.vision;
      } catch {
        // keep curated info when /api/show is unavailable or slow
      }
    }),
  );
  return models;
}

/** Lists available models for the configured provider, including context limits when the API exposes them. */
export async function listModels(cfg: { baseUrl: string; apiKey: string }): Promise<ModelInfo[]> {
  const baseUrl = cfg.baseUrl.trim();
  if (!baseUrl) throw new AIError(tr("Falta la URL base del proveedor en Ajustes."));
  assertSecureEndpoint(baseUrl);
  const provider = providerIdFor(baseUrl);
  const key = cfg.apiKey.trim();

  if (/generativelanguage\.googleapis\.com/i.test(baseUrl)) {
    if (!key) throw new AIError(tr("Falta la API key de Google AI Studio en Ajustes."));
    const prefix = /^(https:\/\/generativelanguage\.googleapis\.com\/[^/]+\/)/i.exec(baseUrl);
    const root = prefix ? prefix[1] : "https://generativelanguage.googleapis.com/v1beta/";
    const url = `${root}models?pageSize=1000&key=${encodeURIComponent(key)}`;
    const res = await getJson(url, {});
    if (res.status >= 400) throw failModels(res.status, res.text);
    return parseGeminiModels(res.data, provider).sort((a, b) => a.id.localeCompare(b.id));
  }

  if (/openrouter\.ai/i.test(baseUrl)) {
    const headers: Record<string, string> = {};
    if (key) headers.Authorization = `Bearer ${key}`;
    const res = await getJson("https://openrouter.ai/api/v1/models", headers);
    if (res.status >= 400) throw failModels(res.status, res.text);
    return parseOpenRouterModels(res.data, provider).sort((a, b) => a.id.localeCompare(b.id));
  }

  if (provider === "ollama" || isOllamaEndpoint(baseUrl)) {
    const root = ollamaRoot(baseUrl);
    const res = await getJson(`${root}/api/tags`, {});
    if (res.status >= 400) throw failModels(res.status, res.text);
    const models = parseOllamaModels(res.data, "ollama").sort((a, b) => a.id.localeCompare(b.id));
    return enrichOllamaModels(root, models);
  }

  const headers: Record<string, string> = {};
  if (key) headers.Authorization = `Bearer ${key}`;
  const root = chatBase(baseUrl);
  const res = await getJson(`${root}/models`, headers);
  if (res.status >= 400) throw failModels(res.status, res.text);
  return parseGenericModels(res.data, provider).sort((a, b) => a.id.localeCompare(b.id));
}

/** Live balance/quota for providers that expose it (currently OpenRouter). */
export async function fetchQuota(cfg: {
  baseUrl: string;
  apiKey: string;
}): Promise<QuotaInfo | null> {
  if (!/openrouter\.ai/i.test(cfg.baseUrl)) return null;
  assertSecureEndpoint(cfg.baseUrl);
  if (!cfg.apiKey.trim()) throw new AIError(tr("Falta la API key de OpenRouter en Ajustes."));
  const res = await getJson("https://openrouter.ai/api/v1/key", {
    Authorization: `Bearer ${cfg.apiKey.trim()}`,
  });
  if (res.status >= 400) {
    const detail = errorDetail(res.text);
    throw new AIError(
      tf("No se pudo consultar la cuota ({status}): {detail}{hint}", {
        status: res.status,
        detail,
        hint: statusHint(res.status, detail),
      }),
    );
  }
  const data = ((res.data as { data?: Record<string, unknown> })?.data ?? {}) as Record<
    string,
    unknown
  >;
  const limit = toNumber(data.limit);
  const used = toNumber(data.usage);
  const remaining = toNumber(data.limit_remaining);
  const freeTier = typeof data.is_free_tier === "boolean" ? data.is_free_tier : undefined;
  let note: string;
  if (remaining !== undefined) {
    note = tf("Saldo restante: US$ {remaining}{limit}.", {
      remaining: remaining.toFixed(2),
      limit: limit !== undefined ? tf(" de US$ {limit}", { limit: limit.toFixed(2) }) : "",
    });
  } else if (limit === undefined) {
    note = tr("Sin límite de crédito configurado en OpenRouter.");
  } else {
    note = tr("OpenRouter no informó el saldo restante.");
  }
  if (used !== undefined) note += tf(" Usado: US$ {used}.", { used: used.toFixed(2) });
  return {
    provider: "openrouter",
    limitUsd: limit,
    usedUsd: used,
    remainingUsd: remaining,
    freeTier,
    note,
  };
}
