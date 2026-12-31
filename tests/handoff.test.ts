import { describe, expect, it } from "vitest";
import {
  buildDonePendingHandoffBlock,
  buildHandoffMarkdown,
  buildHandoffPlainText,
  concisePlanesFromPlan,
  ensureConciseHandoffPlanes,
  buildHandoffDocx,
  handoffWordBaseName,
  handoffWordFontSize,
  buildHandoffSystemPrompt,
  buildHandoffUserPrompt,
  daysSince,
  fallbackHandoff,
  formatAfiliacion,
  formatDatedLine,
  handoffSignature,
  hasUsableHandoff,
  joinHandoffPlanes,
  parseFlexibleDate,
  parseHandoffResponse,
  syncHandoffPendingBlock,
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
    expect(formatAfiliacion({}, TODAY)).toBe(
      [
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
        columns: { diagnostico: "- NAC", plan: "- NAC: AMOXICILINA 1 G; SOLICITAR CULTIVO" },
      },
    );
    expect(parsed.afiliacion).toContain("PÉREZ, JUAN");
    expect(parsed.diagnosticos).toBe("- NAC");
    expect(parsed.planes).toBe("- SOLICITAR CULTIVO");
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
      columns: { diagnostico: "- NAC", evolucion: "", plan: "- NAC: AMOXICILINA 1 G; SOLICITAR CONTROL RADIOLÓGICO; PASA A SALA" },
      today: TODAY,
    });
    expect(row.afiliacion).not.toContain("BOX");
    expect(row.afiliacion).toContain("PÉREZ, JUAN");
    expect(row.afiliacion).toContain("FI: SIN DATOS");
    expect(row.diagnosticos).toBe("- NAC");
    expect(row.planes).toBe("- SOLICITAR CONTROL RADIOLÓGICO\n- PASA A SALA");
    expect(row.planes).not.toContain("AMOXICILINA");
    expect(row.tratamiento).toBe("SIN DATOS");
  });

  it("Planes de la entrega es conciso: solo acciones, sin repetir diagnóstico ni tratamiento", () => {
    const concise = concisePlanesFromPlan(
      "- INFARTO AGUDO DE MIOCARDIO: STENT EN DA (12/12); ANTIAGREGACIÓN DUAL; ATORVASTATINA 80 MG; TAC CONTROL 16/12 CON MEJORÍA; PASA A SALA (16/12).\n- NEUMONÍA: CEFALOSPORINA; SOLICITAR UROCULTIVO; CONSULTA NEUMONOLOGÍA AL ALTA.",
    );
    expect(concise).toBe(
      "- TAC CONTROL 16/12 CON MEJORÍA\n- PASA A SALA (16/12)\n- SOLICITAR UROCULTIVO\n- CONSULTA NEUMONOLOGÍA AL ALTA",
    );
    expect(concise).not.toContain("INFARTO");
    expect(concise).not.toContain("CEFALOSPORINA");
    expect(concisePlanesFromPlan("- NEUMONÍA: AMOXICILINA 1 G")).toBe("SIN DATOS");
    expect(concisePlanesFromPlan("")).toBe("SIN DATOS");
  });

  it("guard determinístico: conserva Planes breve de la IA y poda si repite diagnóstico o se pasa de largo", () => {
    const plan = "- NAC: CEFALOSPORINA; SOLICITAR CULTIVO; PASA A SALA";
    const dx = "- INFARTO AGUDO DE MIOCARDIO CON SUPRADESNIVEL DEL ST ANTERIOR";
    expect(
      ensureConciseHandoffPlanes("- SOLICITAR CULTIVO\n- PASA A SALA", { plan, diagnosticos: dx }),
    ).toBe("- SOLICITAR CULTIVO\n- PASA A SALA");
    // 5 items > 4: fallback conciso del PLAN (sin repetir fármacos).
    expect(
      ensureConciseHandoffPlanes("- UNO\n- DOS\n- TRES\n- CUATRO\n- CINCO", { plan, diagnosticos: dx }),
    ).toBe("- SOLICITAR CULTIVO\n- PASA A SALA");
    // Repite el diagnóstico: fallback conciso del PLAN.
    expect(
      ensureConciseHandoffPlanes(
        "- INFARTO AGUDO DE MIOCARDIO CON SUPRADESNIVEL DEL ST ANTERIOR: STENT; PASA A SALA",
        { plan, diagnosticos: dx },
      ),
    ).toBe("- SOLICITAR CULTIVO\n- PASA A SALA");
    // Línea demasiado larga: fallback conciso del PLAN.
    expect(ensureConciseHandoffPlanes(`- ${"A".repeat(130)}`, { plan, diagnosticos: dx })).toBe(
      "- SOLICITAR CULTIVO\n- PASA A SALA",
    );
    // Si el modelo devuelve SIN DATOS, se usa el fallback conciso del PLAN.
    expect(ensureConciseHandoffPlanes("SIN DATOS", { plan, diagnosticos: dx })).toBe(
      "- SOLICITAR CULTIVO\n- PASA A SALA",
    );
  });

  it("los prompts piden el JSON de 11 claves y prohíben inventar", () => {
    const system = buildHandoffSystemPrompt();
    expect(system).toContain("vvp");
    expect(system).toContain("vvc");
    expect(system).toContain("svd");
    expect(system).toContain("sng");
    expect(system).toContain("No inventes");
    expect(system).toContain("SIN DATOS");
    expect(system).toContain("MUY CONCISO");
    expect(system).toContain("NO repitas diagnósticos");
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
        afiliacion: "PÉREZ, JUAN (72 AÑOS)",
        diagnosticos: "- NAC | GRAVE",
        tratamiento: "- CEFTRIAXONA D(5)",
        planes: "- PASA A SALA",
      },
    },
    {
      bedName: "C2",
      patient: "GÓMEZ, ANA",
      data: {
        afiliacion: "GÓMEZ, ANA (58 AÑOS)",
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
    expect(text).toContain("DATOS DE AFILIACIÓN\nPÉREZ, JUAN (72 AÑOS)");
    expect(text).toContain("TRATAMIENTO\n- CEFTRIAXONA D(5)");
    expect(text).toContain("=== C2 ===");
  });

  it("markdown: tabla con celdas escapadas y saltos como <br>", () => {
    const md = buildHandoffMarkdown(rows, TODAY);
    expect(md).toContain("tipo: entrega-guardia");
    expect(md).toContain("# Entrega de guardia — 30/12/2026");
    expect(md).toContain("| Cama | Datos de afiliación | Diagnósticos | Tratamiento | Laboratorio | Planes |");
    expect(md).toContain(
      "| C1 | PÉREZ, JUAN (72 AÑOS) | - NAC \\| GRAVE | - CEFTRIAXONA D(5) | SIN DATOS | - PASA A SALA |",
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


describe("exportación a Word (.docx estándar A4 una hoja)", () => {
  const rows = [
    {
      bedName: "C1",
      patient: "PÉREZ, JUAN",
      data: {
        afiliacion: "PÉREZ, JUAN (72 AÑOS)\nCI: 12.345.678\nFI: 25/12/2026 · DI: D6",
        diagnosticos: "- NAC <GRAVE> & EPOC\n- IAM",
        tratamiento: "- CEFTRIAXONA D(5)\n- ATORVASTATINA 80 MG",
        planes: "- PASA A SALA\n- TAC CONTROL PENDIENTE",
      },
    },
    {
      bedName: "C2",
      patient: "GÓMEZ, ANA",
      data: {
        afiliacion: "GÓMEZ, ANA (58 AÑOS)",
        diagnosticos: "- SEPSIS",
        tratamiento: "SIN DATOS",
        planes: "- CULTIVO PENDIENTE",
      },
    },
  ];

  function unzipStored(bytes: Uint8Array): Record<string, string> {
    const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = buf.length - 22;
    while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
    expect(eocd).toBeGreaterThanOrEqual(0);
    const count = buf.readUInt16LE(eocd + 10);
    let offset = buf.readUInt32LE(eocd + 16);
    const files: Record<string, string> = {};
    for (let index = 0; index < count; index++) {
      expect(buf.readUInt32LE(offset)).toBe(0x02014b50);
      const method = buf.readUInt16LE(offset + 10);
      const compSize = buf.readUInt32LE(offset + 20);
      const nameLen = buf.readUInt16LE(offset + 28);
      const extraLen = buf.readUInt16LE(offset + 30);
      const commentLen = buf.readUInt16LE(offset + 32);
      const localOffset = buf.readUInt32LE(offset + 42);
      const name = buf.subarray(offset + 46, offset + 46 + nameLen).toString("utf8");
      expect(method).toBe(0);
      expect(buf.readUInt32LE(localOffset)).toBe(0x04034b50);
      const localNameLen = buf.readUInt16LE(localOffset + 26);
      const localExtraLen = buf.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localNameLen + localExtraLen;
      files[name] = buf.subarray(start, start + compSize).toString("utf8");
      offset += 46 + nameLen + extraLen + commentLen;
    }
    return files;
  }

  it("genera un .docx estándar (ZIP OOXML), A4 horizontal y márgenes de 8 mm", () => {
    const bytes = buildHandoffDocx(rows, TODAY);
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const files = unzipStored(bytes);
    expect(Object.keys(files)).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "word/document.xml",
      "word/styles.xml",
      "word/_rels/document.xml.rels",
      "docProps/core.xml",
      "docProps/app.xml",
    ]);
    expect(files["[Content_Types].xml"]).toContain(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
    );
    expect(files["_rels/.rels"]).toContain('Target="word/document.xml"');
    const xml = files["word/document.xml"];
    expect(xml).toContain("<w:tbl>");
    expect(xml).toContain('<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>');
    expect(xml).toContain('w:top="454" w:right="454" w:bottom="454" w:left="454"');
    expect(xml).toContain('<w:tblHeader/>');
    expect(xml).toContain("ENTREGA DE GUARDIA — 30/12/2026");
    expect(xml).toContain("30/12/2026 · 2 CAMAS");
    expect(xml).toContain("Datos de afiliación");
    expect(xml).toContain("Diagnósticos");
    expect(xml).toContain("Tratamiento");
    expect(xml).toContain("Laboratorio");
    expect(xml).toContain("Planes");
    expect(xml.match(/<w:gridCol w:w="\d+"\/>/g)).toHaveLength(6);
  });

  it("escapa XML y conserva los saltos de línea como párrafos", () => {
    const xml = unzipStored(buildHandoffDocx(rows, TODAY))["word/document.xml"];
    expect(xml).toContain("- NAC &lt;GRAVE&gt; &amp; EPOC");
    expect(xml).not.toContain("<GRAVE>");
    expect(xml).toContain("PÉREZ, JUAN (72 AÑOS)");
    expect(xml).toContain("CI: 12.345.678");
    expect(xml).toContain(">PÉREZ, JUAN (72 AÑOS)</w:t>");
    expect(xml).toContain(">CI: 12.345.678</w:t>");
    expect(xml).toContain("- IAM");
    expect(xml).toContain("SIN DATOS");
  });

  it("mantiene los tamaños fijos de impresión (título 10, cuerpo 8, laboratorio 7)", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      ...rows[0],
      bedName: `C${i + 1}`,
      data: {
        ...rows[0].data,
        tratamiento: "- CEFTRIAXONA D(5)\n- ATORVASTATINA 80 MG\n- ENOXAPARINA 40 MG\n- INSULINA NPH\n- FUROSEMIDA 40 MG",
      },
    }));
    expect(handoffWordFontSize(rows)).toBe(8);
    expect(handoffWordFontSize(many)).toBe(8);
    const xml = unzipStored(buildHandoffDocx(rows, TODAY))["word/document.xml"];
    expect(xml).toContain('<w:sz w:val="20"/>');
    expect(xml).toContain('<w:sz w:val="16"/>');
    expect(xml).toContain('<w:sz w:val="14"/>');
  });

  it("arma el nombre de archivo YY-MM-DD", () => {
    expect(handoffWordBaseName(TODAY)).toBe("26-12-30 Entrega de guardia");
  });
});

