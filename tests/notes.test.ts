import { describe, expect, it } from "vitest";
import { buildNoteBaseName, formatShortDate, noteDisplayTitle, sanitizeFileName } from "../src/notes";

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

describe("título visible de la nota guardada", () => {
  it("quita carpeta, fecha, extensión y sufijos heredados", () => {
    expect(noteDisplayTitle("Evoluciones/26-12-30 PÉREZ, JUAN.md")).toBe("PÉREZ, JUAN");
    expect(noteDisplayTitle("Evoluciones/C2 - Evolución 2026-12-30 10-15.md")).toBe("C2");
    expect(noteDisplayTitle("26-12-30 C1.md")).toBe("C1");
  });
});
