import { describe, expect, it } from "vitest";
import { createBed } from "../src/draft";
import {
  handoffSignature,
  stripPendingBlockFromPlanes,
  syncAfiliacionWithPatient,
  syncPatientWithAfiliacion,
  type HandoffData,
} from "../src/handoff";
import {
  handoffHasContent,
  handoffIsOutdated,
  handoffPendingBlockFor,
  handoffRowData,
  syncHandoffPendingInBed,
} from "../src/handoffTable";

function bedWithPlan() {
  const bed = createBed("C1", 1);
  bed.patient = "PÉREZ, JUAN";
  bed.columns = {
    diagnostico: "- NAC",
    evolucion: "- RESPIRATORIO: ESTABLE",
    plan: "- NAC: CEFALOSPORINA; SOLICITAR CULTIVO; PASA A SALA",
  };
  return bed;
}

describe("handoffTable helpers", () => {
  it("detects content/outdated and builds concise fallback rows with done pendientes", () => {
    const bed = bedWithPlan();
    expect(handoffHasContent(createBed("C2", 2))).toBe(false);
    expect(handoffHasContent(bed)).toBe(true);
    const row = handoffRowData(bed);
    expect(row.planes).toBe("- NAC: CEFALOSPORINA; SOLICITAR CULTIVO; PASA A SALA");
    bed.pendientes = [{ id: "p1", text: "Solicitar eco", done: true }, { id: "p2", text: "No hecho", done: false }];
    expect(handoffPendingBlockFor(bed)).toBe("- PENDIENTES REALIZADOS\n- SOLICITAR ECO");
    expect(handoffRowData(bed).planes).toBe(
      "- NAC: CEFALOSPORINA; SOLICITAR CULTIVO; PASA A SALA\n- PENDIENTES REALIZADOS\n- SOLICITAR ECO",
    );
    bed.includePendientes = false;
    expect(handoffPendingBlockFor(bed)).toBe("");
    expect(handoffRowData(bed).planes).toBe("- NAC: CEFALOSPORINA; SOLICITAR CULTIVO; PASA A SALA");

    const saved: HandoffData = {
      afiliacion: "PÉREZ, JUAN",
      diagnosticos: "- NAC",
      tratamiento: "- CEFALOXINA",
      planes: row.planes,
      updatedAt: 1,
      sourceSig: handoffSignature(bed),
    };
    bed.handoff = saved;
    expect(handoffIsOutdated(bed)).toBe(false);
    bed.columns.plan += "; CONTROL";
    expect(handoffIsOutdated(bed)).toBe(true);
  });

  it("ignores a blank/all-SIN DATOS saved handoff and falls back to local columns", () => {
    const bed = bedWithPlan();
    bed.handoff = {
      afiliacion: "PÉREZ, JUAN\nCI: SIN DATOS\nFI: SIN DATOS",
      diagnosticos: "SIN DATOS",
      tratamiento: "SIN DATOS",
      planes: "SIN DATOS",
      updatedAt: 1,
    };
    const row = handoffRowData(bed);
    expect(row.diagnosticos).toBe("- NAC");
    expect(row.planes).toBe("- NAC: CEFALOSPORINA; SOLICITAR CULTIVO; PASA A SALA");
    bed.pendientes = [{ id: "p1", text: "Solicitar eco", done: true }];
    expect(syncHandoffPendingInBed(bed)).toBe(false);
  });

  it("keeps handoff fields linked to the live bed columns and patient", () => {
    const bed = bedWithPlan();
    bed.columns.diagnostico = "- SEPSSIS";
    bed.columns.plan = "- PIPERACILINA-TAZOBACTAM\n- SOLICITAR HEMOGRAMA";
    bed.patient = "GÓMEZ, ANA — CLÍNICA MÉDICA";
    bed.handoff = {
      afiliacion: "PÉREZ, JUAN (58 AÑOS)\nCI: 1",
      diagnosticos: "- NAC",
      tratamiento: "- CEFALOSPORINA",
      planes: "- PASA A SALA",
      updatedAt: 1,
    };
    const row = handoffRowData(bed);
    expect(row.diagnosticos).toBe("- SEPSSIS");
    expect(row.planes).toBe("- PIPERACILINA-TAZOBACTAM\n- SOLICITAR HEMOGRAMA");
    expect(row.afiliacion).toBe("GÓMEZ, ANA (58 AÑOS)\nCI: 1");
    expect(row.tratamiento).toBe("- CEFALOSPORINA");
  });

  it("syncs affiliation/patient names and strips the managed pending block", () => {
    expect(syncAfiliacionWithPatient("PÉREZ, JUAN (72 AÑOS)\nCI: 1", "GÓMEZ, ANA — SALA")).toBe(
      "GÓMEZ, ANA (72 AÑOS)\nCI: 1",
    );
    expect(syncPatientWithAfiliacion("PÉREZ, JUAN — CLÍNICA MÉDICA", "GÓMEZ, ANA (58 AÑOS)\nCI: 1")).toBe(
      "GÓMEZ, ANA — CLÍNICA MÉDICA",
    );
    expect(
      stripPendingBlockFromPlanes("- PLAN A\n- PLAN B\n- PENDIENTES REALIZADOS\n- ECO", "- PENDIENTES REALIZADOS\n- ECO"),
    ).toBe("- PLAN A\n- PLAN B");
  });

  it("syncs existing handoff rows with done pendientes and respects toggles/manual edits", () => {
    const bed = bedWithPlan();
    bed.handoff = {
      afiliacion: "PÉREZ, JUAN",
      diagnosticos: "- NAC",
      tratamiento: "- CEFALOSPORINA",
      planes: "- PASA A SALA",
      updatedAt: 1,
    };
    expect(syncHandoffPendingInBed(bed)).toBe(false);
    bed.pendientes = [{ id: "p1", text: "Solicitar eco", done: true }];
    expect(syncHandoffPendingInBed(bed)).toBe(true);
    expect(bed.handoff?.planes).toBe("- PASA A SALA\n- PENDIENTES REALIZADOS\n- SOLICITAR ECO");
    expect(bed.handoff?.pendingBlock).toBe("- PENDIENTES REALIZADOS\n- SOLICITAR ECO");
    expect(syncHandoffPendingInBed(bed)).toBe(false);
    bed.includePendientes = false;
    expect(syncHandoffPendingInBed(bed)).toBe(true);
    expect(bed.handoff?.planes).toBe("- PASA A SALA");
    expect(bed.handoff?.pendingBlock).toBe("");
    // Manual edit inside the block: don't clobber it.
    bed.includePendientes = true;
    expect(syncHandoffPendingInBed(bed)).toBe(true);
    bed.handoff = { ...bed.handoff!, planes: "- PASA A SALA\n- PENDIENTES REALIZADOS\n- EDITADO A MANO" };
    bed.pendientes = [{ id: "p1", text: "Otro", done: true }];
    expect(syncHandoffPendingInBed(bed)).toBe(false);
    expect(bed.handoff?.planes).toContain("EDITADO A MANO");
  });
});
