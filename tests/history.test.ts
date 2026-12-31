import { describe, expect, it } from "vitest";
import type { Columns } from "../src/core";
import { columnsEqual, diffColumns, diffLines, pushHistory } from "../src/history";
import { estimateCostUsd, formatUsd, priceForModel } from "../src/pricing";
import { parseBackupJson } from "../src/draft";

const cols = (dx: string, evo: string, plan: string): Columns => ({
  diagnostico: dx,
  evolucion: evo,
  plan,
});

describe("history", () => {
  it("appends versions, skips duplicates and caps the list", () => {
    const c1 = cols("- DX", "- EVO", "- PLAN");
    const c2 = cols("- DX2", "- EVO", "- PLAN");
    let history = pushHistory(undefined, c1, "ia", 20, 1);
    history = pushHistory(history, c1, "manual", 20, 2);
    expect(history).toHaveLength(1);
    history = pushHistory(history, c2, "manual", 20, 3);
    expect(history).toHaveLength(2);
    expect(history[1].columns.diagnostico).toBe("- DX2");
    expect(columnsEqual(history[0].columns, c1)).toBe(true);
    expect(columnsEqual(history[1].columns, c1)).toBe(false);
    let capped = history;
    for (let i = 0; i < 30; i++) {
      capped = pushHistory(capped, cols(`- DX${i}`, "- EVO", "- PLAN"), "manual", 20, 10 + i);
    }
    expect(capped).toHaveLength(20);
  });

  it("diffs added and removed lines per column", () => {
    const diff = diffLines("A\nB\nC", "A\nC\nD");
    expect(diff).toEqual([
      { type: "same", text: "A" },
      { type: "del", text: "B" },
      { type: "same", text: "C" },
      { type: "add", text: "D" },
    ]);
    const byCol = diffColumns(cols("A", "B", ""), cols("A\nB", "B", "C"));
    expect(byCol.diagnostico).toEqual([
      { type: "same", text: "A" },
      { type: "add", text: "B" },
    ]);
    expect(byCol.evolucion).toEqual([{ type: "same", text: "B" }]);
    expect(byCol.plan).toEqual([{ type: "add", text: "C" }]);
  });
});

describe("pricing", () => {
  it("estimates cloud cost, local cost and unknown models", () => {
    expect(priceForModel("google/gemini-2.5-flash")?.input).toBe(0.3);
    const cost = estimateCostUsd("gemini-2.5-flash", 1_000_000, 1_000_000);
    expect(cost).toBeCloseTo(2.8, 5);
    expect(estimateCostUsd("medgemma2:e4b", 5000, 5000, "http://localhost:11434/v1")).toBe(0);
    expect(estimateCostUsd("unknown-model", 1000, 1000)).toBeNull();
    expect(formatUsd(0)).toBe("US$ 0.00");
    expect(formatUsd(0.00123)).toBe("US$ 0.0012");
    expect(formatUsd(2.5)).toBe("US$ 2.50");
  });
});

describe("history backup", () => {
  it("preserves column history through JSON backup import", () => {
    const history = pushHistory(undefined, cols("- DX", "- EVO", "- PLAN"), "ia", 20, 100);
    const payload = {
      app: "evolucion-ai",
      version: 1,
      exportedAt: "2026-01-01T00:00:00.000Z",
      beds: [
        {
          id: "bed-1",
          name: "C1",
          order: 1,
          input: "nota",
          patient: "PÉREZ",
          columns: cols("- DX", "- EVO", "- PLAN"),
          updatedAt: 123,
          history,
        },
      ],
      images: [],
    };
    const parsed = parseBackupJson(JSON.stringify(payload));
    expect(parsed.beds[0].history).toHaveLength(1);
    expect(parsed.beds[0].history?.[0].origin).toBe("ia");
    expect(parsed.beds[0].history?.[0].columns.evolucion).toBe("- EVO");
  });
});
