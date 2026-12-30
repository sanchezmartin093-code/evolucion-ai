import type { Columns } from "./core";
import { extractJsonValue, normalizeColumn, shortPatientName, stripAccents } from "./core";

export const SIN_DATOS = "SIN DATOS";

export interface HandoffData {
  afiliacion: string;
  diagnosticos: string;
  tratamiento: string;
  planes: string;
  updatedAt: number;
  sourceSig?: string;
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
  return {
    afiliacion,
    diagnosticos: ensureDashLines(fields.diagnosticos, ctx.columns?.diagnostico ?? ""),
    tratamiento: ensureDashLines(fields.tratamiento, ""),
    planes: ensureDashLines(fields.planes, ctx.columns?.plan ?? ""),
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
    throw new Error("La respuesta de la IA para la entrega no es un JSON válido.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("La respuesta de la IA para la entrega no tiene el formato esperado.");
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
    '{"nombre":"", "edad":"", "ci":"", "fi":"", "vvp":"", "vvc":"", "svd":"", "sng":"", "diagnosticos":"", "tratamiento":"", "planes":""}',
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
    '- planes: pendientes y conducta de la columna PLAN (estudios pendientes, interconsultas, disposición), uno por línea con "- ". Si no hay, SIN DATOS.',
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
  data: Pick<HandoffData, "afiliacion" | "diagnosticos" | "tratamiento" | "planes">;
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
    "| Cama | Datos de afiliación | Diagnósticos | Tratamiento | Planes |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const row of rows) {
    lines.push(
      `| ${mdCell(row.bedName)} | ${mdCell(row.data.afiliacion)} | ${mdCell(row.data.diagnosticos)} | ${mdCell(row.data.tratamiento)} | ${mdCell(row.data.planes)} |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

/** Fingerprint of the data used to build a handoff row; changes when the bed changes. */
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
 * Exportación a Word (.doc): A4 horizontal, márgenes estrechos,
 * tamaño de letra autoajustado para que entre en una sola hoja.
 * ============================================================ */

const WORD_FONT_SIZES = [8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5];
const WORD_COL_PERCENTS = [8, 22, 22, 22, 26];
// A4 horizontal (297 x 210 mm) con márgenes de 8 mm.
const WORD_USABLE_WIDTH_MM = 297 - 16;
const WORD_USABLE_HEIGHT_MM = 210 - 16;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function htmlMultiline(value: string): string {
  const text = value.trim() || SIN_DATOS;
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => escapeHtml(line))
    .join("<br>");
}

function estimateWordHeightMm(rows: HandoffRowText[], fontSize: number): number {
  const lineHeightMm = fontSize * 1.2 * 0.3528;
  const rowPadMm = 1.8;
  let total = 7 + 5.5; // título + fila de encabezados
  for (const row of rows) {
    const texts = [
      row.bedName,
      row.data.afiliacion,
      row.data.diagnosticos,
      row.data.tratamiento,
      row.data.planes,
    ];
    let maxLines = 1;
    texts.forEach((text, index) => {
      const colWidthMm = (WORD_USABLE_WIDTH_MM * WORD_COL_PERCENTS[index]) / 100 - 2.4;
      const charsPerLine = Math.max(4, Math.floor(colWidthMm / (fontSize * 0.52 * 0.3528)));
      const lines = (text.trim() || SIN_DATOS)
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
      maxLines = Math.max(maxLines, lines);
    });
    total += maxLines * lineHeightMm + rowPadMm;
  }
  return total;
}

/**
 * Word HTML (.doc) ready to open in Word/Google Docs: one A4 landscape sheet,
 * 8 mm margins, and the largest font size that keeps the whole handoff on one page.
 */
export function buildHandoffWordHtml(rows: HandoffRowText[], date: Date): string {
  let fontSize = WORD_FONT_SIZES[WORD_FONT_SIZES.length - 1];
  for (const candidate of WORD_FONT_SIZES) {
    fontSize = candidate;
    if (estimateWordHeightMm(rows, candidate) <= WORD_USABLE_HEIGHT_MM) break;
  }
  const titleSize = fontSize + 2.5;
  const cols = WORD_COL_PERCENTS.map((pct) => `<col style="width:${pct}%">`).join("");
  const headers = ["Cama", "Datos de afiliación", "Diagnósticos", "Tratamiento", "Planes"]
    .map((label) => `<th>${escapeHtml(label)}</th>`)
    .join("");
  const bodyRows = rows
    .map((row) => {
      const cells = [
        row.bedName,
        row.data.afiliacion,
        row.data.diagnosticos,
        row.data.tratamiento,
        row.data.planes,
      ]
        .map((text) => `<td>${htmlMultiline(text)}</td>`)
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("\n");
  const subtitle = `${formatFullDate(date)} · ${rows.length} CAMA${rows.length === 1 ? "" : "S"}`;
  return [
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">',
    "<head>",
    '<meta http-equiv="Content-Type" content="text/html; charset=utf-8">',
    `<title>Entrega de guardia — ${formatFullDate(date)}</title>`,
    "<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->",
    "<style>",
    "@page WordSection1 { size: 841.9pt 595.3pt; mso-page-orientation: landscape; margin: 22.68pt 22.68pt 22.68pt 22.68pt; }",
    "div.WordSection1 { page: WordSection1; }",
    "@page { size: A4 landscape; margin: 8mm; }",
    "body { font-family: Arial, Helvetica, sans-serif; color: #111111; margin: 0; }",
    `h1 { font-size: ${titleSize}pt; margin: 0 0 1pt 0; letter-spacing: 0.2pt; }`,
    `.sub { font-size: ${Math.max(6, fontSize - 1)}pt; color: #444444; margin: 0 0 3pt 0; }`,
    `table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: ${fontSize}pt; line-height: 1.2; }`,
    "th { background: #e6e6e6; border: 0.5pt solid #555555; text-align: left; text-transform: uppercase; letter-spacing: 0.2pt; padding: 2pt 3pt; vertical-align: bottom; }",
    "td { border: 0.5pt solid #555555; vertical-align: top; padding: 2pt 3pt; white-space: pre-wrap; word-wrap: break-word; }",
    "tr { page-break-inside: avoid; }",
    "</style>",
    "</head>",
    "<body>",
    '<div class="WordSection1">',
    `<h1>ENTREGA DE GUARDIA — ${formatFullDate(date)}</h1>`,
    `<div class="sub">${escapeHtml(subtitle)}</div>`,
    "<table>",
    `<colgroup>${cols}</colgroup>`,
    `<thead><tr>${headers}</tr></thead>`,
    `<tbody>${bodyRows || '<tr><td colspan="5">SIN DATOS</td></tr>'}</tbody>`,
    "</table>",
    "</div>",
    "</body>",
    "</html>",
  ].join("\n");
}

/** File-name friendly stamp for the Word export. */
export function handoffWordBaseName(date: Date): string {
  const y = String(date.getFullYear() % 100).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d} Entrega de guardia`;
}
