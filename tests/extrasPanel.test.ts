import { describe, expect, it } from "vitest";
import { createBed } from "../src/draft";
import { buildEvoExtrasBlock } from "../src/core";
import {
  addPendingToBed,
  isExtrasStale,
  removePendingFromBed,
  togglePendingInBed,
} from "../src/extrasPanel";

describe("extrasPanel pure helpers", () => {
  it("adds, toggles and removes pending items locally (trimmed, ignores blanks)", () => {
    const bed = createBed("C1", 1);
    expect(addPendingToBed(bed, "   ", "p0")).toBeNull();
    expect(bed.pendientes).toEqual([]);
    const item = addPendingToBed(bed, "  Solicitar eco  ", "p1");
    expect(item).toEqual({ id: "p1", text: "Solicitar eco", done: false });
    addPendingToBed(bed, "Interconsulta", "p2");
    expect(bed.pendientes).toHaveLength(2);
    expect(togglePendingInBed(bed, "p1")).toBe(true);
    expect(bed.pendientes?.[0].done).toBe(true);
    expect(togglePendingInBed(bed, "missing")).toBe(false);
    expect(removePendingFromBed(bed, "p1")).toBe(true);
    expect(bed.pendientes?.map((entry) => entry.id)).toEqual(["p2"]);
    expect(removePendingFromBed(bed, "p1")).toBe(false);
  });

  it("marks the processed columns stale only when included extras differ and columns exist", () => {
    const bed = { ...createBed("C1", 1), recorrida: "Agregar aspirina", columns: { diagnostico: "", evolucion: "", plan: "- X" } };
    expect(isExtrasStale(bed, false)).toBe(false);
    expect(isExtrasStale({ ...bed, processedExtras: "" }, true)).toBe(true);
    expect(isExtrasStale({ ...bed, processedExtras: buildEvoExtrasBlock(bed) }, true)).toBe(false);
    // Hiding the recorrida changes the included block, so the previous run is stale.
    expect(isExtrasStale({ ...bed, includeRecorrida: false, processedExtras: buildEvoExtrasBlock(bed) }, true)).toBe(true);
    // Done pendientes are part of the block; checking one changes the expected signature.
    const withPending = { ...bed, pendientes: [{ text: "Solicitar eco", done: true }], processedExtras: buildEvoExtrasBlock(bed) };
    expect(isExtrasStale(withPending, true)).toBe(true);
    expect(isExtrasStale({ ...withPending, processedExtras: buildEvoExtrasBlock(withPending) }, true)).toBe(false);
    expect(isExtrasStale(undefined, true)).toBe(false);
  });
});
