import { describe, expect, it } from "vitest";
import { DEFAULT_COLUMNS } from "../src/core";
import { checkCompleteness } from "../src/core";
import { buildSystemPrompt } from "../src/prompt";
import { routeStudies } from "../src/guardians";
import {
  DEFAULT_STUDY_RULES,
  builtinTemplates,
  findTemplate,
  parseTemplateMarkdown,
  serializeTemplate,
  type ClinicalTemplate,
} from "../src/templates";

function martin(): ClinicalTemplate {
  return findTemplate(builtinTemplates(), "martin");
}

describe("plantillas incluidas", () => {
  it("la plantilla Martín empieza por NEUROLÓGICO y conserva los 9 sistemas", () => {
    const template = martin();
    expect(template.systems.map((s) => s.name)).toEqual([
      "NEUROLÓGICO",
      "HEMODINÁMICO",
      "RESPIRATORIO",
      "INFECCIOSO",
      "RENAL",
      "HEMATOLÓGICO",
      "ABDOMEN",
      "QUIRÚRGICO",
      "METABÓLICO",
    ]);
    expect(template.omitEmpty).toBe(false);
    expect(template.studyRules).toBeDefined();
  });

  it("incluye plantillas de UTI, cirugía, guardia y clásica", () => {
    const ids = builtinTemplates().map((t) => t.id);
    expect(ids).toEqual(["martin", "clasica", "uti", "cirugia", "guardia"]);
    const guardia = findTemplate(builtinTemplates(), "guardia");
    expect(guardia.studyRules).toEqual([]);
  });

  it("cae en Martín si el id no existe", () => {
    expect(findTemplate(builtinTemplates(), "no-existe").id).toBe("martin");
  });
});

describe("prompt dirigido por plantilla", () => {
  it("usa el orden y las guías de la plantilla activa", () => {
    const prompt = buildSystemPrompt(DEFAULT_COLUMNS, "", {}, martin());
    expect(prompt).toContain(
      "NEUROLÓGICO, HEMODINÁMICO, RESPIRATORIO, INFECCIOSO, RENAL, HEMATOLÓGICO, ABDOMEN, QUIRÚRGICO, METABÓLICO",
    );
    expect(prompt).toContain("TELMISARTÁN 80 MG/DÍA");
    expect(prompt).toContain("CULTIVOS en orden cronológico del más reciente al más antiguo");
    expect(prompt).toContain("SIN DATOS REGISTRADOS");
    expect(prompt).not.toContain("HEMATOLÓGICO: hemograma");
  });

  it("omite los sistemas vacíos solo si la plantilla lo pide", () => {
    const custom: ClinicalTemplate = {
      ...martin(),
      id: "vault-uti-corta",
      omitEmpty: true,
    };
    const prompt = buildSystemPrompt(DEFAULT_COLUMNS, "", {}, custom);
    expect(prompt).toContain("omití su línea");
    expect(prompt).not.toContain('no tiene datos en ninguna nota ni imagen: "SIN DATOS REGISTRADOS"');
  });
});

describe("completitud según plantilla", () => {
  const columns = {
    diagnostico: "- NAC",
    evolucion: "- NEUROLÓGICO: G15/15.\n- HEMODINÁMICO: ESTABLE.",
    plan: "- NAC: AMOXICILINA.",
  };

  it("solo exige los sistemas de la plantilla", () => {
    const warnings = checkCompleteness(columns, {
      systems: ["NEUROLÓGICO", "HEMODINÁMICO"],
    });
    expect(warnings.filter((w) => w.includes("Falta(n)"))).toEqual([]);
  });

  it("no marca faltantes cuando la plantilla omite sistemas vacíos", () => {
    const warnings = checkCompleteness(columns, {
      systems: ["NEUROLÓGICO", "HEMODINÁMICO", "RESPIRATORIO"],
      omitEmpty: true,
    });
    expect(warnings.some((w) => w.includes("Falta(n)"))).toBe(false);
  });
});

