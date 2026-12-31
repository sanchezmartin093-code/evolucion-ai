import { describe, expect, it } from "vitest";
import type { Columns } from "../src/core";
import {
  applyClinicalDays,
  classifyStudy,
  computeClinicalDays,
  cleanRetrospectivePlan,
  condensePlan,
  correctMedicationSpelling,
  extractDates,
  groundingViolations,
  isRetrospectivePlanClause,
  planOrientationViolations,
  guardianWarnings,
  isDiagnosisGrounded,
  routeStudies,
  sanitizeColumns,
} from "../src/guardians";

const TODAY = new Date(2026, 11, 30);
const EMPTY: Columns = { diagnostico: "", evolucion: "", plan: "" };

describe("extractDates", () => {
  it("parses DD/MM and DD/MM/YYYY and skips vitals or scores", () => {
    const dates = extractDates("15/12 y 15/12/2026; TA 120/70; G15/15; 12/12/26");
    expect(dates.map((d) => d.raw)).toEqual(["15/12", "15/12/2026", "12/12/26"]);
    expect(dates[2].year).toBe(2026);
  });
});

describe("computeClinicalDays", () => {
  const sample = [
    "16/12: TAC control sin cambios.",
    "11/12 guardia: ingreso por dolor torácico. Se interna en observación.",
    "15/12 ingreso: EPOC reagudizado. Se inicia ceftriaxona + claritromicina.",
    "18/12: se comienza meropenem.",
  ].join("\n");

  it("computes admission and antibiotic days from documented dates and today", () => {
    expect(computeClinicalDays(sample, TODAY)).toEqual({ internacion: 20, antibiotico: 16 });
  });

  it("does not invent days when the date is not documented", () => {
    expect(
      computeClinicalDays("Paciente internado por neumonía. Se inicia ceftriaxona.", TODAY),
    ).toEqual({});
    expect(computeClinicalDays("11/12 guardia: ingreso. Sin antibióticos.", TODAY)).toEqual({
      internacion: 20,
    });
  });

  it("handles the year rollover", () => {
    expect(computeClinicalDays("30/12: ingreso hospitalario.", new Date(2027, 0, 2))).toEqual({
      internacion: 4,
    });
  });

  it("ignores dates of labs or starts that are not antibiotic starts", () => {
    expect(
      computeClinicalDays("15/12: leucocitos 12.400. Se inicia control con kinesiología.", TODAY),
    ).toEqual({});
  });
});

describe("applyClinicalDays", () => {
  const evo = "- DÍA 99 DE INTERNACIÓN / DÍA 99 DE ANTIBIÓTICO.\n- NEUROLÓGICO: SIN CAMBIOS.";

  it("replaces an invented header with computed days", () => {
    expect(applyClinicalDays(evo, { internacion: 20, antibiotico: 16 }, true)).toBe(
      "- DÍA 20 DE INTERNACIÓN / DÍA 16 DE ANTIBIÓTICO.\n- NEUROLÓGICO: SIN CAMBIOS.",
    );
  });

  it("removes the header when there is no documented date", () => {
    expect(applyClinicalDays(evo, {}, true)).toBe("- NEUROLÓGICO: SIN CAMBIOS.");
  });

  it("adds only the available day and respects showClinicalDays=false", () => {
    expect(applyClinicalDays("- NEUROLÓGICO: X.", { antibiotico: 5 }, true)).toBe(
      "- DÍA 5 DE ANTIBIÓTICO.\n- NEUROLÓGICO: X.",
    );
    expect(applyClinicalDays(evo, { internacion: 20 }, false)).toBe("- NEUROLÓGICO: SIN CAMBIOS.");
  });
});

