import { buildEvoExtrasBlock, processingSignature } from "./core";
import type { BedRecord } from "./draft";

/** Central helpers for the derived processing state of a bed (processedSig / processedExtras). */

type ImageRef = { id: string; date: string };

export function bedExtrasBlock(bed: BedRecord | undefined | null): string {
  return buildEvoExtrasBlock(bed ?? undefined);
}

/** Signature of everything the AI saw: input, patient, images and included recorrida/done pendientes. */
export function bedProcessingSignature(bed: BedRecord, images: ImageRef[]): string {
  return processingSignature(bed.input, bed.patient, images, bedExtrasBlock(bed));
}

/** Marks the bed as processed with the current inputs/extras (after a successful AI rerun). */
export function markBedProcessed(bed: BedRecord, images: ImageRef[]): void {
  bed.processedSig = bedProcessingSignature(bed, images);
  bed.processedExtras = bedExtrasBlock(bed);
}

export function resetBedProcessing(bed: BedRecord): void {
  bed.processedSig = undefined;
  bed.processedExtras = undefined;
}

/** True when processed columns exist but the last run used different included extras. */
export function isProcessedStale(bed: BedRecord | undefined | null, hasColumns: boolean): boolean {
  return Boolean(bed) && hasColumns && (bed?.processedExtras ?? "") !== bedExtrasBlock(bed);
}
