export type ColumnKey = "diagnostico" | "evolucion" | "plan";

export const COLUMN_KEYS: ColumnKey[] = ["diagnostico", "evolucion", "plan"];

export type LimitUnit = "chars" | "words";

export interface ColumnSpec {
  key: ColumnKey;
  title: string;
  instruction: string;
  limit: number;
  unit: LimitUnit;
}

export type Columns = Record<ColumnKey, string>;

export interface ImageMeta {
  index: number;
  name: string;
  date: string;
}

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

export const DEFAULT_COLUMNS: ColumnSpec[] = [
  {
    key: "diagnostico",
    title: "Diagnóstico",
    instruction:
      'Diagnósticos activos, uno por línea y precedido por "- ", ordenados de mayor a menor importancia clínica. Unificar diagnósticos relacionados en un solo ítem. No inventar diagnósticos.',
    limit: 500,
    unit: "chars",
  },
  {
    key: "evolucion",
    title: "Evolución",
    instruction:
      'Estado actual por sistemas, con los estudios como sub-ítems "* ESTUDIO FECHA: HALLAZGO" debajo del sistema que corresponda (p. ej. hemograma y coagulación en HEMATOLÓGICO; perfil lipídico, glucemia y función tiroidea en METABÓLICO). Valores de laboratorio relevantes y sus tendencias. "SIN DATOS REGISTRADOS" en los sistemas sin información.',
    limit: 2500,
    unit: "chars",
  },
  {
    key: "plan",
    title: "Plan",
    instruction:
      'Un ítem por diagnóstico, en el mismo orden que la columna de diagnóstico, con el formato "- DIAGNÓSTICO: INDICACIONES". Tratamiento, estudios pendientes, interconsultas y disposición. Solo lo documentado.',
    limit: 1000,
    unit: "chars",
  },
];

export function mergeColumnSpecs(input: unknown): ColumnSpec[] {
  const list: Partial<ColumnSpec>[] = Array.isArray(input)
    ? (input as Partial<ColumnSpec>[])
    : [];
  return COLUMN_KEYS.map((key, index) => {
    const fallback = DEFAULT_COLUMNS[index];
    const hasKeys = list.some(
      (item) => item && typeof item === "object" && typeof (item as { key?: unknown }).key === "string",
    );
    const byKey = list.find(
      (item) => item && typeof item === "object" && (item as { key?: unknown }).key === key,
    );
    const raw = byKey ?? (hasKeys ? undefined : list[index]);
    const item: Partial<ColumnSpec> = raw && typeof raw === "object" ? raw : {};
    return {
      key,
      title:
        typeof item.title === "string" && item.title.trim()
          ? item.title.trim()
          : fallback.title,
      instruction:
        typeof item.instruction === "string" && item.instruction.trim()
          ? item.instruction
          : fallback.instruction,
      limit:
        typeof item.limit === "number" && Number.isFinite(item.limit) && item.limit >= 0
          ? Math.floor(item.limit)
          : fallback.limit,
      unit: item.unit === "words" ? "words" : item.unit === "chars" ? "chars" : fallback.unit,
    };
  });
}

export function normalizeColumn(text: string): string {
  return text.replace(/\r\n?/g, "\n").trim().toUpperCase();
}

