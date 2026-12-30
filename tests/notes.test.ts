import { describe, expect, it } from "vitest";
import { buildNoteBaseName, formatShortDate, sanitizeFileName } from "../src/notes";

describe("nombre de nota YY-MM-DD + cama o paciente", () => {
  const date = new Date(2026, 11, 30, 13, 5);

  it("formatea la fecha corta", () => {
    expect(formatShortDate(date)).toBe("26-12-30");
  });

  it("prefiere el nombre corto del paciente", () => {
    expect(buildNoteBaseName(date, "C1", "PÉREZ, JUAN — CAMA 12 — CLÍNICA MÉDICA")).toBe(
      "26-12-30 PÉREZ, JUAN",
    );
  });

  it("usa la cama si no hay paciente y Evolución si no hay ninguno", () => {
    expect(buildNoteBaseName(date, "C1", "")).toBe("26-12-30 C1");
    expect(buildNoteBaseName(date, "", "")).toBe("26-12-30 Evolución");
  });

  it("sanea caracteres inválidos para archivos", () => {
    expect(sanitizeFileName('A/B: "C"')).toBe("A B C");
  });
});
