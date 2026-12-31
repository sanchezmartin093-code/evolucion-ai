import { describe, expect, it } from "vitest";
import { createBed } from "../src/draft";
import {
  bedExtrasBlock,
  bedProcessingSignature,
  isProcessedStale,
  markBedProcessed,
  resetBedProcessing,
} from "../src/bedState";

describe("bedState derived processing state", () => {
  it("marks processed with extras and resets cleanly", () => {
    const bed = createBed("C1", 1);
    bed.input = "nota";
    bed.patient = "Pérez";
    bed.recorrida = "Agregar aspirina";
    bed.pendientes = [{ id: "p1", text: "Solicitar eco", done: true }];
    const images = [{ id: "img1", date: "2026-12-30" }];
    markBedProcessed(bed, images);
    expect(bed.processedExtras).toBe(bedExtrasBlock(bed));
    expect(bed.processedSig).toBe(bedProcessingSignature(bed, images));
    expect(bed.processedExtras).toContain("RECORRIDA\nAgregar aspirina");
    expect(isProcessedStale(bed, true)).toBe(false);
    bed.pendientes[0].done = false;
    expect(isProcessedStale(bed, true)).toBe(true);
    resetBedProcessing(bed);
    expect(bed.processedSig).toBeUndefined();
    expect(bed.processedExtras).toBeUndefined();
    expect(isProcessedStale(bed, false)).toBe(false);
    expect(bedExtrasBlock(undefined)).toBe("");
  });
});
