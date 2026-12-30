import { beforeEach, describe, expect, it, vi } from "vitest";
import { requestUrl as obsidianRequestUrl } from "obsidian";

import {
  AIError,
  chat,
  chatWithMeta,
  errorDetail,
  estimateRequestTokens,
  extractRateLimits,
  extractUsage,
  fetchQuota,
  listModels,
} from "../src/ai";

const mockRequestUrl = obsidianRequestUrl as unknown as ReturnType<typeof vi.fn>;

const BASE = {
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  model: "gemini-2.5-flash",
};

describe("errorDetail", () => {
  it("reads the message from an array of errors (Gemini style)", () => {
    const raw = JSON.stringify([
      {
        error: {
          code: 400,
          message: "Missing or invalid Authorization header.",
          status: "INVALID_ARGUMENT",
        },
      },
    ]);
    expect(errorDetail(raw)).toBe("Missing or invalid Authorization header.");
  });

  it("reads the message from an object error and falls back to plain text", () => {
    expect(errorDetail(JSON.stringify({ error: { message: "Bad key" } }))).toBe("Bad key");
    expect(errorDetail(JSON.stringify({ message: "Cuota" }))).toBe("Cuota");
    expect(errorDetail("texto plano")).toBe("texto plano");
  });
});

describe("chat", () => {
  beforeEach(() => {
    mockRequestUrl.mockReset();
  });

  it("explains that the API key is missing before calling a remote provider", async () => {
    await expect(
      chat({ ...BASE, apiKey: "  " }, [{ role: "user", content: "hola" }]),
    ).rejects.toThrow(/Falta la API key/);
    expect(mockRequestUrl).not.toHaveBeenCalled();
  });

  it("allows a local provider without a key", async () => {
    const json = { choices: [{ message: { content: "OK" } }] };
    mockRequestUrl.mockResolvedValue({ status: 200, text: JSON.stringify(json), json });
    const reply = await chat(
      { baseUrl: "http://localhost:11434/v1", apiKey: "", model: "llama" },
      [{ role: "user", content: "hola" }],
    );
    expect(reply).toBe("OK");
    const call = mockRequestUrl.mock.calls[0][0] as { headers: Record<string, string> };
    expect(call.headers.Authorization).toBeUndefined();
  });

  it("turns a 400 array error into a readable message with the API key hint", async () => {
    mockRequestUrl.mockResolvedValue({
      status: 400,
      text: JSON.stringify([
        {
          error: {
            code: 400,
            message: "Missing or invalid Authorization header.",
            status: "INVALID_ARGUMENT",
          },
        },
      ]),
      json: null,
    });
    let caught: unknown;
    try {
      await chat({ ...BASE, apiKey: "AIza-falsa" }, [{ role: "user", content: "hola" }], {});
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AIError);
    expect((caught as Error).message).toBe(
      "Error del proveedor (400): Missing or invalid Authorization header. Revisá la API key en Ajustes.",
    );
    expect((caught as Error).message).not.toContain('"error"');
  });
});

describe("usage y rate limits", () => {
  beforeEach(() => {
    mockRequestUrl.mockReset();
  });

  it("extractUsage reads OpenAI-style and Anthropic-style usage", () => {
    expect(
      extractUsage({ usage: { prompt_tokens: 120, completion_tokens: 30, total_tokens: 150 } }),
    ).toEqual({ promptTokens: 120, completionTokens: 30, totalTokens: 150 });
    expect(extractUsage({ usage: { input_tokens: 10, output_tokens: 5 } })).toEqual({
      promptTokens: 10,
      completionTokens: 5,
      totalTokens: 15,
    });
    expect(extractUsage({})).toBeUndefined();
  });

  it("extractRateLimits reads headers case-insensitively", () => {
    expect(
      extractRateLimits({
        "X-RateLimit-Remaining-Tokens": "9000",
        "x-ratelimit-limit-tokens": 10000,
        "x-ratelimit-reset-tokens": "30s",
      }),
    ).toEqual({ remainingTokens: 9000, limitTokens: 10000, resetTokens: "30s" });
    expect(extractRateLimits({})).toBeUndefined();
  });

  it("chatWithMeta reports usage and rate limits through onMeta", async () => {
    const json = {
      choices: [{ message: { content: "OK" } }],
      usage: { prompt_tokens: 40, completion_tokens: 2 },
    };
    mockRequestUrl.mockResolvedValue({
      status: 200,
      text: JSON.stringify(json),
      json,
      headers: { "x-ratelimit-remaining-tokens": "5000", "x-ratelimit-limit-tokens": "6000" },
    });
    const meta: unknown[] = [];
    const result = await chatWithMeta(
      { ...BASE, apiKey: "AIza-test" },
      [{ role: "user", content: "hola" }],
      { onMeta: (value) => meta.push(value) },
    );
    expect(result.text).toBe("OK");
    expect(meta).toEqual([
      {
        usage: { promptTokens: 40, completionTokens: 2, totalTokens: 42 },
        rateLimits: { remainingTokens: 5000, limitTokens: 6000 },
      },
    ]);
  });

  it("estimates pre-send tokens from text and photos", () => {
    expect(estimateRequestTokens("", 0)).toBe(0);
    expect(estimateRequestTokens("a".repeat(400), 2)).toBe(100 + 2000);
  });
});