describe("classifyStudy", () => {
  it("routes labs and studies to their system", () => {
    expect(classifyStudy("HEMOGRAMA 15/12: HB 12,8")).toBe("HEMATOLÓGICO");
    expect(classifyStudy("PERFIL LIPÍDICO 15/12: LDL 120")).toBe("METABÓLICO");
    expect(classifyStudy("IONOGRAMA 15/12: NORMAL")).toBe("RENAL");
    expect(classifyStudy("HEPATOGRAMA 15/12: GOT 30")).toBe("ABDOMEN");
    expect(classifyStudy("TAC DE ABDOMEN 15/12: SIN HALLAZGOS")).toBe("ABDOMEN");
    expect(classifyStudy("HEMOCULTIVO 15/12: SIN DESARROLLO")).toBe("INFECCIOSO");
    expect(classifyStudy("TROPONINA 15/12: 0,2 NG/ML")).toBe("HEMODINÁMICO");
    expect(classifyStudy("HEMODINAMIA 12/12: STENT")).toBe("HEMODINÁMICO");
    expect(classifyStudy("TAC TÓRAX 16/12: MEJORÍA")).toBe("RESPIRATORIO");
    expect(classifyStudy("TAC DE CEREBRO 15/12: NORMAL")).toBe("NEUROLÓGICO");
    expect(classifyStudy("ANATOMÍA PATOLÓGICA 16/12: NEGATIVA")).toBe("QUIRÚRGICO");
    expect(classifyStudy("ESTUDIO RARO 15/12")).toBeUndefined();
  });
});

describe("routeStudies", () => {
  const evo = [
    "- NEUROLÓGICO: SIN CAMBIOS.",
    "- QUIRÚRGICO: SIN CAMBIOS.",
    "  * HEMODINAMIA 12/12: STENT.",
    "- HEMATOLÓGICO: * HEMOGRAMA 15/12: HB 12,8; PLAQUETAS 210.000.",
    "- RESPIRATORIO: EUPNEICO.",
    "  * IONOGRAMA 15/12: NORMAL.",
  ].join("\n");

  it("moves studies under the right system, splits inline studies and orders systems", () => {
    expect(routeStudies(evo)).toBe(
      [
        "- NEUROLÓGICO: SIN CAMBIOS.",
        "- HEMODINÁMICO:",
        "* HEMODINAMIA 12/12: STENT.",
        "- RESPIRATORIO: EUPNEICO.",
        "- RENAL:",
        "* IONOGRAMA 15/12: NORMAL.",
        "- HEMATOLÓGICO:",
        "* HEMOGRAMA 15/12: HB 12,8; PLAQUETAS 210.000.",
        "- QUIRÚRGICO: SIN CAMBIOS.",
      ].join("\n"),
    );
  });

  it("keeps the day header and does nothing to a single system line", () => {
    expect(routeStudies("- DÍA 3 DE INTERNACIÓN.\n- NEUROLÓGICO: G15/15.")).toBe(
      "- DÍA 3 DE INTERNACIÓN.\n- NEUROLÓGICO: G15/15.",
    );
  });
});

describe("correctMedicationSpelling", () => {
  it("fixes drug typos using the spelling in the source text", () => {
    const source = "Se suspende heparina y se pasa a enoxaparina 40 mg. Continúa clopidogrel 75 mg.";
    const columns: Columns = {
      diagnostico: "",
      evolucion: "",
      plan: "- IAM: ENTOXAPARINA 40 MG; CLOPIDOGREL 75 MG; ASPIRINA 100 MG.",
    };
    const result = correctMedicationSpelling(columns, source);
    expect(result.columns.plan).toBe(
      "- IAM: ENOXAPARINA 40 MG; CLOPIDOGREL 75 MG; ASPIRINA 100 MG.",
    );
    expect(result.corrected).toEqual(["ENTOXAPARINA → ENOXAPARINA"]);
  });
});

