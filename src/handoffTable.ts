import type { BedRecord } from "./draft";
import { cleanRetrospectivePlan, condensePlan } from "./guardians";
import { SIN_DATOS } from "./handoff";
import {
  buildDonePendingHandoffBlock,
  fallbackHandoff,
  handoffSignature,
  hasUsableHandoff,
  joinHandoffPlanes,
  syncAfiliacionWithPatient,
  syncHandoffPendingBlock,
  type HandoffData,
} from "./handoff";

export type HandoffCellKey = "afiliacion" | "diagnosticos" | "tratamiento" | "laboratorio" | "planes";

export const HANDOFF_COLUMNS: Array<{ key: HandoffCellKey; label: string; title: string }> = [
  { key: "afiliacion", label: "Datos de afiliación", title: "Datos de afiliación" },
  { key: "diagnosticos", label: "Diagnósticos", title: "Diagnósticos" },
  { key: "tratamiento", label: "Tratamiento", title: "Tratamiento" },
  { key: "laboratorio", label: "Laboratorio", title: "Laboratorio" },
  { key: "planes", label: "Planes", title: "Planes" },
];

export function handoffHasContent(bed: BedRecord): boolean {
  return Boolean(
    bed.input.trim() ||
      bed.columns.diagnostico.trim() ||
      bed.columns.evolucion.trim() ||
      bed.columns.plan.trim(),
  );
}

export function handoffIsOutdated(bed: BedRecord): boolean {
  return Boolean(
    bed.handoff?.sourceSig && bed.handoff.sourceSig !== handoffSignature(bed),
  );
}

/** Managed block of done pendientes currently included in the handoff Planes cell. */
export function handoffPendingBlockFor(bed: BedRecord): string {
  return bed.includePendientes === false ? "" : buildDonePendingHandoffBlock(bed.pendientes);
}

export function handoffRowData(bed: BedRecord): Omit<HandoffData, "updatedAt" | "sourceSig"> {
  const base = fallbackHandoff({
    box: bed.name,
    patient: bed.patient,
    columns: bed.columns,
  });
  const saved = bed.handoff && hasUsableHandoff(bed.handoff) ? bed.handoff : null;
  const afiliacion = syncAfiliacionWithPatient(saved?.afiliacion ?? base.afiliacion, bed.patient);
  const diagnosticos = bed.columns.diagnostico.trim() || SIN_DATOS;
  const rawPlan = bed.columns.plan.trim();
  const futurePlan = rawPlan ? condensePlan(cleanRetrospectivePlan(rawPlan).plan) : SIN_DATOS;
  const planes = joinHandoffPlanes(futurePlan, handoffPendingBlockFor(bed));
  return {
    afiliacion,
    diagnosticos,
    tratamiento: saved?.tratamiento ?? base.tratamiento,
    laboratorio: saved?.laboratorio ?? base.laboratorio ?? SIN_DATOS,
    planes,
  };
}

/**
 * Keeps an existing handoff row's Planes in sync with the current done pendientes.
 * Returns true when the bed changed and should be saved; manual edits inside the managed block are respected.
 */
export function syncHandoffPendingInBed(bed: BedRecord): boolean {
  if (!bed.handoff || !hasUsableHandoff(bed.handoff)) return false;
  const synced = syncHandoffPendingBlock(
    bed.handoff.planes,
    bed.handoff.pendingBlock ?? "",
    handoffPendingBlockFor(bed),
  );
  if (!synced.changed) return false;
  bed.handoff = { ...bed.handoff, planes: synced.planes, pendingBlock: synced.block };
  return true;
}
