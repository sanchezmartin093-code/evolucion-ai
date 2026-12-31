import { describe, expect, it } from "vitest";
import {
  DEFAULT_COLUMNS,
  OutputError,
  PROVIDER_PRESETS,
  bedChipLabel,
  bedStatus,
  appendEvoExtras,
  buildAllBedsText,
  buildEvoExtrasBlock,
  buildEvoExtrasBlock,
  buildNextDayInput,
  checkCompleteness,
  countUnits,
  effectiveLimit,
  formatDayLabel,
  isBedPending,
  limitStatus,
  mergeColumnSpecs,
  normalizeColumn,
  parseColumnResponse,
  parseColumns,
  parsePlainText,
  processingSignature,
  providerIdFor,
  shortPatientName,
  whatsAppDashes,
  type ColumnSpec,
  type Columns,
} from "../src/core";
import {
  buildShortenUserPrompt,
  buildSystemPrompt,
  buildUserContent,
  buildUserText,
} from "../src/prompt";

describe("evolution extras (recorrida + done pendientes)", () => {
  it("builds a block with the recorrida and only the done pending items", () => {
    const block = buildEvoExtrasBlock({
      recorrida: "  Agregar enoxaparina. Solicitar eco.  ",
      pendientes: [
        { text: "Solicitar ecografía abdominal", done: true },
        { text: "Interconsulta cardiología", done: false },
        { text: "  Controlar laboratorio  ", done: true },
        { text: "   ", done: true },
      ],
    });
    expect(block).toBe(
      "RECORRIDA\nAgregar enoxaparina. Solicitar eco.\n\nPENDIENTES REALIZADOS\n- Solicitar ecografía abdominal\n- Controlar laboratorio",
    );
  });

  it("returns an empty block when there is nothing to add and handles blank/unchecked cases", () => {
    expect(buildEvoExtrasBlock()).toBe("");
    expect(buildEvoExtrasBlock({ recorrida: "   ", pendientes: [] })).toBe("");
    expect(buildEvoExtrasBlock({ pendientes: [{ text: "Pendiente sin hacer", done: false }] })).toBe("");
    expect(buildEvoExtrasBlock({ pendientes: [{ text: "- Ya con guion", done: true }] })).toBe(
      "PENDIENTES REALIZADOS\n- Ya con guion",
    );
  });

  it("respects per-bed include flags for the recorrida and done pendientes", () => {
    const base = {
      recorrida: "Ronda: estable.",
      pendientes: [{ text: "Solicitar eco", done: true }],
    };
    expect(buildEvoExtrasBlock({ ...base, includeRecorrida: false })).toBe(
      "PENDIENTES REALIZADOS\n- Solicitar eco",
    );
    expect(buildEvoExtrasBlock({ ...base, includePendientes: false })).toBe("RECORRIDA\nRonda: estable.");
    expect(
      buildEvoExtrasBlock({ ...base, includeRecorrida: false, includePendientes: false }),
    ).toBe("");
  });

  it("appends the block after the EVO and removes it without leaving trailing blank lines", () => {
    const block = buildEvoExtrasBlock({ recorrida: "Ronda: sigue estable." });
    const withBlock = appendEvoExtras("- EVOLUCIÓN BASE  ", block);
    expect(withBlock).toBe("- EVOLUCIÓN BASE\n\nRECORRIDA\nRonda: sigue estable.");
    expect(appendEvoExtras("- EVOLUCIÓN BASE  ", "")).toBe("- EVOLUCIÓN BASE");
    expect(appendEvoExtras("", "RECORRIDA\nSolo extras")).toBe("RECORRIDA\nSolo extras");
  });
});

describe("normalizeColumn", () => {
  it("forces uppercase and normalizes line endings", () => {
    expect(normalizeColumn("  - Infarto\r\n- Sepsis  \n")).toBe("- INFARTO\n- SEPSIS");
  });
});

