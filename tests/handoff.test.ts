import { describe, expect, it } from "vitest";
import {
  buildHandoffMarkdown,
  buildHandoffPlainText,
  buildHandoffSystemPrompt,
  buildHandoffUserPrompt,
  daysSince,
  fallbackHandoff,
  formatAfiliacion,
  formatDatedLine,
  handoffSignature,
  parseFlexibleDate,
  parseHandoffResponse,
} from "../src/handoff";

const TODAY = new Date(2026, 11, 30);

describe("fechas y días de la entrega", () => {
  it("parsea DD/MM/AAAA, DD/MM y resuelve el año si falta", () => {
    expect(parseFlexibleDate("26/12/2026", TODAY)?.getTime()).toBe(
      new Date(2026, 11, 26).getTime(),
    );
    expect(parseFlexibleDate("27/12", TODAY)?.getFullYear()).toBe(2026);
    expect(parseFlexibleDate("05/01", TODAY)?.getFullYear()).toBe(2026);
    expect(parseFlexibleDate("texto sin fecha", TODAY)).toBeUndefined();
  });

  it("cuenta el día de inicio como D1", () => {
    expect(daysSince(new Date(2026, 11, 26), TODAY)).toBe(5);
    expect(daysSince(new Date(2026, 11, 30), TODAY)).toBe(1);
    expect(daysSince(new Date(2026, 11, 31), TODAY)).toBeUndefined();
  });
});

describe("formatAfiliacion", () => {
  it("arma la celda con BOX, nombre, edad, CI, FI/DI y accesos con días", () => {
    const text = formatAfiliacion(
      "C2",
      {
        nombre: "Pérez, Juan",
        edad: "72",
        ci: "12.345.678",
        fi: "26/12/2026",
        vvp: "27/12",
        vvc: "",
        svd: "28/12/2026",
        sng: "SIN DATOS",
      },
      TODAY,
    );
    expect(text).toBe(
      [
        "BOX: C2",
        "PÉREZ, JUAN (72 AÑOS)",
        "CI: 12.345.678",
        "FI: 26/12/2026 · DI: D5",
        "VVP: 27/12 · D4",
        "VVC: SIN DATOS",
        "SVD: 28/12 · D3",
        "SNG: SIN DATOS",
      ].join("\n"),
    );
  });

  it("deja SIN DATOS lo que falta y conserva texto sin fecha", () => {
    expect(formatAfiliacion("C1", {}, TODAY)).toBe(
      [
        "BOX: C1",
        "SIN DATOS",
        "CI: SIN DATOS",
        "FI: SIN DATOS",
        "VVP: SIN DATOS",
        "VVC: SIN DATOS",
        "SVD: SIN DATOS",
        "SNG: SIN DATOS",
      ].join("\n"),
    );
    expect(formatDatedLine("VVC tunelizado", TODAY)).toBe("VVC TUNELIZADO");
    expect(formatDatedLine("", TODAY)).toBe("SIN DATOS");
  });
});

describe("parseHandoffResponse", () => {
  it("lee el JSON de la IA, acepta alias y normaliza las columnas", () => {
    const raw =
      '```json\n{"nombre":"Gómez, Ana","edad":"58 años","dni":"20.111.222","fecha de ingreso":"25/12/2026","vvp":"SIN DATOS","vvc":"26/12/2026","svd":"24/12","sng":"SIN DATOS","diagnosticos":"SEPSIS DE ORIGEN ABDOMINAL","tratamiento":"- PIPERACILINA-TAZOBACTAM D(4)\\nVASOACTIVO SUSPENDIDO","planes":"- CONTROL DE FOCO\\n- PENDIENTE CULTIVO"}\n```';
    const parsed = parseHandoffResponse(raw, {
      box: "C2",
      today: TODAY,
      patient: "GÓMEZ, ANA — AISLAMIENTO",
      columns: { diagnostico: "- SEPSIS", plan: "- PLAN VIEJO" },
    });
    expect(parsed.afiliacion).toBe(
      [
        "BOX: C2",
        "GÓMEZ, ANA (58 AÑOS)",
        "CI: 20.111.222",
        "FI: 25/12/2026 · DI: D6",
        "VVP: SIN DATOS",
        "VVC: 26/12 · D5",
        "SVD: 24/12 · D7",
        "SNG: SIN DATOS",
      ].join("\n"),
    );
    expect(parsed.diagnosticos).toBe("- SEPSIS DE ORIGEN ABDOMINAL");
    expect(parsed.tratamiento).toBe(
      "- PIPERACILINA-TAZOBACTAM D(4)\n- VASOACTIVO SUSPENDIDO",
    );
    expect(parsed.planes).toBe("- CONTROL DE FOCO\n- PENDIENTE CULTIVO");
  });

  it("si la IA omite diagnóstico o plan usa las columnas ya procesadas", () => {
    const parsed = parseHandoffResponse(
      JSON.stringify({ nombre: "", tratamiento: "" }),
      {
        box: "C1",
        today: TODAY,
        patient: "PÉREZ, JUAN — CAMA 12",
        columns: { diagnostico: "- NAC", plan: "- AMOXICILINA" },
      },
    );
    expect(parsed.afiliacion).toContain("PÉREZ, JUAN");
    expect(parsed.diagnosticos).toBe("- NAC");
    expect(parsed.planes).toBe("- AMOXICILINA");
    expect(parsed.tratamiento).toBe("SIN DATOS");
  });

  it("rechaza respuestas que no son JSON", () => {
    expect(() => parseHandoffResponse("no es json", { box: "C1", today: TODAY })).toThrow(
      /no es un JSON válido/,
    );
  });
});