describe("isDiagnosisGrounded", () => {
  const source =
    "12/12 guardia: ECG supradesnivel ST V1-V4. Código infarto. Ingreso por dolor torácico opresivo. Antecedente: NAC.";

  it("accepts diagnoses written in the text or with enough grounded words", () => {
    expect(isDiagnosisGrounded("DOLOR TORÁCICO OPRESIVO", source)).toBe(true);
    expect(isDiagnosisGrounded("INFARTO AGUDO DE MIOCARDIO CON SUPRADESNIVEL DEL ST", source)).toBe(true);
  });

  it("accepts the acronym of a diagnosis present in the text", () => {
    expect(isDiagnosisGrounded("NEUMONÍA ADQUIRIDA EN LA COMUNIDAD", source)).toBe(true);
  });

  it("rejects diagnoses that are not backed by the text", () => {
    expect(isDiagnosisGrounded("NEUMONÍA ADQUIRIDA EN LA COMUNIDAD", "Infiltrado LID. Cefalosporina + macrólido.")).toBe(false);
    expect(isDiagnosisGrounded("SEPSIS DE ORIGEN ABDOMINAL", source)).toBe(false);
  });
});

describe("guardián de PLAN a futuro", () => {
  it("detects retrospective clauses and keeps pending/future ones", () => {
    expect(isRetrospectivePlanClause("STENT EN DESCENDENTE ANTERIOR (12/12)")).toBe(true);
    expect(isRetrospectivePlanClause("HEPARINA SUSPENDIDA Y CAMBIO A ENOXAPARINA (15/12)")).toBe(true);
    expect(isRetrospectivePlanClause("TAC CONTROL 16/12 CON MEJORÍA")).toBe(true);
    expect(isRetrospectivePlanClause("VASOACTIVO SUSPENDIDO (16/12)")).toBe(true);
    expect(isRetrospectivePlanClause("ANTIAGREGACIÓN DUAL (CARGA + CLOPIDOGREL 75 MG)")).toBe(false);
    expect(isRetrospectivePlanClause("CEFALOSPORINA DE 3RA GENERACIÓN + MACRÓLIDO")).toBe(false);
    expect(isRetrospectivePlanClause("SOLICITAR UROCULTIVO")).toBe(false);
    expect(isRetrospectivePlanClause("PASA A SALA")).toBe(false);
    expect(isRetrospectivePlanClause("VACUNA ANTIGRIPAL PENDIENTE")).toBe(false);
  });

  it("strips only retrospective clauses, keeping future indications per diagnosis", () => {
    const plan = [
      "- INFARTO AGUDO DE MIOCARDIO: STENT EN DA (12/12); ANTIAGREGACIÓN DUAL; ATORVASTATINA 80 MG; TAC CONTROL 16/12 CON MEJORÍA.",
      "- NEUMONÍA: CEFALOSPORINA; SOLICITAR UROCULTIVO; PASA A SALA.",
      "- EPOC: VACUNA ANTIGRIPAL PENDIENTE.",
    ].join("\n");
    const result = cleanRetrospectivePlan(plan);
    expect(result.plan).toBe(
      [
        "- INFARTO AGUDO DE MIOCARDIO: ANTIAGREGACIÓN DUAL; ATORVASTATINA 80 MG.",
        "- NEUMONÍA: CEFALOSPORINA; SOLICITAR UROCULTIVO; PASA A SALA.",
        "- EPOC: VACUNA ANTIGRIPAL PENDIENTE.",
      ].join("\n"),
    );
    expect(result.removed).toEqual(
      expect.arrayContaining([
        expect.stringContaining("STENT EN DA (12/12)"),
        expect.stringContaining("TAC CONTROL 16/12 CON MEJORÍA"),
      ]),
    );
  });

  it("condenses PLAN into short action bullets without diagnosis labels", () => {
    expect(
      condensePlan(
        "- INFARTO AGUDO DE MIOCARDIO: ANTIAGREGACIÓN DUAL; ATORVASTATINA 80 MG.\n- NEUMONÍA: CEFALOSPORINA + MACRÓLIDO; SOLICITAR TOMOGRAFÍA.",
      ),
    ).toBe(
      "- ANTIAGREGACIÓN DUAL\n- ATORVASTATINA 80 MG\n- CEFALOSPORINA + MACRÓLIDO\n- SOLICITAR TOMOGRAFÍA",
    );
    expect(condensePlan("- PENDING: SOLICITAR HEMOGRAMA; PEDIR INTERCONSULTA")).toBe(
      "- SOLICITAR HEMOGRAMA\n- PEDIR INTERCONSULTA",
    );
    expect(condensePlan("")).toBe("");
  });

  it("reports plan-past violations with context", () => {
    const violations = planOrientationViolations("- NAC: AMOXICILINA; TAC CONTROL 16/12 CON MEJORÍA.");
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({ kind: "plan-past", column: "plan" });
    expect(guardianWarnings(violations)[0]).toContain("PLAN debe ser a futuro");
  });

  it("sanitizeColumns applies the PLAN guardian even with images", () => {
    const result = sanitizeColumns({
      columns: { ...EMPTY, plan: "- NAC: AMOXICILINA; HEPARINA SUSPENDIDA (15/12); SOLICITAR CULTIVO." },
      source: "Sin datos de texto",
      hasImages: true,
      today: TODAY,
    });
    expect(result.columns.plan).toBe("- AMOXICILINA\n- SOLICITAR CULTIVO");
    expect(result.removed.some((line) => line.includes("HEPARINA SUSPENDIDA"))).toBe(true);
  });
});