describe("encabezado de la tabla de entrega", () => {
  it("no reutiliza la clase del encabezado de la barra (evita el colapso del thead)", async () => {
    const fs = await import("node:fs");
    const dom = fs.readFileSync("src/handoffDom.ts", "utf8");
    const css = fs.readFileSync("styles.css", "utf8");
    expect(dom).toContain('"evolucion-handoff-row evolucion-handoff-headrow"');
    expect(dom).not.toContain('"evolucion-handoff-row evolucion-handoff-head"');
    expect(css).toMatch(/\.evolucion-handoff-head \{[^}]*display: flex/);
    expect(css).not.toMatch(/\.evolucion-handoff-row\.evolucion-handoff-head/);
  });
});

describe("hasUsableHandoff", () => {
  it("rechaza filas vacías con todo SIN DATOS y acepta cualquier dato real", () => {
    const blank = {
      afiliacion: "LELE\nCI: SIN DATOS\nFI: SIN DATOS\nVVP: SIN DATOS\nVVC: SIN DATOS\nSVD: SIN DATOS\nSNG: SIN DATOS",
      diagnosticos: "SIN DATOS",
      tratamiento: "SIN DATOS",
      planes: "SIN DATOS",
    };
    expect(hasUsableHandoff(blank)).toBe(false);
    expect(hasUsableHandoff({ ...blank, diagnosticos: "- IVI - MIGRANA" })).toBe(true);
    expect(hasUsableHandoff({ ...blank, planes: "- SOLICITAR ECO" })).toBe(true);
    expect(hasUsableHandoff({ ...blank, tratamiento: "- PARACETAMOL" })).toBe(true);
    expect(hasUsableHandoff({ ...blank, afiliacion: "LELE\nCI: 12.345.678\nFI: SIN DATOS" })).toBe(true);
    expect(hasUsableHandoff(null)).toBe(false);
  });
});

