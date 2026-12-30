import { describe, expect, it } from "vitest";
import {
  DEFAULT_COLUMNS,
  OutputError,
  type ChatMessage,
} from "../src/core";
import {
  overLimitColumns,
  runPipelineSteps,
  type ChatFn,
  type PipelineConfig,
} from "../src/pipeline";
import {
  clearBedImages,
  createBed,
  deleteBed,
  exportAllData,
  importAllData,
  isBedEmpty,
  listBeds,
  loadBedImages,
  nextBedName,
  parseBackupJson,
  saveBed,
  sortBeds,
} from "../src/draft";

const GOOD = {
  diagnostico: "- infarto agudo de miocardio",
  evolucion: "- NEUROLÓGICO: G15/15",
  plan: "- STENT",
};

function makeConfig(overrides: Partial<PipelineConfig> = {}): PipelineConfig {
  return {
    columns: DEFAULT_COLUMNS.map((column) => ({ ...column })),
    extraInstructions: "",
    promptOptions: {},
    autoShorten: false,
    ...overrides,
  };
}

function scriptedChat(responses: Array<string | Error>): {
  chat: ChatFn;
  calls: ChatMessage[][];
} {
  const calls: ChatMessage[][] = [];
  const chat: ChatFn = async (messages) => {
    calls.push(messages);
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    if (next instanceof Error) throw next;
    return next ?? "";
  };
  return { chat, calls };
}

function userText(call: ChatMessage[]): string {
  const content = call[1]?.content ?? "";
  if (typeof content === "string") return content;
  return content.map((part) => (part.type === "text" ? part.text : "")).join("\n");
}

