import type { Columns } from "./core";
import { tr } from "./i18n";
import { extractJsonValue, normalizeColumn, shortPatientName, stripAccents } from "./core";
import { createStoredZip } from "./docx";

export const SIN_DATOS = "SIN DATOS";

export interface HandoffData {
  afiliacion: string;
  diagnosticos: string;
  tratamiento: string;
  laboratorio?: string;
  planes: string;
  updatedAt: number;
  sourceSig?: string;
  /** Último bloque de pendientes hechos anexado a planes, para reemplazarlo sin duplicar. */
  pendingBlock?: string;
}

export interface HandoffFields {
  nombre?: string;
  edad?: string;
  ci?: string;
  fi?: string;
  vvp?: string;
  vvc?: string;
  svd?: string;
  sng?: string;
  diagnosticos?: string;
  tratamiento?: string;
  laboratorio?: string;
  planes?: string;
}

export interface HandoffSource {
  box: string;
  patient?: string;
  columns?: Partial<Columns>;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatShortDate(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

export function formatFullDate(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function validYmd(day: number, month: number, year: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

/** Parses DD/MM[/YY(YY)] or YYYY-MM-DD into a local date. Missing year resolves like guardians. */
export function parseFlexibleDate(value: string, today: Date): Date | undefined {
  const text = value.trim();
  if (!text) return undefined;
  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    if (validYmd(day, month, year)) return new Date(year, month - 1, day);
  }
  const m = /(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?/.exec(text);
  if (!m) return undefined;
  const day = Number(m[1]);
  const month = Number(m[2]);
  let year: number;
  if (m[3]) {
    const parsed = Number(m[3]);
    year = m[3].length === 2 ? 2000 + parsed : parsed;
  } else {
    const current = today.getFullYear();
    const candidate = new Date(current, month - 1, day);
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    year = candidate.getTime() > start.getTime() ? current - 1 : current;
  }
  if (!validYmd(day, month, year)) return undefined;
  return new Date(year, month - 1, day);
}

/** "Día N" counting the start day as day 1. */
export function daysSince(date: Date, today: Date): number | undefined {
  const from = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const to = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((to - from) / 86_400_000) + 1;
  return days >= 1 ? days : undefined;
}

function cleanValue(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || /^sin\s+datos/i.test(trimmed)) return "";
  if (/^(n\/?a|ninguno|no registra|desconocid[oa]|-|—)$/i.test(trimmed)) return "";
  return trimmed;
}

function normalizeEdad(value: unknown): string {
  const raw = cleanValue(value);
  if (!raw) return "";
  const match = /(\d{1,3})/.exec(raw);
  if (!match) return raw.toUpperCase();
  return `${Number(match[1])} AÑOS`;
}

/** "15/12" -> "15/12 · D16"; text without a date is kept as-is. */
export function formatDatedLine(value: unknown, today: Date): string {
  const raw = cleanValue(value);
  if (!raw) return SIN_DATOS;
  const date = parseFlexibleDate(raw, today);
  if (!date) return raw.toUpperCase();
  const days = daysSince(date, today);
  return days !== undefined ? `${formatShortDate(date)} · D${days}` : formatShortDate(date);
}

export function formatAfiliacion(fields: HandoffFields, today: Date): string {
  const nombre = cleanValue(fields.nombre)?.toUpperCase() || SIN_DATOS;
  const edad = normalizeEdad(fields.edad);
  const ci = cleanValue(fields.ci)?.toUpperCase() || SIN_DATOS;
  const fiRaw = cleanValue(fields.fi);
  const fiDate = fiRaw ? parseFlexibleDate(fiRaw, today) : undefined;
  const di = fiDate ? daysSince(fiDate, today) : undefined;
  let fiLine: string;
  if (fiDate) {
    fiLine = `${formatFullDate(fiDate)}${di !== undefined ? ` · DI: D${di}` : ""}`;
  } else {
    fiLine = fiRaw ? fiRaw.toUpperCase() : SIN_DATOS;
  }
  const lines = [
    edad && nombre !== SIN_DATOS ? `${nombre} (${edad})` : edad ? `${SIN_DATOS} (${edad})` : nombre,
    `CI: ${ci}`,
    `FI: ${fiLine}`,
    `VVP: ${formatDatedLine(fields.vvp, today)}`,
    `VVC: ${formatDatedLine(fields.vvc, today)}`,
    `SVD: ${formatDatedLine(fields.svd, today)}`,
    `SNG: ${formatDatedLine(fields.sng, today)}`,
  ];
  return lines.join("\n");
}

const ACTION_RE =
  /\b(SOLICITAR|PENDIENTE|INTERCONSULTA|CONTROL(?:AR|ES)?|PASA|ALTA|VACUNA|REPETIR|CULTIVO|BIOPSIA|ESTUDIO|TAC|ECOGRAF\w*|ECO|RX|RADIOGRAF\w*|LABORATORIO|CONSULTA|DERIVAR|EVALUAR|INICIAR|AGREGAR|SUSPENDER|AJUSTAR|TITULAR|MONITOR\w*|OBSERVAR|RETIRO|CUIDADO|TOLERANCIA|COMPLETAR|DIETA|DEAMBULAR|CURACI[OÓ]N)\b/i;

/**
 * Fallback determinístico para la columna Planes de la Entrega: extrae solo las
 * acciones concretas de la columna PLAN (estudios, interconsultas, controles,
 * disposición), sin repetir diagnósticos ni tratamientos.
 */
export function concisePlanesFromPlan(plan: string | undefined, maxItems = 4): string {
  const text = normalizeColumn(plan ?? "");
  if (!text) return SIN_DATOS;
  const items: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let content = line.replace(/^[-*]\s*/, "").trim();
    const colon = content.indexOf(":");
    if (colon > 0) content = content.slice(colon + 1);
    for (const rawClause of content.split(/[;.]/)) {
      const clause = rawClause.trim().replace(/^[-*]\s*/, "").replace(/\s+/g, " ");
      if (!clause || !ACTION_RE.test(clause)) continue;
      const item = clause.toUpperCase();
      if (!items.includes(item)) items.push(item);
      if (items.length >= maxItems) break;
    }
    if (items.length >= maxItems) break;
  }
  return items.length ? items.map((item) => `- ${item}`).join("\n") : SIN_DATOS;
}

/**
 * Guard determinístico para la Entrega: si el modelo devolvió Planes demasiado largo
 * (más de `maxItems` líneas, líneas muy largas, mucho texto o repitiendo diagnósticos),
 * se reemplaza por la extracción concisa de acciones de la columna PLAN.
 */
export function ensureConciseHandoffPlanes(
  planes: string | undefined,
  opts: { plan?: string; diagnosticos?: string; maxItems?: number; maxChars?: number } = {},
): string {
  const maxItems = opts.maxItems ?? 4;
  const maxChars = opts.maxChars ?? 420;
  const clean = (planes ?? "").trim();
  if (!clean || clean === SIN_DATOS) return concisePlanesFromPlan(opts.plan, maxItems);
  const lines = clean
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return concisePlanesFromPlan(opts.plan, maxItems);
  const dxLines = normalizeColumn(opts.diagnosticos ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line.length >= 8);
  const repeatsDx = lines.some((line) => {
    const text = line.replace(/^[-*]\s*/, "").trim();
    return dxLines.some((dx) => {
      const prefix = dx.slice(0, Math.min(dx.length, 30));
      return prefix.length >= 8 && text.toUpperCase().startsWith(prefix.toUpperCase());
    });
  });
  const tooLongLine = lines.some((line) => line.replace(/^[-*]\s*/, "").length > 120);
  if (lines.length > maxItems || clean.length > maxChars || tooLongLine || repeatsDx) {
    return concisePlanesFromPlan(opts.plan, maxItems);
  }
  return lines.map((line) => (/^[-*]\s+/.test(line) ? line : `- ${line}`)).join("\n");
}

function ensureDashLines(value: string | undefined, fallback: string): string {
  const text = normalizeColumn(value ?? "");
  const body = text || normalizeColumn(fallback) || SIN_DATOS;
  if (!body || body === SIN_DATOS) return SIN_DATOS;
  return body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (/^[-*]\s+/.test(line) ? line : `- ${line}`))
    .join("\n");
}

export interface HandoffParseContext {
  box: string;
  today?: Date;
  patient?: string;
  columns?: Partial<Columns>;
}

const FIELD_ALIASES: Record<keyof HandoffFields, string[]> = {
  nombre: ["nombre", "nombre y apellido", "paciente", "nombre completo"],
  edad: ["edad", "edad anos", "edad años"],
  ci: ["ci", "cedula", "documento", "dni", "ci cedula"],
  fi: ["fi", "fecha ingreso", "fecha de ingreso", "ingreso"],
  vvp: ["vvp", "via periferica", "vía periférica", "acceso periferico", "acceso periférico"],
  vvc: ["vvc", "via central", "vía central", "acceso central", "cvc"],
  svd: ["svd", "sonda vesical", "sonda vesical permanente"],
  sng: ["sng", "sonda nasogastrica", "sonda nasogástrica"],
  diagnosticos: ["diagnosticos", "diagnósticos", "diagnostico", "diagnóstico", "dx"],
  tratamiento: ["tratamiento", "tratamientos", "tratamiento actual"],
  laboratorio: ["laboratorio", "labs", "laboratorio clinico", "laboratorio clínico"],
  planes: ["planes", "plan", "plan de manejo", "conducta"],
};

function normKey(key: string): string {
  return stripAccents(key.toLowerCase().trim()).replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function pickFields(record: Record<string, unknown>): HandoffFields {
  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    normalized[normKey(key)] = value;
  }
  const fields: HandoffFields = {};
  for (const key of Object.keys(FIELD_ALIASES) as Array<keyof HandoffFields>) {
    for (const alias of FIELD_ALIASES[key]) {
      const value = normalized[normKey(alias)];
      if (typeof value === "string" && value.trim()) {
        fields[key] = value.trim();
        break;
      }
      if (typeof value === "number") {
        fields[key] = String(value);
        break;
      }
    }
  }
  return fields;
}

export function handoffFromFields(
  fields: HandoffFields,
  ctx: HandoffParseContext,
): Omit<HandoffData, "updatedAt" | "sourceSig"> {
  const today = ctx.today ?? new Date();
  const fallbackName = shortPatientName(ctx.patient ?? "").toUpperCase();
  const nombre = cleanValue(fields.nombre) || fallbackName;
  const afiliacion = formatAfiliacion({ ...fields, nombre: nombre || undefined }, today);
  const explicitPlanes = cleanValue(fields.planes);
  return {
    afiliacion,
    diagnosticos: ensureDashLines(fields.diagnosticos, ctx.columns?.diagnostico ?? ""),
    tratamiento: ensureDashLines(fields.tratamiento, ""),
    laboratorio: cleanValue(fields.laboratorio) || SIN_DATOS,
    planes: explicitPlanes
      ? ensureConciseHandoffPlanes(ensureDashLines(fields.planes, ""), {
          plan: ctx.columns?.plan,
          diagnosticos: ctx.columns?.diagnostico,
        })
      : concisePlanesFromPlan(ctx.columns?.plan ?? ""),
  };
}

/** Parses the model's JSON into the four handoff cells. Throws when the JSON is unusable. */
export function parseHandoffResponse(
  raw: string,
  ctx: HandoffParseContext,
): Omit<HandoffData, "updatedAt" | "sourceSig"> {
  let value: unknown;
  try {
    value = extractJsonValue(raw);
  } catch {
    throw new Error(tr("La respuesta de la IA para la entrega no es un JSON válido."));
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(tr("La respuesta de la IA para la entrega no tiene el formato esperado."));
  }
  const record = value as Record<string, unknown>;
  const nested =
    record.entrega && typeof record.entrega === "object"
      ? (record.entrega as Record<string, unknown>)
      : record;
  return handoffFromFields(pickFields(nested), ctx);
}

/** Deterministic starting point when there is no AI handoff yet. */
export function fallbackHandoff(
  ctx: HandoffSource & { today?: Date },
): Omit<HandoffData, "updatedAt" | "sourceSig"> {
  const today = ctx.today ?? new Date();
  return handoffFromFields(
    {},
    { box: ctx.box, today, patient: ctx.patient, columns: ctx.columns },
  );
}

export function buildHandoffSystemPrompt(): string {
  return [
    "SOS UN MÉDICO QUE PREPARA LA ENTREGA DE GUARDIA DE UNA CAMA.",
    "Recibís los datos de UN paciente: cama, campo paciente, texto pegado (evoluciones, notas, informes) y las columnas ya procesadas (DIAGNÓSTICO, EVOLUCIÓN, PLAN), con la FECHA DE HOY.",
    "Extraé y resumí la información en un JSON con EXACTAMENTE estas claves:",
    '{"nombre":"", "edad":"", "ci":"", "fi":"", "vvp":"", "vvc":"", "svd":"", "sng":"", "diagnosticos":"", "tratamiento":"", "laboratorio":"", "planes":""}',
    "",
    "REGLAS:",
    "- Usá SOLO datos que aparezcan en el texto o en las columnas. No inventes ni deduzcas. Si falta un dato, escribí exactamente \"SIN DATOS\".",
    "- nombre: apellido y nombre como figure (EJ.: PÉREZ, JUAN).",
    '- edad: número seguido de "AÑOS" (EJ.: 72 AÑOS), solo si figura la edad.',
    "- ci: número de cédula/DNI/documento tal cual figure.",
    "- fi: fecha de ingreso en formato DD/MM/AAAA (o DD/MM si no hay año).",
    "- vvp: fecha de instalación del acceso venoso periférico vigente; vvc: acceso venoso central; svd: sonda vesical; sng: sonda nasogástrica. Formato DD/MM/AAAA o DD/MM; si hay varios, el vigente más reciente; si no figuran, SIN DATOS. No calcules días.",
    '- diagnosticos: los diagnósticos activos de la columna DIAGNÓSTICO, uno por línea empezando con "- ", sin inventar.',
    '- tratamiento: solo lo activo documentado, uno por línea con "- ": antibióticos con días si constan (EJ.: "- CEFTRIAXONA D(5)"), vasoactivos (noradrenalina, adrenalina, dobutamina) con dosis si figuran, oxígeno (litros), furosemida, insulina, anticoagulación y otros tratamientos vigentes. No incluyas lo suspendido. Si no hay, SIN DATOS.',
    '- laboratorio: extraé SOLO los laboratorios con valor numérico que aparezcan en el texto o columnas. Devolvé 6 líneas en este orden fijo: 1) Na K Cl HCO3 BUN Cr Glu 2) PT PTT INR 3) WBC Hb Hct PLT 4) TB AST ALT ALP 5) pH pCO2 HCO3 pO2 6) Ca Mg P. En cada línea escribí cada ítem como "SIGLA valor" separado por " · " (EJ.: "Na 138 · K 4.2 · Cl 98"). Sin rangos, sin unidades, sin títulos ni texto extra. Si un grupo no tiene datos, dejá la línea vacía; si no hay ningún laboratorio, SIN DATOS.',
    '- planes: MUY CONCISO: SOLO las acciones concretas próximas (qué se va a hacer), por ejemplo estudios a solicitar o pendientes, interconsultas, controles, disposición (EJ.: "- PASA A SALA"). Uno por línea con "- ", máximo 4 ítems breves. NO repitas diagnósticos, antibióticos, dosis ni tratamientos ya indicados; no copies la columna PLAN entera ni texto de la EVOLUCIÓN. Si no hay acciones concretas, SIN DATOS.',
    "- Escribí todo en MAYÚSCULAS y en español. Sin markdown extra.",
    "Respondé ÚNICAMENTE con el objeto JSON válido, sin bloques de código ni texto adicional.",
  ].join("\n");
}

export function buildHandoffUserPrompt(input: {
  bedName: string;
  patient: string;
  sourceText: string;
  columns: Partial<Columns>;
  templateName?: string;
  today: Date;
}): string {
  const source = input.sourceText.trim();
  const clipped =
    source.length > 24_000 ? `${source.slice(0, 24_000)}\n(…TEXTO RECORTADO…)` : source;
  const lines = [
    `FECHA DE HOY: ${formatFullDate(input.today)}`,
    `CAMA: ${input.bedName}`,
    `PACIENTE (campo): ${input.patient.trim() || "(vacío)"}`,
    ...(input.templateName ? [`PLANTILLA CLÍNICA: ${input.templateName}`] : []),
    "",
    "<evoluciones>",
    clipped || "(SIN TEXTO PEGADO)",
    "</evoluciones>",
    "",
    "<columnas>",
    `DIAGNÓSTICO:\n${input.columns.diagnostico?.trim() || "(vacío)"}`,
    `EVOLUCIÓN:\n${input.columns.evolucion?.trim() || "(vacío)"}`,
    `PLAN:\n${input.columns.plan?.trim() || "(vacío)"}`,
    "</columnas>",
    "",
    "Devolvé solo el JSON de la entrega de guardia de esta cama.",
  ];
  return lines.join("\n");
}

export interface HandoffRowText {
  bedName: string;
  patient?: string;
  data: Pick<HandoffData, "afiliacion" | "diagnosticos" | "tratamiento" | "laboratorio" | "planes">;
}

export function splitLabGroups(value: string | undefined): string[][] {
  const raw = (value ?? "").trim();
  if (!raw || /^sin\s+datos$/i.test(raw)) return [];
  return raw
    .split(/\r?\n/)
    .map((line) =>
      line
        .split(/\s*[·•|;]\s*|\s{2,}/)
        .map((item) => item.trim())
        .filter(Boolean),
    )
    .filter((group) => group.length > 0);
}

function block(row: HandoffRowText): string {
  return [
    `=== ${row.bedName.trim().toUpperCase()} ===`,
    "DATOS DE AFILIACIÓN",
    row.data.afiliacion.trim() || SIN_DATOS,
    "DIAGNÓSTICOS",
    row.data.diagnosticos.trim() || SIN_DATOS,
    "TRATAMIENTO",
    row.data.tratamiento.trim() || SIN_DATOS,
    "LABORATORIO",
    row.data.laboratorio?.trim() || SIN_DATOS,
    "PLANES",
    row.data.planes.trim() || SIN_DATOS,
  ].join("\n");
}

export function buildHandoffPlainText(rows: HandoffRowText[], date: Date): string {
  const header = [`ENTREGA DE GUARDIA — ${formatFullDate(date)}`, `PACIENTES: ${rows.length}`];
  const blocks = rows.map(block);
  return [header.join("\n"), ...blocks].join("\n\n");
}

function mdCell(value: string): string {
  return (value.trim() || SIN_DATOS)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .join("<br>")
    .replace(/\|/g, "\\|");
}

export function buildHandoffMarkdown(rows: HandoffRowText[], date: Date): string {
  const lines: string[] = [
    "---",
    `created: ${JSON.stringify(date.toISOString())}`,
    "tipo: entrega-guardia",
    "---",
    "",
    `# Entrega de guardia — ${formatFullDate(date)}`,
    "",
    "| Cama | Datos de afiliación | Diagnósticos | Tratamiento | Laboratorio | Planes |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const row of rows) {
    lines.push(
      `| ${mdCell(row.bedName)} | ${mdCell(row.data.afiliacion)} | ${mdCell(row.data.diagnosticos)} | ${mdCell(row.data.tratamiento)} | ${mdCell(row.data.laboratorio ?? "")} | ${mdCell(row.data.planes)} |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

/** Fingerprint of the data used to build a handoff row; changes when the bed changes. */
/** Bloque determinístico con los pendientes hechos para la columna Planes de la Entrega. */
/** True when the handoff has at least one real generated field (not all SIN DATOS). */
export function hasUsableHandoff(
  data: Pick<HandoffData, "afiliacion" | "diagnosticos" | "tratamiento" | "laboratorio" | "planes"> | null | undefined,
): boolean {
  if (!data) return false;
  const usable = (value: string | undefined): boolean => {
    const text = (value ?? "").trim();
    return Boolean(text) && !/^sin\s+datos$/i.test(text);
  };
  if (usable(data.diagnosticos) || usable(data.tratamiento) || usable(data.laboratorio) || usable(data.planes)) return true;
  return (data.afiliacion ?? "")
    .split(/\r?\n/)
    .slice(1)
    .some((line) => {
      const text = line.trim();
      return Boolean(text) && !/^sin\s+datos$/i.test(text) && !/:\s*sin\s+datos\s*$/i.test(text);
    });
}

export function buildDonePendingHandoffBlock(
  pendientes?: Array<{ text?: string; done?: boolean }>,
  label = "PENDIENTES REALIZADOS",
): string {
  const done = (pendientes ?? [])
    .filter((item) => item && item.done && (item.text ?? "").trim())
    .map((item) => `- ${normalizeColumn(item.text ?? "").replace(/^[-*•]\s+/, "")}`);
  if (!done.length) return "";
  return `- ${label}\n${done.join("\n")}`;
}

/** Une el contenido base de Planes con el bloque de pendientes hechos (SIN DATOS si queda vacío). */
export function joinHandoffPlanes(base: string, block: string): string {
  const cleanBase = (base ?? "").trimEnd();
  const cleanBlock = (block ?? "").trim();
  const hasBase = Boolean(cleanBase) && cleanBase !== SIN_DATOS;
  if (!cleanBlock) return hasBase ? cleanBase : SIN_DATOS;
  return hasBase ? `${cleanBase}\n${cleanBlock}` : cleanBlock;
}

/** Reemplaza el bloque administrado de pendientes en Planes; si el usuario lo editó a mano, no lo toca. */
export function syncHandoffPendingBlock(
  planes: string,
  previousBlock: string,
  nextBlock: string,
): { planes: string; block: string; changed: boolean } {
  const prev = (previousBlock ?? "").trim();
  let base = planes ?? "";
  if (prev) {
    if (!base.endsWith(prev)) return { planes, block: prev, changed: false };
    base = base.slice(0, base.length - prev.length).replace(/\s+$/, "");
  }
  const next = (nextBlock ?? "").trim();
  const joined = joinHandoffPlanes(base, next);
  return { planes: joined, block: next, changed: joined !== planes || prev !== next };
}

/** Replaces the affiliation's first-line name with the current patient field, keeping the age suffix. */
export function syncAfiliacionWithPatient(afiliacion: string, patient?: string): string {
  const short = shortPatientName(patient ?? "").toUpperCase();
  if (!short) return afiliacion;
  const lines = (afiliacion ?? "").split(/\r?\n/);
  if (!lines.length) return short;
  const first = lines[0].trim();
  if (!first || /^sin\s+datos$/i.test(first)) {
    lines[0] = short;
    return lines.join("\n");
  }
  const match = /^(.*?)(\s*\([^)]*\))?$/.exec(first);
  const currentName = (match?.[1] ?? first).trim();
  if (currentName.toUpperCase() === short) return afiliacion;
  const suffix = match?.[2] ?? "";
  lines[0] = `${short}${suffix}`;
  return lines.join("\n");
}

/** Updates the patient field's name from the handoff affiliation first line, preserving bed/service suffix. */
export function syncPatientWithAfiliacion(patient: string, afiliacion: string): string {
  const first = (afiliacion ?? "").split(/\r?\n/)[0]?.trim() ?? "";
  const name = first.replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!name || /^sin\s+datos$/i.test(name)) return patient;
  if (shortPatientName(patient).toUpperCase() === name.toUpperCase()) return patient;
  const suffix = /\s*(?:—|–|\|)\s*.+$/.exec(patient)?.[0] ?? "";
  return `${name}${suffix}`;
}

/** Removes the managed done-pendientes block from an edited Planes cell value. */
export function stripPendingBlockFromPlanes(planes: string, block: string): string {
  const value = (planes ?? "").trimEnd();
  const cleanBlock = (block ?? "").trim();
  if (!cleanBlock) return value.trim();
  if (!value.endsWith(cleanBlock)) return value.trim();
  return value.slice(0, value.length - cleanBlock.length).trimEnd();
}

export function handoffSignature(source: {
  input: string;
  patient: string;
  columns: Partial<Columns>;
}): string {
  const text = [
    source.input.trim(),
    source.patient.trim(),
    source.columns.diagnostico ?? "",
    source.columns.evolucion ?? "",
    source.columns.plan ?? "",
  ].join("\u001f");
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}-${text.length}`;
}

/* ============================================================
 * Exportación a Word (.docx): A4 horizontal, márgenes estrechos,
 * título 10 pt, cuerpo/encabezados 8 pt y laboratorio 7 pt.
 * ============================================================ */

const WORD_FONT_SIZE = 8;
const WORD_COL_PERCENTS = [6, 13, 15, 15, 31, 20];
const WORD_TITLE_HALF_POINTS = 20;
const WORD_SUBTITLE_HALF_POINTS = 18;
const WORD_BODY_HALF_POINTS = 16;
const WORD_LAB_HALF_POINTS = 14;

/** Fija el cuerpo de la entrega en 8 pt; la hoja crece en alto si hay más camas. */
export function handoffWordFontSize(_rows: HandoffRowText[]): number {
  return WORD_FONT_SIZE;
}

const DOCX_PAGE_WIDTH_TWIPS = 16838;
const DOCX_PAGE_HEIGHT_TWIPS = 11906;
const DOCX_MARGIN_TWIPS = 454;
const DOCX_TABLE_WIDTH_TWIPS = DOCX_PAGE_WIDTH_TWIPS - DOCX_MARGIN_TWIPS * 2;

function docxColumnWidths(): number[] {
  const widths: number[] = [];
  let used = 0;
  for (let index = 0; index < WORD_COL_PERCENTS.length; index++) {
    const pct = WORD_COL_PERCENTS[index];
    const width =
      index === WORD_COL_PERCENTS.length - 1
        ? DOCX_TABLE_WIDTH_TWIPS - used
        : Math.round((DOCX_TABLE_WIDTH_TWIPS * pct) / 100);
    used += width;
    widths.push(width);
  }
  return widths;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeXmlText(value: string): string {
  let out = "";
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (code === 9) out += "  ";
    else if (code < 32 && code !== 10 && code !== 13) continue;
    else out += ch;
  }
  return out;
}

function docxTextRunProps(halfPoints: number, bold = false, caps = false, color?: string): string {
  const parts = [
    '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>',
    bold ? "<w:b/>" : "",
    caps ? "<w:caps/>" : "",
    color ? `<w:color w:val="${color}"/>` : "",
    `<w:sz w:val="${halfPoints}"/><w:szCs w:val="${halfPoints}"/>`,
  ];
  return `<w:rPr>${parts.join("")}</w:rPr>`;
}

function docxCellParagraphs(text: string, halfPoints: number, bold = false, caps = false, color?: string): string {
  const raw = sanitizeXmlText(text.trim() || SIN_DATOS).replace(/\r\n?/g, "\n");
  const lines = raw.split("\n");
  const runProps = docxTextRunProps(halfPoints, bold, caps, color);
  return lines
    .map((line) => {
      const content = line.length ? escapeXml(line) : "";
      return `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r>${runProps}<w:t xml:space="preserve">${content}</w:t></w:r></w:p>`;
    })
    .join("");
}

function docxCell(
  width: number,
  text: string,
  halfPoints: number,
  opts: { header?: boolean; gridSpan?: number } = {},
): string {
  const span = opts.gridSpan && opts.gridSpan > 1 ? `<w:gridSpan w:val="${opts.gridSpan}"/>` : "";
  const shading = opts.header ? '<w:shd w:val="clear" w:color="auto" w:fill="E6E6E6"/>' : "";
  const vAlign = opts.header ? "bottom" : "top";
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${span}${shading}<w:vAlign w:val="${vAlign}"/></w:tcPr>${docxCellParagraphs(text, halfPoints, Boolean(opts.header), Boolean(opts.header))}</w:tc>`;
}

function docxLabCell(width: number, text: string, halfPoints = WORD_LAB_HALF_POINTS): string {
  const groups = splitLabGroups(text);
  const runProps = docxTextRunProps(halfPoints, false);
  const paragraphs = groups.length
    ? groups
        .map((group, index) => {
          const border =
            index < groups.length - 1
              ? '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="C8C8C8"/></w:pBdr>'
              : "";
          return `<w:p><w:pPr>${border}<w:spacing w:before="0" w:after="20" w:line="240" w:lineRule="auto"/></w:pPr><w:r>${runProps}<w:t xml:space="preserve">${escapeXml(group.join(" · "))}</w:t></w:r></w:p>`;
        })
        .join("")
    : docxCellParagraphs(SIN_DATOS, halfPoints);
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${paragraphs}</w:tc>`;
}

function buildDocumentXml(rows: HandoffRowText[], date: Date): string {
  const widths = docxColumnWidths();
  const headers = ["Cama", "Datos de afiliación", "Diagnósticos", "Tratamiento", "Laboratorio", "Planes"];
  const headerRow =
    "<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>" +
    headers
      .map((label, index) => docxCell(widths[index], label, WORD_BODY_HALF_POINTS, { header: true }))
      .join("") +
    "</w:tr>";
  const bodyRows = rows
    .map((row) => {
      const values = [
        row.bedName,
        row.data.afiliacion,
        row.data.diagnosticos,
        row.data.tratamiento,
      ];
      const left = values.map((text, index) => docxCell(widths[index], text, WORD_BODY_HALF_POINTS)).join("");
      const lab = docxLabCell(widths[4], row.data.laboratorio ?? "", WORD_LAB_HALF_POINTS);
      const planes = docxCell(widths[5], row.data.planes, WORD_BODY_HALF_POINTS);
      return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${left}${lab}${planes}</w:tr>`;
    })
    .join("");
  const emptyRow = rows.length
    ? ""
    : `<w:tr><w:trPr><w:cantSplit/></w:trPr>${docxCell(DOCX_TABLE_WIDTH_TWIPS, SIN_DATOS, WORD_BODY_HALF_POINTS, { gridSpan: 6 })}</w:tr>`;
  const subtitle = `${formatFullDate(date)} · ${rows.length} CAMA${rows.length === 1 ? "" : "S"}`;
  const border = (name: string): string =>
    `<w:${name} w:val="single" w:sz="4" w:space="0" w:color="555555"/>`;
  const grid = widths.map((width) => `<w:gridCol w:w="${width}"/>`).join("");
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
    "<w:body>",
    `<w:p><w:pPr><w:spacing w:before="0" w:after="20"/></w:pPr><w:r>${docxTextRunProps(WORD_TITLE_HALF_POINTS, true)}<w:t xml:space="preserve">${escapeXml(`ENTREGA DE GUARDIA — ${formatFullDate(date)}`)}</w:t></w:r></w:p>`,
    `<w:p><w:pPr><w:spacing w:before="0" w:after="40"/></w:pPr><w:r>${docxTextRunProps(WORD_SUBTITLE_HALF_POINTS, false, false, "444444")}<w:t xml:space="preserve">${escapeXml(subtitle)}</w:t></w:r></w:p>`,
    "<w:tbl>",
    `<w:tblPr><w:tblW w:w="${DOCX_TABLE_WIDTH_TWIPS}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${border("top")}${border("left")}${border("bottom")}${border("right")}${border("insideH")}${border("insideV")}</w:tblBorders><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="45" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="45" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>`,
    `<w:tblGrid>${grid}</w:tblGrid>`,
    headerRow,
    bodyRows || emptyRow,
    "</w:tbl>",
    `<w:sectPr><w:pgSz w:w="${DOCX_PAGE_WIDTH_TWIPS}" w:h="${DOCX_PAGE_HEIGHT_TWIPS}" w:orient="landscape"/><w:pgMar w:top="${DOCX_MARGIN_TWIPS}" w:right="${DOCX_MARGIN_TWIPS}" w:bottom="${DOCX_MARGIN_TWIPS}" w:left="${DOCX_MARGIN_TWIPS}" w:header="0" w:footer="0" w:gutter="0"/><w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>`,
    "</w:body>",
    "</w:document>",
  ].join("");
}

export function buildHandoffDocx(rows: HandoffRowText[], date: Date): Uint8Array {
  const encoder = new TextEncoder();
  const iso = date.toISOString();
  const entries = [
    {
      name: "[Content_Types].xml",
      data: encoder.encode(
        [
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
          '<Default Extension="xml" ContentType="application/xml"/>',
          '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>',
          '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>',
          '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
          '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>',
          "</Types>",
        ].join(""),
      ),
    },
    {
      name: "_rels/.rels",
      data: encoder.encode(
        [
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>',
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>',
          '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>',
          "</Relationships>",
        ].join(""),
      ),
    },
    {
      name: "word/document.xml",
      data: encoder.encode(buildDocumentXml(rows, date)),
    },
    {
      name: "word/styles.xml",
      data: encoder.encode(
        [
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
          '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">',
          '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="es-AR"/></w:rPr></w:rPrDefault>',
          '<w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>',
          '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>',
          "</w:styles>",
        ].join(""),
      ),
    },
    {
      name: "word/_rels/document.xml.rels",
      data: encoder.encode(
        [
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
          "</Relationships>",
        ].join(""),
      ),
    },
    {
      name: "docProps/core.xml",
      data: encoder.encode(
        [
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
          '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
          `<dc:title>Entrega de guardia — ${escapeXml(formatFullDate(date))}</dc:title>`,
          "<dc:creator>Evolución AI</dc:creator>",
          `<dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created>`,
          `<dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified>`,
          "</cp:coreProperties>",
        ].join(""),
      ),
    },
    {
      name: "docProps/app.xml",
      data: encoder.encode(
        [
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
          '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">',
          "<Application>Evolución AI</Application>",
          "<DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop>",
          "<LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged>",
          '<AppVersion>16.0000</AppVersion>',
          "</Properties>",
        ].join(""),
      ),
    },
  ];
  return createStoredZip(entries, date);
}

/** File-name friendly stamp for the Word export. */
export function handoffWordBaseName(date: Date): string {
  const y = String(date.getFullYear() % 100).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d} Entrega de guardia`;
}
