export type ColumnKey = "diagnostico" | "evolucion" | "plan";
import { tr, tf } from "./i18n";

export const COLUMN_KEYS: ColumnKey[] = ["diagnostico", "evolucion", "plan"];

export type LimitUnit = "chars" | "words";

export interface ColumnSpec {
  key: ColumnKey;
  title: string;
  instruction: string;
  limit: number;
  unit: LimitUnit;
  /** Whether the column limit is active (can be toggled without losing the configured value). */
  limitEnabled: boolean;
}

/** Limit actually applied: 0 when the column limit is disabled or unset. */
export function effectiveLimit(spec: Pick<ColumnSpec, "limit" | "limitEnabled">): number {
  if (spec.limitEnabled === false) return 0;
  return spec.limit > 0 ? spec.limit : 0;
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
    limitEnabled: true,
  },
  {
    key: "evolucion",
    title: "Evolución",
    instruction:
      'Estado actual por sistemas, con los estudios como sub-ítems "* ESTUDIO FECHA: HALLAZGO" debajo del sistema que corresponda (p. ej. hemograma y coagulación en HEMATOLÓGICO; perfil lipídico, glucemia y función tiroidea en METABÓLICO). Valores de laboratorio relevantes y sus tendencias. "SIN DATOS REGISTRADOS" en los sistemas sin información.',
    limit: 2500,
    unit: "chars",
    limitEnabled: true,
  },
  {
    key: "plan",
    title: "Plan",
    instruction:
      'Lista corta y concisa de acciones a futuro, una por línea con "- " y pocas palabras (EJ.: "- ANTIAGREGACIÓN DUAL", "- ATORVASTATINA 80 MG", "- SOLICITAR TOMOGRAFÍA", "- PEDIR INTERCONSULTA"). Sin repetir diagnósticos ni explicaciones largas. Solo tratamientos indicados o a continuar, estudios solicitados o pendientes, interconsultas y disposición documentados.',
    limit: 1000,
    unit: "chars",
    limitEnabled: true,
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
      limitEnabled: typeof item.limitEnabled === "boolean" ? item.limitEnabled : true,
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

const CHECK_STOPWORDS = new Set([
  "CON",
  "DEL",
  "ENTRE",
  "SOBRE",
  "PARA",
  "SIN",
  "POR",
  "LOS",
  "LAS",
  "UNA",
  "UNO",
  "QUE",
  "COMO",
  "SUS",
  "ESA",
  "ESE",
  "EN",
  "LA",
  "EL",
  "DE",
  "Y",
  "E",
  "O",
  "A",
  "AL",
]);

export function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Deterministic checks on the three columns (no AI). Returns human-readable
 * warnings for the doctor to review before copying or sending.
 */
export interface CompletenessOptions {
  /** Ordered system names of the active template (defaults to CLINICAL_SYSTEMS). */
  systems?: readonly string[];
  /** When true, systems without data are meant to be omitted, so absent ones are not flagged. */
  omitEmpty?: boolean;
}

export function checkCompleteness(columns: Columns, options: CompletenessOptions = {}): string[] {
  const warnings: string[] = [];
  const evo = columns.evolucion.toUpperCase();
  const dx = columns.diagnostico.toUpperCase();
  const plan = columns.plan.toUpperCase();
  const systems = options.systems?.length ? options.systems : CLINICAL_SYSTEMS;

  const evoLines = evo.split("\n").map((line) => line.trim());
  const evoFlat = stripAccents(evoLines.join("\n"));

  if (!options.omitEmpty) {
    const missing = systems.filter(
      (system) => !evoFlat.includes(`- ${stripAccents(system.toUpperCase())}`),
    );
    if (missing.length) {
      warnings.push(tf("Falta(n) en EVOLUCIÓN: {missing}.", { missing: missing.join(", ") }));
    }
  }

  const withoutData = systems.filter((system) => {
    const norm = stripAccents(system.toUpperCase());
    const line = evoLines.find((item) => stripAccents(item).startsWith(`- ${norm}`));
    return Boolean(line && line.includes("SIN DATOS REGISTRADOS"));
  });
  if (withoutData.length) {
    warnings.push(tf("Sistemas sin datos: {list}.", { list: withoutData.join(", ") }));
  }

  const dxItems = dx
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- "))
    .map((line) => line.slice(2).trim())
    .filter(Boolean);

  const planItems = plan
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- "));
  const labeledPlanItems = planItems.some((line) => /^-\s+[^:]{2,}:\s*\S/.test(line));
  if (labeledPlanItems) {
    const planNorm = stripAccents(plan);
    const planWords = planNorm
      .replace(/[()[\].,;:]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    const planWordSet = new Set(planWords);
    const coveredByPlan = (token: string): boolean => {
      if (planNorm.includes(token)) return true;
      if (token.length < 5) return false;
      const head = token.slice(0, 5);
      return planWords.some(
        (word) => word.length >= 5 && (word.startsWith(head) || token.startsWith(word.slice(0, 5))),
      );
    };
    for (const item of dxItems) {
      const significant = stripAccents(item)
        .replace(/[()[\].,;:]/g, " ")
        .split(/\s+/)
        .filter((word) => word.length > 2 && !CHECK_STOPWORDS.has(word));
      if (!significant.length) continue;
      const tokens = significant.slice(0, 2);
      const acronym = significant.map((word) => word[0]).join("");
      const coveredByTokens = tokens.every(coveredByPlan);
      const coveredByAcronym = acronym.length >= 3 && planWordSet.has(acronym);
      if (!coveredByTokens && !coveredByAcronym) {
        const label = item.length > 64 ? `${item.slice(0, 61).trimEnd()}…` : item;
        warnings.push(tf("Diagnóstico sin ítem en el PLAN: {label}.", { label }));
      }
    }
  }

  if (!dxItems.length || dx.includes("SIN DIAGNÓSTICOS REGISTRADOS")) {
    warnings.push(tr("DIAGNÓSTICO vacío o sin diagnósticos registrados."));
  }
  if (!planItems.length || plan.includes("SIN INDICACIONES REGISTRADAS")) {
    warnings.push(tr("PLAN vacío o sin indicaciones registradas."));
  }

  const illegible = (evo.match(/FECHA NO LEGIBLE/g) ?? []).length;
  if (illegible) {
    warnings.push(
      tf("Hay {n} estudio(s) con FECHA NO LEGIBLE: revisalos antes de enviar.", { n: illegible }),
    );
  }

  const pending = (`${dx}\n${evo}\n${plan}`.match(/PENDIENTE/g) ?? []).length;
  if (pending) {
    warnings.push(
      tf("Hay {n} ítem(s) marcados PENDIENTE: verificá si siguen pendientes y su fecha.", { n: pending }),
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

/** DD/MM/AAAA for clinical labels. */
export function formatDayLabel(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/**
 * Input for the next day: the consolidated columns become the base text at the
 * top of the entry box, so the doctor only adds what is new.
 */
export function buildNextDayInput(
  columns: Columns,
  specs: ColumnSpec[],
  dateLabel: string,
): string {
  const sections: string[] = [];
  for (const spec of specs) {
    const text = columns[spec.key]?.trim().toUpperCase() ?? "";
    if (text) sections.push(`${spec.title.toUpperCase()}\n${text}`);
  }
  if (!sections.length) return "";
  return `--- EVOLUCIÓN PREVIA (${dateLabel}) ---\n${sections.join("\n\n")}`;
}

/** Stable short fingerprint of what the AI saw: input text, patient, images and included extras (recorrida + done pendientes). */
export function processingSignature(
  input: string,
  patient: string,
  images: Array<{ id: string; date: string }>,
  extras = "",
): string {
  const source = [
    input.trim(),
    patient.trim(),
    ...images.map((image) => `${image.id}@${image.date}`),
    extras.trim(),
  ].join("\u001f");
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < source.length; i++) {
    const ch = source.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const a = (h1 >>> 0).toString(16).padStart(8, "0");
  const b = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${a}${b}-${source.length}`;
}

export interface ProcessingBed {
  input: string;
  patient: string;
  columns: Columns;
  processedSig?: string;
  recorrida?: string;
  pendientes?: Array<{ text?: string; done?: boolean }>;
  includeRecorrida?: boolean;
  includePendientes?: boolean;
}

/** True when the bed has content and its input/images changed since the last processing. */
export function isBedPending(
  bed: ProcessingBed,
  images: Array<{ id: string; date: string }>,
): boolean {
  const hasContent = Boolean(bed.input.trim()) || images.length > 0;
  if (!hasContent) return false;
  const hasColumns = COLUMN_KEYS.some((key) => (bed.columns[key] ?? "").trim().length > 0);
  if (!bed.processedSig) return !hasColumns;
  return (
    processingSignature(bed.input, bed.patient, images, buildEvoExtrasBlock(bed)) !==
    bed.processedSig
  );
}

export type BedStatus = "empty" | "pending" | "done" | "over";

/** Visual state of a bed chip: empty, draft pending, processed, or over limit. */
export function bedStatus(
  bed: ProcessingBed,
  specs: ColumnSpec[],
  hasImages = false,
): BedStatus {
  const hasColumns = COLUMN_KEYS.some((key) => (bed.columns[key] ?? "").trim().length > 0);
  if (hasColumns) {
    const over = COLUMN_KEYS.some((key) => {
      const spec = specs.find((item) => item.key === key) ?? DEFAULT_COLUMNS[COLUMN_KEYS.indexOf(key)];
      const limit = effectiveLimit(spec);
      if (limit <= 0) return false;
      return limitStatus(bed.columns[key] ?? "", limit, spec.unit).over > 0;
    });
    return over ? "over" : "done";
  }
  if (bed.input.trim() || bed.patient.trim() || hasImages) return "pending";
  return "empty";
}

export interface ProviderPreset {
  id: string;
  name: string;
  baseUrl: string;
  model: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: "gemini",
    name: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
  },
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "google/gemini-2.5-flash",
  },
  {
    id: "ollama",
    name: "Ollama local",
    baseUrl: "http://localhost:11434/v1",
    model: "medgemma2:e4b",
  },
  { id: "custom", name: "Personalizado", baseUrl: "", model: "" },
];

export function providerIdFor(baseUrl: string): string {
  const norm = baseUrl.trim().replace(/\/+$/, "").toLowerCase();
  const found = PROVIDER_PRESETS.find(
    (preset) => preset.baseUrl && preset.baseUrl.replace(/\/+$/, "").toLowerCase() === norm,
  );
  if (found) return found.id;
  try {
    const url = new URL(norm);
    const host = url.hostname.toLowerCase();
    if (url.port === "11434" || host === "ollama" || host.startsWith("ollama.") || host.includes(".ollama")) {
      return "ollama";
    }
  } catch {
    if (/:11434(?:\/|$)/.test(norm)) return "ollama";
  }
  return "custom";
}

/**
 * Concatenates every bed's processed columns, one below another, ready to
 * copy or save as .md. Beds without any result are skipped.
 */
export interface EvolutionExtrasInput {
  recorrida?: string;
  pendientes?: Array<{ text?: string; done?: boolean }>;
  /** false = el usuario ocultó la recorrida de la evolución (por defecto true). */
  includeRecorrida?: boolean;
  /** false = el usuario ocultó los pendientes hechos de la evolución/entrega (por defecto true). */
  includePendientes?: boolean;
  /** Encabezados opcionales (el mockup en inglés los traduce; por defecto español). */
  recorridaLabel?: string;
  pendientesLabel?: string;
}

/**
 * Bloque determinístico que se anexa a la EVO (evolución del día):
 * la recorrida médica y solo los pendientes marcados como hechos.
 */
export function buildEvoExtrasBlock(extras?: EvolutionExtrasInput | null): string {
  if (!extras) return "";
  const blocks: string[] = [];
  const recorrida = extras.includeRecorrida === false ? "" : (extras.recorrida ?? "").trim();
  if (recorrida) blocks.push(`${extras.recorridaLabel ?? "RECORRIDA"}\n${recorrida}`);
  const done = extras.includePendientes === false
    ? []
    : (extras.pendientes ?? [])
        .filter((item) => item && item.done && (item.text ?? "").trim())
        .map((item) => `- ${(item.text ?? "").trim().replace(/^[-*•]\s+/, "")}`);
  if (done.length) blocks.push(`${extras.pendientesLabel ?? "PENDIENTES REALIZADOS"}\n${done.join("\n")}`);
  return blocks.join("\n\n");
}

/** Anexa (o quita, con block vacío) el bloque de extras al final de la EVO. */
export function appendEvoExtras(base: string, block: string): string {
  const cleanBase = (base ?? "").replace(/\s+$/, "");
  const cleanBlock = (block ?? "").trim();
  if (!cleanBlock) return cleanBase;
  return cleanBase ? `${cleanBase}\n\n${cleanBlock}` : cleanBlock;
}

export function buildAllBedsText(beds: ExportBed[], specs: ColumnSpec[]): string {
  const blocks: string[] = [];
  for (const bed of beds) {
    const sections: string[] = [];
    for (const spec of specs) {
      const text = bed.columns[spec.key]?.trim().toUpperCase() ?? "";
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

  throw new OutputError(tr("La respuesta de la IA no es un JSON válido."), raw);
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
      tf("La respuesta de la IA no trajo la(s) columna(s): {missing}.", { missing: missing.join(", ") }),
      raw,
    );
  }
  return result;
}

export function parseColumnResponse(raw: string, key: ColumnKey): string {
  const record = toRecord(extractJsonValue(raw));
  const value = pickValue(record, key);
  if (!value) {
    throw new OutputError(tf("La respuesta de la IA no trajo la columna \"{key}\"", { key }), raw);
  }
  return value;
}

/* ============================================================
 * Texto plano editable → columnas
 * ============================================================ */

function plainHeadingKey(line: string, specs: ColumnSpec[]): ColumnKey | undefined {
  const normalized = stripAccents(line.trim().toUpperCase())
    .replace(/^[-*•]\s*/, "")
    .replace(/[:\s]+$/, "");
  if (!normalized) return undefined;
  for (const spec of specs) {
    const title = stripAccents(spec.title.trim().toUpperCase()).replace(/[:\s]+$/, "");
    if (title && normalized === title) return spec.key;
  }
  const aliases: Record<string, ColumnKey> = {
    DIAGNOSTICO: "diagnostico",
    DX: "diagnostico",
    EVOLUCION: "evolucion",
    EVO: "evolucion",
    PLAN: "plan",
  };
  return aliases[normalized];
}

export interface PlainTextColumns {
  patient?: string;
  columns: Partial<Columns>;
}

/**
 * Parses the editable plain text ("PACIENTE: …" + sections "DIAGNÓSTICO",
 * "EVOLUCIÓN", "PLAN") back into columns. Sections keep their line breaks;
 * a heading with no content clears that column. Unknown text is ignored.
 */
export function parsePlainText(text: string, specs: ColumnSpec[]): PlainTextColumns {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const buckets: Partial<Record<ColumnKey, string[]>> = {};
  const found: ColumnKey[] = [];
  let patient: string | undefined;
  let current: ColumnKey | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!current) {
      const match = /^PACIENTE\s*:\s*(.*)$/i.exec(trimmed);
      if (match) {
        patient = match[1].trim();
        continue;
      }
    }
    const key = plainHeadingKey(trimmed, specs);
    if (key) {
      if (!buckets[key]) {
        buckets[key] = [];
        found.push(key);
      }
      current = key;
      continue;
    }
    if (current) buckets[current]!.push(line);
  }

  const columns: Partial<Columns> = {};
  for (const key of found) {
    columns[key] = normalizeColumn((buckets[key] ?? []).join("\n"));
  }
  const result: PlainTextColumns = { columns };
  if (patient !== undefined) result.patient = patient.toUpperCase();
  return result;
}

/**
 * WhatsApp turns lines starting with "- " or "* " into bullets ("•").
 * Replacing them with an en dash keeps visible dashes in the sent message.
 */
export function whatsAppDashes(text: string): string {
  return text.replace(/^(\s*)[-*]\s+/gm, "$1\u2013 ");
}
