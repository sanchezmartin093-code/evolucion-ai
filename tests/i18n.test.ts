import { afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  englishDictionary,
  getUiLanguage,
  hasEnglish,
  resolveUiLanguage,
  setUiLanguage,
  tf,
  tr,
} from "../src/i18n";

afterEach(() => setUiLanguage("es"));

describe("i18n", () => {
  it("resolves explicit and automatic language", () => {
    expect(resolveUiLanguage("es", "en-US")).toBe("es");
    expect(resolveUiLanguage("en", "es-AR")).toBe("en");
    expect(resolveUiLanguage("auto", "es-AR")).toBe("es");
    expect(resolveUiLanguage("auto", "es")).toBe("es");
    expect(resolveUiLanguage("auto", "en-GB")).toBe("en");
    expect(resolveUiLanguage("auto", "fr")).toBe("en");
    expect(resolveUiLanguage("auto", "")).toBe("en");
    expect(resolveUiLanguage(undefined, "es")).toBe("es");
  });

  it("translates static strings and templates, with Spanish source fallback", () => {
    expect(tr("Procesar")).toBe("Procesar");
    expect(tf("Procesadas {done} de {total} camas.", { done: 1, total: 3 })).toBe(
      "Procesadas 1 de 3 camas.",
    );
    setUiLanguage("en");
    expect(getUiLanguage()).toBe("en");
    expect(tr("Procesar")).toBe("Process");
    expect(tr("Word")).toBe("Word");
    expect(tr("unknown key")).toBe("unknown key");
    expect(tf("Procesadas {done} de {total} camas.", { done: 1, total: 3 })).toBe(
      "Processed 1 of 3 beds.",
    );
    expect(tf("≈ {tokens} tokens de entrada (estimado){ctx}{warn}", { tokens: "1.200", ctx: "", warn: "" })).toBe(
      "≈ 1.200 input tokens (estimated)",
    );
    expect(tf("Coordenadas de {title} de {bed}", { title: "X", bed: "C1" })).toBe(
      "Coordenadas de X de C1",
    );
    expect(hasEnglish("Procesar")).toBe(true);
    expect(hasEnglish("unknown key")).toBe(false);
  });

  it("has an English translation for every tr()/tf() key used in src", () => {
    const dir = path.join(process.cwd(), "src");
    const files = fs.readdirSync(dir).filter((file) => file.endsWith(".ts") && file !== "i18n.ts");
    const missing: string[] = [];
    for (const file of files) {
      const source = fs.readFileSync(path.join(dir, file), "utf8");
      for (const match of source.matchAll(/\b(?:tr|tf)\("((?:[^"\\]|\\.)*)"/g)) {
        const key = JSON.parse(`"${match[1]}"`) as string;
        if (!hasEnglish(key)) missing.push(`${file}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
    expect(Object.keys(englishDictionary()).length).toBeGreaterThan(200);
  });
});
