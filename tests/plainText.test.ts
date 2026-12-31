import { describe, expect, it, vi } from "vitest";
import { DEFAULT_COLUMNS, type ColumnKey } from "../src/core";
import { createBed } from "../src/draft";
import { PlainTextController, type PlainTextHost } from "../src/plainText";

function makeHarness() {
  const text: Record<ColumnKey, string> = { diagnostico: "- nac", evolucion: "- estable", plan: "- alta" };
  const el = { value: "" } as unknown as HTMLTextAreaElement;
  let patient = "Pérez, Juan";
  const bed = createBed("C1", 1);
  const host: PlainTextHost = {
    columns: () => DEFAULT_COLUMNS,
    columnText: (key) => text[key],
    setColumnText: (key, value) => {
      text[key] = value;
    },
    patient: () => patient,
    setPatient: (value) => {
      patient = value;
    },
    activeBed: () => bed,
    plainTextEl: () => el,
    plainCopyBtn: () => null,
    plainShareBtn: () => null,
    barCopyBtn: () => null,
    confirmIfUngrounded: async () => true,
    updateChecklist: vi.fn(),
    updateActiveChipLabel: vi.fn(),
    scheduleDraftSave: vi.fn(),
    scheduleNoteSync: vi.fn(),
    flashCopied: vi.fn(),
  };
  return { text, el, host, bed, getPatient: () => patient };
}

describe("PlainTextController", () => {
  it("builds the complete plain text uppercase with the patient header", () => {
    const { text, el, host } = makeHarness();
    const controller = new PlainTextController(host);
    text.diagnostico = "  - nac  ";
    text.plan = "- alta";
    expect(controller.buildPlainText()).toBe(
      "PACIENTE: PÉREZ, JUAN\n\nDIAGNÓSTICO\n- NAC\n\nEVOLUCIÓN\n- ESTABLE\n\nPLAN\n- ALTA",
    );
    controller.updatePlainText();
    expect(el.value).toContain("DIAGNÓSTICO\n- NAC");
  });

  it("syncs edited plain text back to columns/patient and schedules draft/note sync", () => {
    const { text, el, host, bed } = makeHarness();
    const controller = new PlainTextController(host);
    el.value = "PACIENTE: Gómez, Ana\n\nDIAGNÓSTICO\n- SEPSIS\n\nEVOLUCIÓN\n- AFEBRIL\n\nPLAN\n- CONTROL";
    controller.syncToColumns();
    expect(host.setPatient).toBeDefined();
    expect(text).toEqual({ diagnostico: "- SEPSIS", evolucion: "- AFEBRIL", plan: "- CONTROL" });
    // Rebuild with the new patient value.
    controller.updatePlainText();
    expect(el.value).toContain("DIAGNÓSTICO\n- SEPSIS");
    expect(host.scheduleDraftSave).toHaveBeenCalled();
    expect(host.scheduleNoteSync).toHaveBeenCalledWith(bed);
    expect(host.updateChecklist).toHaveBeenCalled();
    expect(host.updateActiveChipLabel).toHaveBeenCalled();
  });

  it("schedules and cancels the debounced plain-text sync", () => {
    vi.useFakeTimers();
    try {
      const { host } = makeHarness();
      const controller = new PlainTextController(host);
      const spy = vi.spyOn(controller, "syncToColumns");
      controller.scheduleSync();
      vi.advanceTimersByTime(250);
      expect(spy).toHaveBeenCalledOnce();
      controller.scheduleSync();
      controller.cancelScheduledSync();
      vi.advanceTimersByTime(250);
      expect(spy).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