describe("groundingViolations", () => {
  const source = [
    "11/12 guardia: ingreso por dolor torácico opresivo.",
    "15/12: Hb 12,8; plaquetas 210.000; leucocitos 12.400; se inicia enoxaparina 40 mg.",
    "12/12: troponina 2,3 ng/ml.",
  ].join("\n");

  function columns(): Columns {
    return {
      diagnostico: "- DOLOR TORÁCICO OPRESIVO\n- INFARTO AGUDO DE MIOCARDIO",
      evolucion:
        "- NEUROLÓGICO: SIN CAMBIOS.\n* HEMOGRAMA 15/12: HB 12,8; PLAQUETAS 210.000.\n* TAC TÓRAX 14/12: INFILTRADO.",
      plan: "- DOLOR TORÁCICO OPRESIVO: ENOXAPARINA 40 MG; ASPIRINA 100 MG.",
    };
  }

  it("flags numbers, dates, drugs and diagnoses that are not in the text", () => {
    const violations = groundingViolations(columns(), source);
    expect(violations.some((v) => v.kind === "diagnosis" && v.token.startsWith("INFARTO"))).toBe(true);
    expect(violations.some((v) => v.kind === "date" && v.token === "14/12")).toBe(true);
    expect(violations.some((v) => v.kind === "medication" && v.token === "ASPIRINA")).toBe(true);
    expect(violations.some((v) => v.kind === "number" && v.token === "100")).toBe(true);
    expect(violations.some((v) => v.token === "12,8" || v.token === "210.000")).toBe(false);
    expect(violations.some((v) => v.token === "ENOXAPARINA")).toBe(false);
    expect(violations.some((v) => v.token === "DOLOR TORÁCICO OPRESIVO")).toBe(false);
  });

  it("returns nothing when there are images (values come from the photo)", () => {
    expect(groundingViolations(columns(), source, true)).toEqual([]);
  });

  it("flags retrospective PLAN items even when there are images", () => {
    const cols = columns();
    cols.plan = `${cols.plan}\n- DOLOR TORÁCICO OPRESIVO: HEPARINA SUSPENDIDA (15/12).`;
    const violations = groundingViolations(cols, source, true);
    expect(violations.some((v) => v.kind === "plan-past" && v.column === "plan")).toBe(true);
  });

  it("builds readable warnings", () => {
    const warnings = guardianWarnings(groundingViolations(columns(), source));
    expect(warnings.some((w) => w.includes("Diagnóstico sin respaldo en el texto: INFARTO"))).toBe(true);
    expect(warnings.some((w) => w.includes("Fármaco sin respaldo en el texto (PLAN): ASPIRINA"))).toBe(true);
    expect(warnings.some((w) => w.includes("Fecha sin respaldo en el texto (EVOLUCIÓN): 14/12"))).toBe(true);
  });
});