describe("pendientes hechos en la columna Planes de la Entrega", () => {
  it("arma el bloque solo con pendientes hechos, en mayúsculas y con viñetas", () => {
    expect(buildDonePendingHandoffBlock()).toBe("");
    expect(
      buildDonePendingHandoffBlock([
        { text: "Solicitar ecografía abdominal", done: true },
        { text: "Interconsulta cardiología", done: false },
        { text: "  - Controlar laboratorio ", done: true },
        { text: "   ", done: true },
      ]),
    ).toBe("- PENDIENTES REALIZADOS\n- SOLICITAR ECOGRAFÍA ABDOMINAL\n- CONTROLAR LABORATORIO");
  });

  it("une Planes con el bloque reemplazando SIN DATOS cuando hace falta", () => {
    const block = "- PENDIENTES REALIZADOS\n- SOLICITAR ECOGRAFÍA";
    expect(joinHandoffPlanes("SIN DATOS", block)).toBe(block);
    expect(joinHandoffPlanes("", block)).toBe(block);
    expect(joinHandoffPlanes("- CONTROL DE FOCO", block)).toBe(
      "- CONTROL DE FOCO\n- PENDIENTES REALIZADOS\n- SOLICITAR ECOGRAFÍA",
    );
    expect(joinHandoffPlanes("SIN DATOS", "")).toBe("SIN DATOS");
    expect(joinHandoffPlanes("- CONTROL DE FOCO", "")).toBe("- CONTROL DE FOCO");
  });

  it("sincroniza el bloque administrado sin duplicar y respeta ediciones manuales", () => {
    const first = "- PENDIENTES REALIZADOS\n- SOLICITAR ECOGRAFÍA";
    const second = "- PENDIENTES REALIZADOS\n- INTERCONSULTA CARDIOLOGÍA";
    const start = joinHandoffPlanes("- CONTROL DE FOCO", first);
    const updated = syncHandoffPendingBlock(start, first, second);
    expect(updated.changed).toBe(true);
    expect(updated.planes).toBe("- CONTROL DE FOCO\n" + second);
    expect(updated.block).toBe(second);
    const removed = syncHandoffPendingBlock(updated.planes, second, "");
    expect(removed.planes).toBe("- CONTROL DE FOCO");
    expect(removed.block).toBe("");
    const unchanged = syncHandoffPendingBlock(start, first, first);
    expect(unchanged.changed).toBe(false);
    // Manual edit inside the block: leave the user's text untouched.
    const edited = "- CONTROL DE FOCO\n- PENDIENTES REALIZADOS\n- TEXTO EDITADO A MANO";
    const kept = syncHandoffPendingBlock(edited, first, second);
    expect(kept.changed).toBe(false);
    expect(kept.planes).toBe(edited);
    expect(kept.block).toBe(first);
  });
});