describe("catálogo de modelos", () => {
  beforeEach(() => {
    mockRequestUrl.mockReset();
  });

  it("lists Gemini models with context and output limits", async () => {
    mockRequestUrl.mockResolvedValue({
      status: 200,
      text: "{}",
      json: {
        models: [
          {
            name: "models/gemini-2.5-flash",
            displayName: "Gemini 2.5 Flash",
            inputTokenLimit: 1048576,
            outputTokenLimit: 65536,
            supportedGenerationMethods: ["generateContent", "countTokens"],
          },
          {
            name: "models/text-embedding-004",
            inputTokenLimit: 2048,
            supportedGenerationMethods: ["embedContent"],
          },
        ],
      },
    });
    const models = await listModels({ baseUrl: BASE.baseUrl, apiKey: "AIza-test" });
    expect(models).toHaveLength(1);
    expect(models[0]).toMatchObject({
      id: "gemini-2.5-flash",
      provider: "gemini",
      contextWindow: 1048576,
      maxOutput: 65536,
      vision: true,
    });
    const call = mockRequestUrl.mock.calls[0][0] as { url: string };
    expect(call.url).toContain("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000&key=AIza-test");
  });

  it("lists OpenRouter models with vision and price per million", async () => {
    mockRequestUrl.mockResolvedValue({
      status: 200,
      text: "{}",
      json: {
        data: [
          {
            id: "google/gemini-2.5-flash",
            name: "Gemini 2.5 Flash",
            context_length: 1048576,
            top_provider: { max_completion_tokens: 65536 },
            architecture: { input_modalities: ["text", "image"] },
            pricing: { prompt: "0.0000003", completion: "0.0000025" },
          },
        ],
      },
    });
    const models = await listModels({ baseUrl: "https://openrouter.ai/api/v1", apiKey: "sk-or" });
    expect(models[0]).toMatchObject({
      id: "google/gemini-2.5-flash",
      provider: "openrouter",
      contextWindow: 1048576,
      maxOutput: 65536,
      vision: true,
    });
    expect(models[0].inputPricePerM).toBeCloseTo(0.3);
    expect(models[0].outputPricePerM).toBeCloseTo(2.5);
  });

  it("uses curated limits for OpenAI-compatible /models", async () => {
    mockRequestUrl.mockResolvedValue({
      status: 200,
      text: "{}",
      json: { data: [{ id: "gpt-4o-mini" }, { id: "modelo-raro" }] },
    });
    const models = await listModels({ baseUrl: "https://api.openai.com/v1", apiKey: "sk-test" });
    expect(models.find((m) => m.id === "gpt-4o-mini")).toMatchObject({
      contextWindow: 128000,
      vision: true,
    });
    expect(models.find((m) => m.id === "modelo-raro")?.contextWindow).toBeUndefined();
    const call = mockRequestUrl.mock.calls[0][0] as { url: string };
    expect(call.url).toBe("https://api.openai.com/v1/models");
  });

  it("reports a readable error when the provider rejects the model list", async () => {
    mockRequestUrl.mockResolvedValue({
      status: 401,
      text: JSON.stringify({ error: { message: "Invalid API key" } }),
      json: null,
    });
    await expect(
      listModels({ baseUrl: "https://api.openai.com/v1", apiKey: "sk-mala" }),
    ).rejects.toThrow(/No se pudieron listar los modelos \(401\): Invalid API key.*Revisá la API key/);
  });

  it("reads OpenRouter balance", async () => {
    mockRequestUrl.mockResolvedValue({
      status: 200,
      text: "{}",
      json: { data: { limit: 10, usage: 2.5, limit_remaining: 7.5, is_free_tier: false } },
    });
    const quota = await fetchQuota({ baseUrl: "https://openrouter.ai/api/v1", apiKey: "sk-or" });
    expect(quota).toMatchObject({
      provider: "openrouter",
      limitUsd: 10,
      usedUsd: 2.5,
      remainingUsd: 7.5,
      freeTier: false,
    });
    expect(quota?.note).toContain("7.50");
    expect(await fetchQuota({ baseUrl: BASE.baseUrl, apiKey: "x" })).toBeNull();
  });
});