export function countUnits(text: string, unit: LimitUnit): number {
  if (unit === "chars") return text.length;
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export interface LimitStatus {
  count: number;
  limit: number;
  unit: LimitUnit;
  over: number;
  remaining: number;
}

export function limitStatus(text: string, limit: number, unit: LimitUnit): LimitStatus {
  const count = countUnits(text, unit);
  const effective = limit > 0 ? limit : 0;
  return {
    count,
    limit: effective,
    unit,
    over: effective > 0 ? Math.max(0, count - effective) : 0,
    remaining: effective > 0 ? Math.max(0, effective - count) : 0,
  };
}

export const CLINICAL_SYSTEMS = [
  "NEUROLÓGICO",
  "HEMODINÁMICO",
  "RESPIRATORIO",
  "INFECCIOSO",
  "RENAL",
  "HEMATOLÓGICO",
  "METABÓLICO",
  "ABDOMEN",
  "QUIRÚRGICO",
] as const;

const CHECK_STOPWORDS = new Set(["CON", "DEL", "ENTRE", "SOBRE", "PARA", "SIN", "POR", "LOS", "LAS"]);

export function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Deterministic checks on the three columns (no AI). Returns human-readable
 * warnings for the doctor to review before copying or sending.
 */
export function checkCompleteness(columns: Columns): string[] {
  const warnings: string[] = [];
  const evo = columns.evolucion.toUpperCase();
  const dx = columns.diagnostico.toUpperCase();
  const plan = columns.plan.toUpperCase();

  const evoLines = evo.split("\n").map((line) => line.trim());
  const evoFlat = stripAccents(evoLines.join("\n"));

  const missing = CLINICAL_SYSTEMS.filter(
    (system) => !evoFlat.includes(`- ${stripAccents(system)}`),
  );
  if (missing.length) {
    warnings.push(`Falta(n) en EVOLUCIÓN: ${missing.join(", ")}.`);
  }

  const withoutData = CLINICAL_SYSTEMS.filter((system) => {
    const norm = stripAccents(system);
    const line = evoLines.find((item) => stripAccents(item).startsWith(`- ${norm}`));
    return Boolean(line && line.includes("SIN DATOS REGISTRADOS"));
  });
  if (withoutData.length) {
    warnings.push(`Sistemas sin datos: ${withoutData.join(", ")}.`);
  }

  const dxItems = dx
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- "))
    .map((line) => line.slice(2).trim())
    .filter(Boolean);

  const planNorm = stripAccents(plan);
  for (const item of dxItems) {
    const tokens = stripAccents(item)
      .replace(/[()[\].,;:]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 3 && !CHECK_STOPWORDS.has(word))
      .slice(0, 2);
    if (!tokens.length) continue;
    const covered = tokens.every((word) => planNorm.includes(word));
    if (!covered) {
      const label = item.length > 64 ? `${item.slice(0, 61).trimEnd()}…` : item;
      warnings.push(`Diagnóstico sin ítem en el PLAN: ${label}.`);
    }
  }

  const planItems = plan
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- "));

  if (!dxItems.length || dx.includes("SIN DIAGNÓSTICOS REGISTRADOS")) {
    warnings.push("DIAGNÓSTICO vacío o sin diagnósticos registrados.");
  }
  if (!planItems.length || plan.includes("SIN INDICACIONES REGISTRADAS")) {
    warnings.push("PLAN vacío o sin indicaciones registradas.");
  }

  const illegible = (evo.match(/FECHA NO LEGIBLE/g) ?? []).length;
  if (illegible) {
    warnings.push(
      `Hay ${illegible} estudio(s) con FECHA NO LEGIBLE: revisalos antes de enviar.`,
    );
  }

  const pending = (evo.match(/PENDIENTE/g) ?? []).length;
  if (pending) {
    warnings.push(
      `Hay ${pending} ítem(s) marcados PENDIENTE: verificá si siguen pendientes y su fecha.`,
    );
  }

  return warnings;
}

/** "PÉREZ, JUAN — CAMA 12 — CLÍNICA MÉDICA" -> "PÉREZ, JUAN" */
export function shortPatientName(patient: string): string {
  return (patient.split(/\s*(?:—|–|\|)\s*|\s+-\s+/)[0] ?? "").trim();
}

/** Tab label: "C1: PÉREZ, JUAN" (or just "C1" when the bed has no patient yet). */
export function bedChipLabel(bed: { name: string; patient: string }): string {
  const name = bed.name.trim();
  const short = shortPatientName(bed.patient).toUpperCase();
  return short ? `${name}: ${short}` : name;
}

export interface ExportBed {
  name: string;
  patient: string;
  columns: Columns;
}

/**
 * Concatenates every bed's processed columns, one below another, ready to
 * copy or save as .md. Beds without any result are skipped.
 */
export function buildAllBedsText(beds: ExportBed[], specs: ColumnSpec[]): string {
  const blocks: string[] = [];
  for (const bed of beds) {
    const sections: string[] = [];
    for (const spec of specs) {
      const text = bed.columns[spec.key]?.trim() ?? "";
      if (!text) continue;
      sections.push(`${spec.title.toUpperCase()}\n${text}`);
    }
    if (!sections.length) continue;
    const header: string[] = [`=== ${bed.name.trim().toUpperCase()} ===`];
    const patient = bed.patient.trim().toUpperCase();
    if (patient) header.push(`PACIENTE: ${patient}`);
    blocks.push(`${header.join("\n")}\n\n${sections.join("\n\n")}`);
  }
  return blocks.join("\n\n");
}

export class OutputError extends Error {
  constructor(
    message: string,
    readonly raw: string,
  ) {
    super(message);
    this.name = "OutputError";
  }
}

function tryParseJson(candidate: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(candidate) };
  } catch {
    return { ok: false };
  }
}