describe("fallback y prompts", () => {
  it("el borrador determinista usa cama, paciente y columnas", () => {
    const row = fallbackHandoff({
      box: "C1",
      patient: "PÉREZ, JUAN — CLÍNICA MÉDICA",
      columns: { diagnostico: "- NAC", evolucion: "", plan: "- AMOXICILINA" },
      today: TODAY,
    });
    expect(row.afiliacion).toContain("BOX: C1");
    expect(row.afiliacion).toContain("PÉREZ, JUAN");
    expect(row.afiliacion).toContain("FI: SIN DATOS");
    expect(row.diagnosticos).toBe("- NAC");
    expect(row.planes).toBe("- AMOXICILINA");
    expect(row.tratamiento).toBe("SIN DATOS");
  });

  it("los prompts piden el JSON de 11 claves y prohíben inventar", () => {
    const system = buildHandoffSystemPrompt();
    expect(system).toContain("vvp");
    expect(system).toContain("vvc");
    expect(system).toContain("svd");
    expect(system).toContain("sng");
    expect(system).toContain("No inventes");
    expect(system).toContain("SIN DATOS");
    const user = buildHandoffUserPrompt({
      bedName: "C1",
      patient: "PÉREZ, JUAN",
      sourceText: "Ingreso 26/12. VVP 27/12. Ceftriaxona D5.",
      columns: { diagnostico: "- NAC", evolucion: "- EVO", plan: "- PLAN" },
      templateName: "Clínica Médica — Formato Martín",
      today: TODAY,
    });
    expect(user).toContain("FECHA DE HOY: 30/12/2026");
    expect(user).toContain("CAMA: C1");
    expect(user).toContain("<evoluciones>");
    expect(user).toContain("DIAGNÓSTICO:\n- NAC");
    expect(user).toContain("Clínica Médica — Formato Martín");
  });
});

describe("exportar la entrega", () => {
  const rows = [
    {
      bedName: "C1",
      patient: "PÉREZ, JUAN",
      data: {
        afiliacion: "BOX: C1\nPÉREZ, JUAN (72 AÑOS)",
        diagnosticos: "- NAC | GRAVE",
        tratamiento: "- CEFTRIAXONA D(5)",
        planes: "- PASA A SALA",
      },
    },
    {
      bedName: "C2",
      patient: "GÓMEZ, ANA",
      data: {
        afiliacion: "BOX: C2",
        diagnosticos: "- SEPSIS",
        tratamiento: "SIN DATOS",
        planes: "- CULTIVO PENDIENTE",
      },
    },
  ];

  it("texto plano: encabezado con fecha y un bloque por cama", () => {
    const text = buildHandoffPlainText(rows, TODAY);
    expect(text).toContain("ENTREGA DE GUARDIA — 30/12/2026");
    expect(text).toContain("PACIENTES: 2");
    expect(text).toContain("=== C1 ===");
    expect(text).toContain("DATOS DE AFILIACIÓN\nBOX: C1\nPÉREZ, JUAN (72 AÑOS)");
    expect(text).toContain("TRATAMIENTO\n- CEFTRIAXONA D(5)");
    expect(text).toContain("=== C2 ===");
  });

  it("markdown: tabla con celdas escapadas y saltos como <br>", () => {
    const md = buildHandoffMarkdown(rows, TODAY);
    expect(md).toContain("tipo: entrega-guardia");
    expect(md).toContain("# Entrega de guardia — 30/12/2026");
    expect(md).toContain("| Cama | Datos de afiliación | Diagnósticos | Tratamiento | Planes |");
    expect(md).toContain(
      "| C1 | BOX: C1<br>PÉREZ, JUAN (72 AÑOS) | - NAC \\| GRAVE | - CEFTRIAXONA D(5) | - PASA A SALA |",
    );
  });

  it("la firma cambia cuando cambia la cama", () => {
    const base = {
      input: "nota",
      patient: "PÉREZ, JUAN",
      columns: { diagnostico: "- NAC", evolucion: "", plan: "- PLAN" },
    };
    expect(handoffSignature(base)).toBe(handoffSignature({ ...base }));
    expect(handoffSignature({ ...base, input: "nota nueva" })).not.toBe(handoffSignature(base));
    expect(
      handoffSignature({ ...base, columns: { ...base.columns, plan: "- OTRO" } }),
    ).not.toBe(handoffSignature(base));
  });
});
