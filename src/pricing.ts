export interface ModelPrice {
  /** USD per 1M input tokens. */
  input: number;
  /** USD per 1M output tokens. */
  output: number;
}

/** Curated prices (USD per 1M tokens) for common cloud models. Local models are free. */
export const MODEL_PRICES: Record<string, ModelPrice> = {
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
  "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-2.5-pro": { input: 1.25, output: 10 },
  "gemini-2.0-flash": { input: 0.1, output: 0.4 },
  "gpt-4o": { input: 2.5, output: 10 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4.1": { input: 2, output: 8 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "gpt-4.1-nano": { input: 0.1, output: 0.4 },
  o3: { input: 2, output: 8 },
  "o4-mini": { input: 1.1, output: 4.4 },
};

const LOCAL_MODEL_PATTERN = /^(medgemma|meditron|llama|biomistral|marmoka|qwen|mistral|gemma)/i;

function normalizeModelId(model: string): string {
  return model.trim().replace(/^[a-z0-9_-]+\//i, "");
}

export function priceForModel(model: string): ModelPrice | null {
  const id = normalizeModelId(model);
  if (!id) return null;
  if (MODEL_PRICES[id]) return MODEL_PRICES[id];
  const key = Object.keys(MODEL_PRICES)
    .filter((name) => id.startsWith(name))
    .sort((a, b) => b.length - a.length)[0];
  if (key) return MODEL_PRICES[key];
  return null;
}

export function isLocalModel(model: string, baseUrl = ""): boolean {
  if (/:11434(?:\/|$)/i.test(baseUrl) || /localhost|127\.0\.0\.1/i.test(baseUrl)) return true;
  return LOCAL_MODEL_PATTERN.test(normalizeModelId(model));
}

/** Estimated request cost in USD; 0 for local models, null when the price is unknown. */
export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
  baseUrl = "",
  customPrices?: Record<string, ModelPrice>,
): number | null {
  if (isLocalModel(model, baseUrl)) return 0;
  const normalized = normalizeModelId(model);
  const custom = customPrices?.[model] ?? customPrices?.[normalized];
  const price = custom ?? priceForModel(model);
  if (!price) return null;
  const input = Math.max(0, inputTokens) * (price.input / 1_000_000);
  const output = Math.max(0, outputTokens) * (price.output / 1_000_000);
  return input + output;
}

export function formatUsd(value: number): string {
  if (value === 0) return "US$ 0.00";
  if (value < 1) return `US$ ${value.toFixed(4)}`;
  return `US$ ${value.toFixed(2)}`;
}