export function extractJsonValue(raw: string): unknown {
  let text = raw.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fenced) text = fenced[1].trim();

  const direct = tryParseJson(text);
  if (direct.ok) return direct.value;

  const objStart = text.indexOf("{");
  const objEnd = text.lastIndexOf("}");
  if (objStart !== -1 && objEnd > objStart) {
    const parsed = tryParseJson(text.slice(objStart, objEnd + 1));
    if (parsed.ok) return parsed.value;
  }

  const arrStart = text.indexOf("[");
  const arrEnd = text.lastIndexOf("]");
  if (arrStart !== -1 && arrEnd > arrStart) {
    const parsed = tryParseJson(text.slice(arrStart, arrEnd + 1));
    if (parsed.ok) return parsed.value;
  }

  throw new OutputError("La respuesta de la IA no es un JSON válido.", raw);
}

const KEY_ALIASES: Record<ColumnKey, string[]> = {
  diagnostico: ["diagnosticos", "diagnostico actual", "diagnosticos activos", "dx"],
  evolucion: ["evolucion actual", "evolucion clinica", "evo"],
  plan: ["plan terapeutico", "plan de manejo", "plan actual", "conducta"],
};

function normalizeKeyName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function pickValue(record: Record<string, unknown>, key: ColumnKey): string | undefined {
  const wanted = [key, ...KEY_ALIASES[key]];
  for (const [name, value] of Object.entries(record)) {
    if (
      wanted.includes(normalizeKeyName(name)) &&
      typeof value === "string" &&
      value.trim()
    ) {
      return value.trim();
    }
  }

  const index = COLUMN_KEYS.indexOf(key);
  for (const value of Object.values(record)) {
    if (!Array.isArray(value) || value.length !== 3) continue;
    const item: unknown = value[index];
    if (typeof item === "string" && item.trim()) return item.trim();
    if (item && typeof item === "object") {
      const inner = item as Record<string, unknown>;
      const text = inner.text ?? inner.content ?? inner.value ?? inner.body;
      if (typeof text === "string" && text.trim()) return text.trim();
    }
  }
  return undefined;
}

function toRecord(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) {
    return { diagnostico: value[0], evolucion: value[1], plan: value[2] };
  }
  if (value && typeof value === "object") return value as Record<string, unknown>;
  return {};
}

export function parseColumns(raw: string): Columns {
  const record = toRecord(extractJsonValue(raw));
  const result = {} as Columns;
  const missing: ColumnKey[] = [];
  for (const key of COLUMN_KEYS) {
    const value = pickValue(record, key);
    if (value) result[key] = value;
    else missing.push(key);
  }
  if (missing.length) {
    throw new OutputError(
      `La respuesta de la IA no trajo la(s) columna(s): ${missing.join(", ")}.`,
      raw,
    );
  }
  return result;
}

export function parseColumnResponse(raw: string, key: ColumnKey): string {
  const record = toRecord(extractJsonValue(raw));
  const value = pickValue(record, key);
  if (!value) {
    throw new OutputError(`La respuesta de la IA no trajo la columna "${key}".`, raw);
  }
  return value;
}
