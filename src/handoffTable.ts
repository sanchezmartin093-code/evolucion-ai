import type { BedRecord } from "./draft";
import {
  buildDonePendingHandoffBlock,
  fallbackHandoff,
  handoffSignature,
  hasUsableHandoff,
  joinHandoffPlanes,
  syncHandoffPendingBlock,
  type HandoffData,
} from "./handoff";

export type HandoffCellKey = "afiliacion" | "diagnosticos" | "tratamiento" | "planes";

export const HANDOFF_COLUMNS: Array<{ key: HandoffCellKey; label: string; title: string }> = [
  { key: "afiliacion", label: "Datos de afiliación", title: "Datos de afiliación" },
  { key: "diagnosticos", label: "Diagnósticos", title: "Diagnósticos" },
  { key: "tratamiento", label: "Tratamiento", title: "Tratamiento" },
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
  if (bed.handoff && hasUsableHandoff(bed.handoff)) return bed.handoff;
  const base = fallbackHandoff({
    box: bed.name,
    patient: bed.patient,
    columns: bed.columns,
  });
  return { ...base, planes: joinHandoffPlanes(base.planes, handoffPendingBlockFor(bed)) };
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