describe("countUnits and limitStatus", () => {
  it("counts characters including spaces and newlines", () => {
    expect(countUnits("AB\nCD", "chars")).toBe(5);
  });

  it("counts words ignoring extra whitespace", () => {
    expect(countUnits("  LEUCOCITOS   12.400 \n y   PCR 85 ", "words")).toBe(5);
    expect(countUnits("   ", "words")).toBe(0);
  });

  it("reports over and remaining", () => {
    const over = limitStatus("A".repeat(120), 100, "chars");
    expect(over.over).toBe(20);
    expect(over.remaining).toBe(0);

    const room = limitStatus("A".repeat(80), 100, "chars");
    expect(room.over).toBe(0);
    expect(room.remaining).toBe(20);

    const unlimited = limitStatus("A".repeat(80), 0, "chars");
    expect(unlimited.over).toBe(0);
    expect(unlimited.remaining).toBe(0);
  });
});

describe("parseColumns", () => {
  const good = { diagnostico: "- infarto", evolucion: "- neuro: lúcido", plan: "- alta" };

  it("parses plain JSON", () => {
    expect(parseColumns(JSON.stringify(good))).toEqual(good);
  });

  it("parses JSON inside code fences and surrounding prose", () => {
    const raw = `Acá está el resultado:\n\`\`\`json\n${JSON.stringify(good)}\n\`\`\`\nListo.`;
    expect(parseColumns(raw)).toEqual(good);
  });

  it("accepts uppercase keys and aliases", () => {
    const raw = JSON.stringify({
      DIAGNÓSTICO: "- infarto",
      "evolución": "- neuro: lúcido",
      "plan terapéutico": "- alta",
    });
    expect(parseColumns(raw)).toEqual(good);
  });

  it("accepts an array of three strings", () => {
    expect(parseColumns(JSON.stringify(["- infarto", "- neuro: lúcido", "- alta"]))).toEqual(good);
  });

  it("throws OutputError with the raw text when a column is missing", () => {
    let caught: unknown;
    try {
      parseColumns(JSON.stringify({ diagnostico: "- infarto", evolucion: "- x" }));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(OutputError);
    expect((caught as OutputError).message).toContain("plan");
    expect((caught as OutputError).raw).toContain("infarto");
  });

  it("throws OutputError when the response is not JSON at all", () => {
    expect(() => parseColumns("no tengo idea")).toThrow(OutputError);
  });
});

describe("parseColumnResponse", () => {
  it("extracts a single column", () => {
    expect(parseColumnResponse('{"evolucion": "- NEURO: LÚCIDO"}', "evolucion")).toBe(
      "- NEURO: LÚCIDO",
    );
  });

  it("works when the model answers with all three columns", () => {
    const raw = JSON.stringify({
      diagnostico: "- infarto",
      evolucion: "- neuro: lúcido",
      plan: "- alta",
    });
    expect(parseColumnResponse(raw, "plan")).toBe("- alta");
  });

  it("throws when the column is absent", () => {
    expect(() => parseColumnResponse('{"diagnostico":"x"}', "plan")).toThrow(OutputError);
  });
});

describe("mergeColumnSpecs", () => {
  it("returns canonical defaults when nothing is stored", () => {
    const specs = mergeColumnSpecs(null);
    expect(specs.map((s) => s.key)).toEqual(["diagnostico", "evolucion", "plan"]);
    expect(specs.map((s) => s.limit)).toEqual(DEFAULT_COLUMNS.map((c) => c.limit));
    expect(specs.map((s) => s.unit)).toEqual(["chars", "chars", "chars"]);
  });

  it("keeps custom values, reorders by canonical key and accepts limit 0", () => {
    const stored = [
      { key: "plan", title: "Conducta", instruction: "x", limit: 600, unit: "words" },
      { key: "diagnostico", title: "Dx", instruction: "y", limit: 0, unit: "chars" },
    ];
    const specs = mergeColumnSpecs(stored);
    expect(specs.map((s) => s.key)).toEqual(["diagnostico", "evolucion", "plan"]);
    expect(specs[0]).toMatchObject({ title: "Dx", limit: 0, unit: "chars" });
    expect(specs[1]).toMatchObject({ title: "Evolución", limit: 2500 });
    expect(specs[2]).toMatchObject({ title: "Conducta", limit: 600, unit: "words" });
  });

  it("accepts concise PLAN bullets without diagnosis labels", () => {
    const columns: Columns = {
      diagnostico: "- SEPSIS\n- NAC",
      evolucion: "- NEUROLÓGICO: LÚCIDO.\n- HEMODINÁMICO: TA 110/70.",
      plan: "- PIPERACILINA-TAZOBACTAM\n- SOLICITAR HEMOGRAMA\n- PEDIR INTERCONSULTA",
    };
    const warnings = checkCompleteness(columns);
    expect(warnings.some((w) => w.startsWith("Diagnóstico sin ítem en el PLAN"))).toBe(false);
  });

  it("does not share objects with the defaults", () => {
    const a = mergeColumnSpecs(null);
    a[0].title = "Cambiado";
    const b = mergeColumnSpecs(null);
    expect(b[0].title).toBe("Diagnóstico");
  });

  it("keeps the per-column limitEnabled flag and applies no limit when disabled", () => {
    const specs = mergeColumnSpecs([
      { key: "plan", title: "Plan", instruction: "x", limit: 1000, unit: "chars", limitEnabled: false },
    ]);
    expect(specs[2].limitEnabled).toBe(false);
    expect(specs[0].limitEnabled).toBe(true);
    expect(effectiveLimit(specs[2])).toBe(0);
    expect(effectiveLimit({ limit: 1000, limitEnabled: true })).toBe(1000);
    expect(effectiveLimit({ limit: 1000, limitEnabled: false })).toBe(0);
  });
});

describe("checkCompleteness", () => {
  const allSystems = [
    "NEUROLÓGICO",
    "HEMODINÁMICO",
    "RESPIRATORIO",
    "INFECCIOSO",
    "RENAL",
    "HEMATOLÓGICO",
    "METABÓLICO",
    "ABDOMEN",
    "QUIRÚRGICO",
  ];

  function goodColumns(): Columns {
    return {
      diagnostico: "- INFARTO AGUDO DE MIOCARDIO\n- NEUMONÍA EN LÓBULO INFERIOR DERECHO",
      evolucion: allSystems.map((s) => `- ${s}: SIN HALLAZGOS.`).join("\n"),
      plan: "- INFARTO AGUDO DE MIOCARDIO: STENT.\n- NEUMONÍA EN LÓBULO INFERIOR DERECHO: ANTIBIÓTICO.",
    };
  }

  it("returns no warnings for a complete set", () => {
    expect(checkCompleteness(goodColumns())).toEqual([]);
  });

  it("flags missing systems and systems without data", () => {
    const columns = goodColumns();
    const lines = columns.evolucion.split("\n");
    columns.evolucion = lines
      .filter((line) => !line.startsWith("- QUIRÚRGICO"))
      .map((line) =>
        line.startsWith("- METABÓLICO") ? "- METABÓLICO: SIN DATOS REGISTRADOS." : line,
      )
      .join("\n");
    const warnings = checkCompleteness(columns);
    expect(warnings.some((w) => w.includes("Falta(n) en EVOLUCIÓN: QUIRÚRGICO"))).toBe(true);
    expect(warnings.some((w) => w.includes("Sistemas sin datos: METABÓLICO"))).toBe(true);
  });

  it("flags a diagnosis without a plan item", () => {
    const columns = goodColumns();
    columns.diagnostico += "\n- SEPSIS DE ORIGEN ABDOMINAL";
    const warnings = checkCompleteness(columns);
    expect(warnings.some((w) => w.includes("Diagnóstico sin ítem en el PLAN: SEPSIS"))).toBe(true);
  });

  it("ignores accents when matching systems", () => {
    const columns = goodColumns();
    columns.evolucion = columns.evolucion.replace("NEUROLÓGICO", "NEUROLOGICO");
    expect(checkCompleteness(columns)).toEqual([]);
  });

  it("flags illegible dates and pending items", () => {
    const columns = goodColumns();
    columns.evolucion +=
      "\n  * TAC 12/12: HALLAZGO. HEMOGRAMA FECHA NO LEGIBLE. UROCULTIVO PENDIENTE.";
    const warnings = checkCompleteness(columns);
    expect(warnings.some((w) => w.includes("FECHA NO LEGIBLE"))).toBe(true);
    expect(warnings.some((w) => w.includes("PENDIENTE"))).toBe(true);
  });

  it("matches abbreviated plan items (acronyms)", () => {
    const columns = goodColumns();
    columns.diagnostico =
      "- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD\n- INFARTO AGUDO DE MIOCARDIO";
    columns.plan = "- NAC: AMOXICILINA.\n- INFARTO AGUDO DE MIOCARDIO: STENT.";
    expect(checkCompleteness(columns).some((w) => w.includes("NEUMONÍA"))).toBe(false);
  });

  it("detects PENDIENTE items in the plan as well", () => {
    const columns = goodColumns();
    columns.plan += "\n- INFARTO AGUDO DE MIOCARDIO: HOLTER PENDIENTE.";
    const warnings = checkCompleteness(columns);
    expect(warnings.some((w) => w.includes("PENDIENTE"))).toBe(true);
  });

  it("flags empty diagnosis or plan", () => {
    const columns: Columns = { diagnostico: "", evolucion: "", plan: "" };
    const warnings = checkCompleteness(columns);
    expect(warnings.some((w) => w.startsWith("DIAGNÓSTICO vacío"))).toBe(true);
    expect(warnings.some((w) => w.startsWith("PLAN vacío"))).toBe(true);
  });
});

describe("prompts", () => {
  it("includes column limits, system order and JSON shape", () => {
    const prompt = buildSystemPrompt(DEFAULT_COLUMNS, "Usar punto y coma.");
    expect(prompt).toContain("máximo 500 caracteres");
    expect(prompt).toContain("máximo 2500 caracteres");
    expect(prompt).toContain("NEUROLÓGICO, HEMODINÁMICO, RESPIRATORIO");
    expect(prompt).toContain("MAYÚSCULAS");
    expect(prompt).toContain('{"diagnostico": "texto...", "evolucion": "texto...", "plan": "texto..."}');
    expect(prompt).toContain("Usar punto y coma.");
    expect(prompt).toContain("FECHA DEL ESTUDIO");
    expect(prompt).toContain("SIN CAMBIOS");
    expect(prompt).not.toContain("CAMBIOS DEL DÍA");
    expect(prompt).toContain("DÍA <N> DE INTERNACIÓN");
    expect(prompt).toContain("HEMATOLÓGICO: hemograma");
    expect(prompt).toContain("METABÓLICO: glucemia");
    expect(prompt).toContain("RENAL: creatinina, urea, ionograma");
    expect(prompt).toContain("ABDOMEN: hepatograma");
    expect(prompt).toContain("FECHA ACTUAL (HOY)");
    expect(prompt).toContain("VERACIDAD ESTRICTA (DATOS SOLO DEL TEXTO)");
    expect(prompt).toContain("No deduzcas diagnósticos a partir del tratamiento");
    expect(prompt).toContain("No agregues la línea");
  });

  it("can disable per-system changes and the clinical days", () => {
    const prompt = buildSystemPrompt(DEFAULT_COLUMNS, "", {
      leadWithChanges: false,
      showClinicalDays: false,
    });
    expect(prompt).not.toContain("SIN CAMBIOS");
    expect(prompt).not.toContain("DÍA <N> DE INTERNACIÓN");
  });

  it("omits extra instructions when empty and honors word limits", () => {
    const columns: ColumnSpec[] = DEFAULT_COLUMNS.map((spec) => ({
      ...spec,
      limit: 400,
      unit: "words" as const,
    }));
    columns[1].limit = 0;
    const prompt = buildSystemPrompt(columns, "  ");
    expect(prompt).not.toContain("INSTRUCCIONES ADICIONALES DEL MÉDICO");
    expect(prompt).toContain("máximo 400 palabras");
    expect(prompt).toContain("sin límite de extensión");
  });

  it("describes attached images with their dates and flags missing dates", () => {
    const text = buildUserText("evolución desordenada", [
      { index: 1, name: "lab.jpg", date: "2026-12-15" },
      { index: 2, name: "tac.png", date: "" },
    ]);
    expect(text).toContain("FECHA DEL ESTUDIO: 15/12/2026");
    expect(text).toContain("extraer la fecha de realización");
    expect(text).toContain("IMÁGENES ADJUNTAS: 2");
  });

  it("notes when there is no pasted text", () => {
    expect(buildUserText("", [{ index: 1, name: "lab.jpg", date: "" }])).toContain(
      "SIN TEXTO PEGADO",
    );
  });

  it("sends today's date so clinical days can be computed", () => {
    const text = buildUserText("evolución", [], new Date(2026, 11, 30));
    expect(text).toContain("FECHA ACTUAL (HOY): 30/12/2026");
    expect(text.indexOf("FECHA ACTUAL (HOY)")).toBeLessThan(text.indexOf("<evoluciones>"));
  });

  it("adds the optional recorrida/done-pendientes block to the user text for a model rerun", () => {
    const text = buildUserText("evolución", [], new Date(2026, 11, 30), "RECORRIDA\nAgregar aspirina\n\nPENDIENTES REALIZADOS\n- Solicitar eco");
    expect(text).toContain("<recorrida_y_pendientes>");
    expect(text).toContain("RECORRIDA\nAgregar aspirina");
    expect(text).toContain("</recorrida_y_pendientes>");
    expect(text.indexOf("</evoluciones>")).toBeLessThan(text.indexOf("<recorrida_y_pendientes>"));
    expect(buildUserText("evolución", [], new Date(2026, 11, 30), "   ")).not.toContain("recorrida_y_pendientes");
  });

  it("builds multimodal content only when images exist", () => {
    expect(buildUserContent("hola", [])).toBe("hola");
    const parts = buildUserContent("hola", ["data:image/jpeg;base64,AAA"]);
    expect(Array.isArray(parts)).toBe(true);
    if (Array.isArray(parts)) {
      expect(parts[0]).toEqual({ type: "text", text: "hola" });
      expect(parts.some((p) => p.type === "image_url")).toBe(true);
    }
  });

  it("builds the shorten prompt with key, limit and current length", () => {
    const spec: ColumnSpec = { ...DEFAULT_COLUMNS[1], limit: 700, unit: "chars" };
    const prompt = buildShortenUserPrompt(spec, "A".repeat(940));
    expect(prompt).toContain("CLAVE: evolucion");
    expect(prompt).toContain("máximo 700 caracteres");
    expect(prompt).toContain("LONGITUD ACTUAL: 940 caracteres");
    expect(prompt).toContain('{"evolucion": "..."}');
  });
});

describe("buildAllBedsText", () => {
  const specs = DEFAULT_COLUMNS;

  it("stacks every bed with results one below another, in order, with headers", () => {
    const text = buildAllBedsText(
      [
        {
          name: "cama 2",
          patient: "gómez, ana",
          columns: { diagnostico: "- sepsis", evolucion: "- infeccioso: sin cambios", plan: "- atb" },
        },
        {
          name: "CAMA 1",
          patient: "",
          columns: { diagnostico: "", evolucion: "", plan: "" },
        },
        {
          name: "cama 3",
          patient: "",
          columns: { diagnostico: "- epoc", evolucion: "", plan: "" },
        },
      ],
      specs,
    );
    expect(text).toContain(
      "=== CAMA 2 ===\nPACIENTE: GÓMEZ, ANA\n\nDIAGNÓSTICO\n- SEPSIS\n\nEVOLUCIÓN\n- INFECCIOSO: SIN CAMBIOS\n\nPLAN\n- ATB",
    );
    expect(text).toContain("=== CAMA 3 ===\n\nDIAGNÓSTICO\n- EPOC");
    expect(text).not.toContain("=== CAMA 1 ===");
    expect(text.indexOf("CAMA 2")).toBeLessThan(text.indexOf("CAMA 3"));
    expect(text).toContain("\n\n=== CAMA 3 ===");
  });

  it("returns an empty string when no bed has results", () => {
    expect(
      buildAllBedsText(
        [{ name: "CAMA 1", patient: "x", columns: { diagnostico: "", evolucion: " ", plan: "" } }],
        specs,
      ),
    ).toBe("");
  });

  it("uses the configured column titles", () => {
    const custom: ColumnSpec[] = specs.map((spec) =>
      spec.key === "plan" ? { ...spec, title: "Conducta" } : spec,
    );
    const text = buildAllBedsText(
      [{ name: "CAMA 1", patient: "", columns: { diagnostico: "", evolucion: "", plan: "- alta" } }],
      custom,
    );
    expect(text).toContain("CONDUCTA\n- ALTA");
  });

  it("forces uppercase on manually edited columns", () => {
    const text = buildAllBedsText(
      [
        {
          name: "c1",
          patient: "",
          columns: { diagnostico: "- sepsis", evolucion: "", plan: "- atb" },
        },
      ],
      specs,
    );
    expect(text).toBe("=== C1 ===\n\nDIAGNÓSTICO\n- SEPSIS\n\nPLAN\n- ATB");
  });
});

describe("bed chip labels", () => {
  it("extracts the short patient name", () => {
    expect(shortPatientName("PÉREZ, JUAN — CAMA 12 — CLÍNICA MÉDICA")).toBe("PÉREZ, JUAN");
    expect(shortPatientName("GÓMEZ, ANA - AISLAMIENTO")).toBe("GÓMEZ, ANA");
    expect(shortPatientName("")).toBe("");
  });

  it("labels tabs as C1: PATIENT (uppercase) and just the bed name without patient", () => {
    expect(bedChipLabel({ name: "C1", patient: "Pérez, Juan — Clínica Médica" })).toBe("C1: PÉREZ, JUAN");
    expect(bedChipLabel({ name: "C2", patient: "" })).toBe("C2");
    expect(bedChipLabel({ name: "AISLAMIENTO", patient: "  " })).toBe("AISLAMIENTO");
  });
});

describe("bed status and pending detection", () => {
  const specs = DEFAULT_COLUMNS;
  const empty = { diagnostico: "", evolucion: "", plan: "" };

  it("classifies empty, pending, done and over-limit beds", () => {
    const base = { input: "", patient: "", columns: empty };
    expect(bedStatus(base, specs)).toBe("empty");
    expect(bedStatus({ ...base, input: "nota" }, specs)).toBe("pending");
    expect(bedStatus({ ...base, patient: "Pérez" }, specs)).toBe("pending");
    expect(bedStatus({ ...base, columns: empty }, specs, true)).toBe("pending");
    expect(bedStatus({ ...base, columns: { ...empty, plan: "- alta" } }, specs)).toBe("done");
    expect(
      bedStatus({ ...base, columns: { ...empty, diagnostico: "A".repeat(600) } }, specs),
    ).toBe("over");
  });

  it("treats a bed as pending until processed and after its input changes", () => {
    const sig = processingSignature("nota", "Pérez", []);
    expect(processingSignature("nota", "Pérez", [])).toBe(sig);
    expect(processingSignature("nota", "Pérez", [{ id: "i1", date: "" }])).not.toBe(sig);
    const processed = {
      input: "nota",
      patient: "Pérez",
      columns: { ...empty, plan: "- alta" },
      processedSig: sig,
    };
    expect(isBedPending(processed, [])).toBe(false);
    expect(isBedPending({ ...processed, input: "nota + nueva" }, [])).toBe(true);
    // Included recorrida + done pendientes are part of what the AI saw: changing them makes the bed pending.
    const withExtras = { ...processed, recorrida: "Agregar aspirina", pendientes: [{ text: "Solicitar eco", done: true }] };
    const sigExtras = processingSignature("nota", "Pérez", [], buildEvoExtrasBlock(withExtras));
    expect(sigExtras).not.toBe(sig);
    expect(isBedPending({ ...withExtras, processedSig: sigExtras }, [])).toBe(false);
    expect(isBedPending({ ...withExtras, recorrida: "Agregar aspirina y control", processedSig: sigExtras }, [])).toBe(true);
    expect(isBedPending({ ...withExtras, includeRecorrida: false, processedSig: sigExtras }, [])).toBe(true);
    expect(
      isBedPending({ ...withExtras, pendientes: [{ text: "Solicitar eco", done: false }], processedSig: sigExtras }, []),
    ).toBe(true);
    expect(isBedPending({ ...processed, patient: "Otro" }, [])).toBe(true);
    expect(isBedPending({ ...processed, processedSig: undefined }, [])).toBe(false);
    expect(isBedPending({ ...processed, input: "", columns: empty }, [])).toBe(false);
    expect(isBedPending({ input: "nota", patient: "", columns: empty }, [])).toBe(true);
  });
});

describe("next day helper", () => {
  it("builds a dated base input from the consolidated columns in uppercase", () => {
    const text = buildNextDayInput(
      { diagnostico: "- sepsis", evolucion: "- renal: sin cambios", plan: "" },
      DEFAULT_COLUMNS,
      "30/12/2026",
    );
    expect(text).toBe(
      "--- EVOLUCIÓN PREVIA (30/12/2026) ---\nDIAGNÓSTICO\n- SEPSIS\n\nEVOLUCIÓN\n- RENAL: SIN CAMBIOS",
    );
  });

  it("returns an empty string when there is nothing to carry over", () => {
    expect(buildNextDayInput({ diagnostico: "", evolucion: " ", plan: "" }, DEFAULT_COLUMNS, "30/12/2026")).toBe("");
  });

  it("formats day labels as DD/MM/AAAA", () => {
    expect(formatDayLabel(new Date(2026, 11, 30))).toBe("30/12/2026");
    expect(formatDayLabel(new Date(2027, 0, 5))).toBe("05/01/2027");
  });
});

describe("provider presets", () => {
  it("detects the provider from the base URL and falls back to custom", () => {
    expect(providerIdFor("https://generativelanguage.googleapis.com/v1beta/openai/")).toBe("gemini");
    expect(providerIdFor("https://api.openai.com/v1")).toBe("openai");
    expect(providerIdFor("https://openrouter.ai/api/v1")).toBe("openrouter");
    expect(providerIdFor("http://localhost:11434/v1")).toBe("ollama");
    expect(providerIdFor("http://192.168.1.50:11434/v1")).toBe("ollama");
    expect(providerIdFor("http://localhost:11434")).toBe("ollama");
    expect(providerIdFor("https://mi-servidor.local/v1")).toBe("custom");
    expect(providerIdFor("http://evil.example/ollama/v1")).toBe("custom");
    expect(providerIdFor("")).toBe("custom");
    expect(PROVIDER_PRESETS.some((preset) => preset.id === "gemini" && preset.model.includes("gemini"))).toBe(true);
  });
});


describe("texto plano editable", () => {
  const cols = [
    { key: "diagnostico" as const, title: "Diagnóstico", instruction: "", limit: 500, unit: "chars" as const },
    { key: "evolucion" as const, title: "Evolución", instruction: "", limit: 2500, unit: "chars" as const },
    { key: "plan" as const, title: "Plan", instruction: "", limit: 1000, unit: "chars" as const },
  ];

  it("parsea paciente y las tres secciones de vuelta a columnas", () => {
    const plain = [
      "PACIENTE: PÉREZ, JUAN — CLÍNICA MÉDICA",
      "",
      "DIAGNÓSTICO",
      "- NAC",
      "- EPOC",
      "",
      "EVOLUCIÓN",
      "- NEUROLÓGICO: SIN CAMBIOS.",
      "* HEMOGRAMA 15/12: HB 12,8.",
      "",
      "PLAN",
      "- NAC: AMOXICILINA.",
    ].join("\n");
    const parsed = parsePlainText(plain, cols);
    expect(parsed.patient).toBe("PÉREZ, JUAN — CLÍNICA MÉDICA");
    expect(parsed.columns.diagnostico).toBe("- NAC\n- EPOC");
    expect(parsed.columns.evolucion).toBe(
      "- NEUROLÓGICO: SIN CAMBIOS.\n* HEMOGRAMA 15/12: HB 12,8.",
    );
    expect(parsed.columns.plan).toBe("- NAC: AMOXICILINA.");
  });

  it("una sección vacía borra la columna y no confunde líneas con encabezados", () => {
    const plain = [
      "DIAGNÓSTICO",
      "- NAC",
      "EVOLUCIÓN",
      "- PLAN: SE AGREGA DIETA.",
      "PLAN",
      "",
    ].join("\n");
    const parsed = parsePlainText(plain, cols);
    expect(parsed.columns.diagnostico).toBe("- NAC");
    expect(parsed.columns.evolucion).toBe("- PLAN: SE AGREGA DIETA.");
    expect(parsed.columns.plan).toBe("");
    expect(parsed.patient).toBeUndefined();
  });

  it("mantiene el texto tal cual si no hay encabezados reconocibles", () => {
    const parsed = parsePlainText("texto suelto sin secciones", cols);
    expect(parsed.columns).toEqual({});
  });

  it("WhatsApp: cambia viñetas - y * por guion largo sin tocar el resto", () => {
    const text = "PACIENTE: X\n\nDIAGNÓSTICO\n- NAC\n  * HEMOGRAMA 15/12: HB 12,8\n- EPOC";
    expect(whatsAppDashes(text)).toBe(
      "PACIENTE: X\n\nDIAGNÓSTICO\n– NAC\n  – HEMOGRAMA 15/12: HB 12,8\n– EPOC",
    );
  });
});