describe("enrutamiento de estudios con plantilla", () => {
  it("Martín manda leucocitos y cultivos a INFECCIOSO y deja Hb/plaquetas en HEMATOLÓGICO", () => {
    const evo = [
      "- HEMATOLÓGICO: SIN CAMBIOS.",
      "  * HEMOGRAMA 15/12: LEUCOCITOS 12.400; N 82%; L 12%.",
      "  * HEMOGRAMA 15/12: HB 12,8; PLAQUETAS 210.000.",
    ].join("\n");
    const out = routeStudies(evo, martin());
    const [first, second] = out.split("\n");
    expect(first).toBe("- INFECCIOSO:");
    expect(second).toContain("LEUCOCITOS 12.400");
    expect(out).toContain("- HEMATOLÓGICO:");
    expect(out).toContain("PLAQUETAS 210.000");
  });

  it("reordena los sistemas en el orden de la plantilla", () => {
    const evo = ["- METABÓLICO: DISGLICEMIAS.", "- NEUROLÓGICO: G15/15."].join("\n");
    const out = routeStudies(evo, martin());
    const lines = out.split("\n");
    expect(lines[0]).toContain("- NEUROLÓGICO:");
    expect(lines[lines.length - 1]).toContain("- METABÓLICO:");
  });

  it("una plantilla sin reglas de estudio (guardia) no reubica estudios fuera de su sistema", () => {
    const guardia = findTemplate(builtinTemplates(), "guardia");
    const evo = ["- ESTUDIOS:", "* HEMOGRAMA 15/12: HB 12,8.", "- CONDUCTA: ALTA."].join("\n");
    const out = routeStudies(evo, guardia);
    expect(out).toContain("- ESTUDIOS:\n* HEMOGRAMA 15/12: HB 12,8.");
    expect(out).not.toContain("HEMATOLÓGICO");
  });

  it("las reglas por defecto siguen intactas cuando no hay plantilla", () => {
    expect(DEFAULT_STUDY_RULES.length).toBe(9);
    const evo = ["- INFECCIOSO: SIN CAMBIOS.", "  * HEMOGRAMA 15/12: HB 12,8."].join("\n");
    expect(routeStudies(evo)).toContain("- HEMATOLÓGICO:");
  });
});

describe("parseo de plantillas del vault", () => {
  it("lee frontmatter, sistemas, instrucciones y reglas", () => {
    const md = [
      "---",
      'name: "UTI Pediátrica"',
      'specialty: "Pediatría"',
      "omitEmpty: true",
      "uppercase: false",
      "---",
      "",
      "# Sistemas",
      "- NEUROLÓGICO: Glasgow y pupilas.",
      "- RESPIRATORIO: ARM y FiO2.",
      "",
      "## Instrucciones",
      "- Usar dosis en MCG/KG/MIN.",
      "",
      "## Reglas de estudios",
      "INFECCIOSO: \\b(CULTIVO|PCR)\\b",
    ].join("\n");
    const parsed = parseTemplateMarkdown(md, "Evoluciones/Plantillas/UTI Pediatría.md");
    expect(parsed).not.toBeNull();
    expect(parsed!.name).toBe("UTI Pediátrica");
    expect(parsed!.specialty).toBe("Pediatría");
    expect(parsed!.omitEmpty).toBe(true);
    expect(parsed!.uppercase).toBe(false);
    expect(parsed!.systems).toEqual([
      { name: "NEUROLÓGICO", guide: "Glasgow y pupilas." },
      { name: "RESPIRATORIO", guide: "ARM y FiO2." },
    ]);
    expect(parsed!.instructions).toEqual(["Usar dosis en MCG/KG/MIN."]);
    expect(parsed!.studyRules).toEqual([{ system: "INFECCIOSO", pattern: "\\b(CULTIVO|PCR)\\b" }]);
    expect(parsed!.id).toBe("vault-uti-pediatrica");
  });

  it("devuelve null si no hay sistemas", () => {
    expect(parseTemplateMarkdown("---\nname: X\n---\n\nsolo texto")).toBeNull();
  });

  it("serializa y vuelve a parsear sin perder datos", () => {
    const original: ClinicalTemplate = {
      ...martin(),
      id: "vault-mi-plantilla",
      name: "Mi plantilla",
      specialty: "Clínica",
      omitEmpty: true,
      uppercase: false,
      instructions: ["Regla uno.", "Regla dos."],
      studyRules: [{ system: "INFECCIOSO", pattern: "\\b(CULTIVO|PCR)\\b" }],
      builtin: false,
      source: "vault",
      path: "Evoluciones/Plantillas/Mi plantilla.md",
    };
    const parsed = parseTemplateMarkdown(
      serializeTemplate(original),
      "Evoluciones/Plantillas/Mi plantilla.md",
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.name).toBe(original.name);
    expect(parsed!.omitEmpty).toBe(true);
    expect(parsed!.uppercase).toBe(false);
    expect(parsed!.systems).toEqual(original.systems);
    expect(parsed!.instructions).toEqual(original.instructions);
    expect(parsed!.studyRules).toEqual(original.studyRules);
  });
});