describe("sanitizeColumns", () => {
  const source = [
    "11/12 guardia: ingreso por dolor torácico opresivo.",
    "15/12: se inicia ceftriaxona. Hb 12,8; plaquetas 210.000; leucocitos 12.400. Se indica enoxaparina 40 mg.",
    "12/12 hemodinamia: stent.",
  ].join("\n");

  const raw: Columns = {
    diagnostico: "- DOLOR TORÁCICO OPRESIVO\n- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD",
    evolucion: [
      "- DÍA 99 DE INTERNACIÓN / DÍA 99 DE ANTIBIÓTICO.",
      "- NEUROLÓGICO: SIN CAMBIOS.",
      "- QUIRÚRGICO: SIN CAMBIOS.",
      "* HEMODINAMIA 12/12: STENT.",
      "* TAC TÓRAX 14/12: INFILTRADO.",
      "- HEMATOLÓGICO: HB 12,8; PLAQUETAS 210.000; LEUCOCITOS 12.400.",
    ].join("\n"),
    plan: [
      "- DOLOR TORÁCICO OPRESIVO: ENOXAPARINA 40 MG; ENTOXAPARINA.",
      "- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD: CEFTRIAXONA 1 G.",
    ].join("\n"),
  };

  it("recomputes days, routes studies, fixes drug spelling and removes ungrounded data", () => {
    const result = sanitizeColumns({ columns: raw, source, today: TODAY });
    expect(result.columns.evolucion).toContain("- DÍA 20 DE INTERNACIÓN / DÍA 16 DE ANTIBIÓTICO.\n- NEUROLÓGICO: SIN CAMBIOS.");
    expect(result.columns.evolucion).toContain("- HEMODINÁMICO:\n* HEMODINAMIA 12/12: STENT.");
    expect(result.columns.evolucion).not.toContain("TAC TÓRAX 14/12");
    expect(result.columns.evolucion.indexOf("- HEMODINÁMICO:")).toBeLessThan(result.columns.evolucion.indexOf("- QUIRÚRGICO:"));
    expect(result.columns.diagnostico).toBe("- DOLOR TORÁCICO OPRESIVO");
    expect(result.columns.plan).toBe("- ENOXAPARINA 40 MG\n- ENOXAPARINA");
    expect(result.violations).toEqual([]);
    expect(result.removed).toEqual(
      expect.arrayContaining([
        expect.stringContaining("NEUMONÍA ADQUIRIDA EN LA COMUNIDAD"),
        expect.stringContaining("TAC TÓRAX 14/12"),
      ]),
    );
    expect(result.corrected).toEqual(
      expect.arrayContaining([
        "ENTOXAPARINA → ENOXAPARINA",
        "Estudios reubicados en su sistema",
        expect.stringContaining("DÍA 20 DE INTERNACIÓN"),
      ]),
    );
  });

  it("drops the day header when the text has no admission or antibiotic date", () => {
    const result = sanitizeColumns({
      columns: { ...EMPTY, evolucion: "- DÍA 4 DE INTERNACIÓN.\n- NEUROLÓGICO: SIN CAMBIOS." },
      source: "Evolución: neurológico sin cambios.",
      today: TODAY,
    });
    expect(result.columns.evolucion).toBe("- NEUROLÓGICO: SIN CAMBIOS.");
  });

  it("with images keeps photo-derived data but still fixes days and routing", () => {
    const result = sanitizeColumns({
      columns: {
        diagnostico: "- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD",
        evolucion: "- QUIRÚRGICO: SIN CAMBIOS.\n* HEMODINAMIA 12/12: STENT.",
        plan: "- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD: CEFTRIAXONA 1 G.",
      },
      source: "Paciente internado. Ver laboratorio.",
      today: TODAY,
      hasImages: true,
    });
    expect(result.columns.diagnostico).toBe("- NEUMONÍA ADQUIRIDA EN LA COMUNIDAD");
    expect(result.columns.evolucion).toContain("* HEMODINAMIA 12/12: STENT.");
    expect(result.columns.evolucion).not.toContain("DÍA ");
    expect(result.violations).toEqual([]);
  });
});
