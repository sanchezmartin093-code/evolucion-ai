import { requestUrl } from "obsidian";
import type { ChatMessage } from "./core";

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

export interface ChatOptions {
  json?: boolean;
  timeoutMs?: number;
}

export const DEFAULT_TIMEOUT_MS = 120_000;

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

export function chatEndpoint(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
  if (!base) return "";
  if (/\/chat\/completions$/i.test(base)) return base;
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
  if (status === 401 || status === 403) return " Revisá la API key en Ajustes.";
  if (
    status === 400 &&
    /(api key|authorization|unauthorized|invalid.*key|missing.*key)/i.test(detail)
  ) {
    return " Revisá la API key en Ajustes.";
  }
  if (status === 404) return " Revisá la URL base y el nombre del modelo en Ajustes.";
  if (status === 429) return " Límite de uso o cuota agotada; probá más tarde o revisá tu plan.";
  return "";
}

function isRemoteProvider(baseUrl: string): boolean {
  const trimmed = baseUrl.trim();
  if (!/^https:\/\//i.test(trimmed)) return false;
  return !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(trimmed) && !/ollama/i.test(trimmed);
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

export async function chat(
  cfg: ChatConfig,
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<string> {
  const url = chatEndpoint(cfg.baseUrl);
  if (!url) throw new AIError("Falta la URL base del proveedor en Ajustes.");
  if (!cfg.model.trim()) throw new AIError("Falta el nombre del modelo en Ajustes.");
  if (!cfg.apiKey.trim() && isRemoteProvider(cfg.baseUrl)) {
    throw new AIError(
      "Falta la API key. Andá a Ajustes → Evolución AI → API key, pegala y probá de nuevo.",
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

  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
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
            `El proveedor tardó más de ${Math.round(timeoutMs / 1000)} s en responder. Revisá la conexión y reintentá.`,
          ),
      );
    } catch (error) {
      if (error instanceof AIError) throw error;
      throw new AIError(
        `No se pudo conectar con el proveedor (${error instanceof Error ? error.message : String(error)}). Revisá la conexión y la URL base.`,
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
      `Error del proveedor (${res.status}): ${detail}${statusHint(res.status, detail)}`,
      res.text.slice(0, 2000),
    );
  }

  let data: unknown;
  try {
    data = res.json;
  } catch {
    throw new AIError(
      "El proveedor devolvió una respuesta que no es JSON.",
      res.text.slice(0, 2000),
    );
  }

  const text = extractContent(data);
  if (!text) {
    throw new AIError("El modelo no devolvió texto.", JSON.stringify(data).slice(0, 2000));
  }
  return text;
}

export async function testConnection(cfg: ChatConfig): Promise<string> {
  const reply = await chat(
    { baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model: cfg.model },
    [{ role: "user", content: "Respondé únicamente: OK" }],
    {},
  );
  return reply.slice(0, 80);
}