describe("runPipelineSteps", () => {
  it("runs a happy path in one call and normalizes to uppercase", async () => {
    const { chat, calls } = scriptedChat([JSON.stringify(GOOD)]);
    const result = await runPipelineSteps({
      input: "evolución desordenada",
      images: [],
      config: makeConfig(),
      chat,
    });
    expect(calls).toHaveLength(1);
    expect(result.columns).toEqual({
      diagnostico: "- INFARTO AGUDO DE MIOCARDIO",
      evolucion: "- NEUROLÓGICO: G15/15",
      plan: "- STENT",
    });
    expect(result.shortened).toEqual([]);
    expect(result.remainingOver).toEqual([]);
    const system = calls[0][0].content;
    expect(typeof system === "string" && system.includes("SIN CAMBIOS")).toBe(true);
    expect(userText(calls[0])).toContain("evolución desordenada");
    expect(userText(calls[0])).toContain("FECHA ACTUAL (HOY):");
  });

  it("includes today's date in the user message when given", async () => {
    const { chat, calls } = scriptedChat([JSON.stringify(GOOD)]);
    await runPipelineSteps({
      input: "x",
      images: [],
      config: makeConfig(),
      chat,
      now: new Date(2026, 11, 30),
    });
    expect(userText(calls[0])).toContain("FECHA ACTUAL (HOY): 30/12/2026");
  });

  it("passes prompt options through to the system prompt", async () => {
    const { chat, calls } = scriptedChat([JSON.stringify(GOOD)]);
    await runPipelineSteps({
      input: "x",
      images: [],
      config: makeConfig({ promptOptions: { leadWithChanges: false, showClinicalDays: false } }),
      chat,
    });
    const system = String(calls[0][0].content);
    expect(system).not.toContain("SIN CAMBIOS");
    expect(system).not.toContain("DÍA <N> DE INTERNACIÓN");
  });

  it("repairs invalid JSON with one extra call and shows the raw answer to the model", async () => {
    const { chat, calls } = scriptedChat(["no es json", JSON.stringify(GOOD)]);
    const result = await runPipelineSteps({
      input: "x",
      images: [],
      config: makeConfig(),
      chat,
    });
    expect(calls).toHaveLength(2);
    expect(result.columns.diagnostico).toBe("- INFARTO AGUDO DE MIOCARDIO");
    const repair = calls[1];
    expect(repair).toHaveLength(4);
    expect(repair[2]).toEqual({ role: "assistant", content: "no es json" });
    expect(repair[3].role).toBe("user");
  });

  it("throws OutputError when the repair also fails", async () => {
    const { chat, calls } = scriptedChat(["nada", "tampoco"]);
    await expect(
      runPipelineSteps({ input: "x", images: [], config: makeConfig(), chat }),
    ).rejects.toBeInstanceOf(OutputError);
    expect(calls).toHaveLength(2);
  });

  it("auto-shortens an over-limit column in a single pass", async () => {
    const columns = DEFAULT_COLUMNS.map((column) =>
      column.key === "evolucion" ? { ...column, limit: 40 } : { ...column },
    );
    const long = "- NEUROLÓGICO: " + "A".repeat(120);
    const shortened = "- NEUROLÓGICO: LÚCIDO, G15/15";
    const { chat, calls } = scriptedChat([
      JSON.stringify({ ...GOOD, evolucion: long }),
      JSON.stringify({ evolucion: shortened }),
    ]);
    const result = await runPipelineSteps({
      input: "x",
      images: [],
      config: makeConfig({ columns, autoShorten: true }),
      chat,
    });
    expect(calls).toHaveLength(2);
    expect(result.shortened).toEqual(["evolucion"]);
    expect(result.remainingOver).toEqual([]);
    expect(result.columns.evolucion).toBe(shortened.toUpperCase());
    const shortenSystem = String(calls[1][0].content);
    expect(shortenSystem).toContain("EDITOR CLÍNICO");
    expect(String(calls[1][1].content)).toContain("CLAVE: evolucion");
  });

  it("does only ONE shorten pass and reports what still exceeds the limit", async () => {
    const columns = DEFAULT_COLUMNS.map((column) =>
      column.key === "evolucion" ? { ...column, limit: 20 } : { ...column },
    );
    const long = "- NEURO: " + "A".repeat(100);
    const stillLong = "- NEURO: " + "A".repeat(60);
    const { chat, calls } = scriptedChat([
      JSON.stringify({ ...GOOD, evolucion: long }),
      JSON.stringify({ evolucion: stillLong }),
    ]);
    const result = await runPipelineSteps({
      input: "x",
      images: [],
      config: makeConfig({ columns, autoShorten: true }),
      chat,
    });
    expect(calls).toHaveLength(2);
    expect(result.shortened).toEqual(["evolucion"]);
    expect(result.remainingOver).toEqual(["evolucion"]);
    expect(result.columns.evolucion).toBe(stillLong.toUpperCase());
  });

  it("keeps the original column when the shortening call fails", async () => {
    const columns = DEFAULT_COLUMNS.map((column) =>
      column.key === "evolucion" ? { ...column, limit: 20 } : { ...column },
    );
    const long = "- NEURO: " + "A".repeat(100);
    const { chat } = scriptedChat([
      JSON.stringify({ ...GOOD, evolucion: long }),
      new Error("network down"),
    ]);
    const result = await runPipelineSteps({
      input: "x",
      images: [],
      config: makeConfig({ columns, autoShorten: true }),
      chat,
    });
    expect(result.shortened).toEqual([]);
    expect(result.remainingOver).toEqual(["evolucion"]);
    expect(result.columns.evolucion).toBe(long.toUpperCase());
  });

  it("ignores columns without limit", () => {
    const columns = DEFAULT_COLUMNS.map((column) => ({ ...column, limit: 0 }));
    const result = overLimitColumns(
      { diagnostico: "X".repeat(10_000), evolucion: "", plan: "" },
      columns,
    );
    expect(result).toEqual([]);
  });

  it("sends images as multimodal content with study dates", async () => {
    const { chat, calls } = scriptedChat([JSON.stringify(GOOD)]);
    await runPipelineSteps({
      input: "",
      images: [{ name: "lab.jpg", dataUrl: "data:image/jpeg;base64,AAA", date: "2026-12-15" }],
      config: makeConfig(),
      chat,
    });
    const user = calls[0][1].content;
    expect(Array.isArray(user)).toBe(true);
    if (Array.isArray(user)) {
      expect(user.some((part) => part.type === "image_url")).toBe(true);
      const text = user
        .filter((part) => part.type === "text")
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("\n");
      expect(text).toContain("SIN TEXTO PEGADO");
      expect(text).toContain("FECHA DEL ESTUDIO: 15/12/2026");
    }
  });
});

