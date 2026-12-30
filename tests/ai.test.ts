import { beforeEach, describe, expect, it, vi } from "vitest";
import { requestUrl as obsidianRequestUrl } from "obsidian";

import { AIError, chat, errorDetail } from "../src/ai";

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