describe("beds helpers", () => {
  it("creates empty beds and detects emptiness", () => {
    const bed = createBed("CAMA 1", 1);
    expect(isBedEmpty(bed)).toBe(true);
    expect(isBedEmpty({ ...bed, input: "algo" })).toBe(false);
    expect(isBedEmpty({ ...bed, patient: "Pérez" })).toBe(false);
    expect(isBedEmpty({ ...bed, columns: { ...bed.columns, plan: "- x" } })).toBe(false);
  });

  it("names the next bed C<n> after the highest C number", () => {
    const beds = [
      createBed("C1", 1),
      createBed("C3", 2),
      createBed("AISLAMIENTO", 3),
    ];
    expect(nextBedName(beds)).toBe("C4");
    expect(nextBedName([createBed("CAMA 6", 1)])).toBe("C7");
    expect(nextBedName([createBed("AISLAMIENTO", 1)])).toBe("C2");
    expect(nextBedName([])).toBe("C1");
  });

  it("sorts beds by order", () => {
    const beds = [createBed("B", 2), createBed("A", 1), createBed("C", 3)];
    expect(sortBeds(beds).map((bed) => bed.name)).toEqual(["A", "B", "C"]);
  });

  it("degrades gracefully when IndexedDB is not available", async () => {
    const beds = await listBeds();
    expect(beds).toHaveLength(1);
    expect(beds[0].name).toBe("C1");
    await expect(loadBedImages("bed-x")).resolves.toEqual([]);
    await expect(saveBed(beds[0])).resolves.toBeUndefined();
    await expect(deleteBed("bed-x")).resolves.toBeUndefined();
    await expect(clearBedImages("bed-x")).resolves.toBeUndefined();
  });
});

describe("backup helpers", () => {
  it("parses a valid backup and normalizes missing fields", () => {
    const payload = parseBackupJson(
      JSON.stringify({
        app: "evolucion-ai",
        version: 1,
        beds: [
          {
            id: "b1",
            name: "C1",
            order: 1,
            input: "texto",
            patient: "PÉREZ, JUAN",
            columns: { diagnostico: "- dx", evolucion: "- evo", plan: "- plan" },
          },
          { id: "b2", name: "C2" },
          "basura",
        ],
        images: [
          { id: "i1", bedId: "b1", name: "lab.jpg", dataUrl: "data:image/jpeg;base64,AAA", date: "2026-12-15" },
          { id: "i2" },
        ],
      }),
    );
    expect(payload.app).toBe("evolucion-ai");
    expect(payload.beds).toHaveLength(2);
    expect(payload.beds[1]).toMatchObject({
      id: "b2",
      name: "C2",
      input: "",
      columns: { diagnostico: "", evolucion: "", plan: "" },
    });
    expect(payload.images).toHaveLength(1);
    expect(payload.images[0]).toMatchObject({ bedId: "b1", name: "lab.jpg" });
  });

  it("keeps the note reference and processed signature when present", () => {
    const payload = parseBackupJson(
      JSON.stringify({
        app: "evolucion-ai",
        version: 1,
        beds: [
          {
            id: "b1",
            name: "C1",
            processedSig: "abc123-10",
            note: {
              path: "Evoluciones/C1 - Evolución.md",
              createdAt: "2026-12-30T10:00:00.000Z",
              model: "gemini-2.5-flash",
              attachmentPaths: ["Evoluciones/adjuntos/Estudio 1.jpg", 42],
            },
          },
        ],
      }),
    );
    expect(payload.beds[0].processedSig).toBe("abc123-10");
    expect(payload.beds[0].note).toEqual({
      path: "Evoluciones/C1 - Evolución.md",
      createdAt: "2026-12-30T10:00:00.000Z",
      model: "gemini-2.5-flash",
      attachmentPaths: ["Evoluciones/adjuntos/Estudio 1.jpg"],
    });
  });

  it("rejects files that are not Evolución AI backups", () => {
    expect(() => parseBackupJson("no es json")).toThrow(/JSON válido/);
    expect(() => parseBackupJson(JSON.stringify({ app: "otra", beds: [] }))).toThrow(
      /no es un backup/,
    );
    expect(() => parseBackupJson(JSON.stringify({ app: "evolucion-ai", beds: [] }))).toThrow(
      /no contiene camas/,
    );
  });

  it("exports a default payload and refuses import without IndexedDB", async () => {
    const payload = await exportAllData();
    expect(payload.app).toBe("evolucion-ai");
    expect(payload.beds.length).toBeGreaterThanOrEqual(1);
    await expect(importAllData(payload)).rejects.toThrow(/IndexedDB/);
  });
});
