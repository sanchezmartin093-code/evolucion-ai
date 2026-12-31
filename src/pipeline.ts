import type { ChatMessage, ColumnKey, ColumnSpec, Columns, ContentPart } from "./core";
import {
  COLUMN_KEYS,
  DEFAULT_COLUMNS,
  OutputError,
  effectiveLimit,
  limitStatus,
  normalizeColumn,
  parseColumnResponse,
  parseColumns,
} from "./core";
import type { PromptOptions } from "./prompt";
import type { ClinicalTemplate } from "./templates";
import {
  buildShortenSystemPrompt,
  buildShortenUserPrompt,
  buildSystemPrompt,
  buildUserContent,
  buildUserText,
} from "./prompt";
import {
  sanitizeColumns,
  type GuardianReport,
  type GuardianViolation,
  type SanitizeContext,
} from "./guardians";

export interface PipelineConfig {
  columns: ColumnSpec[];
  extraInstructions: string;
  promptOptions: PromptOptions;
  autoShorten: boolean;
  template?: ClinicalTemplate | null;
}

export interface PipelineImage {
  name: string;
  dataUrl: string;
  date: string;
}

export type ChatFn = (
  messages: ChatMessage[],
  opts?: { json?: boolean },
) => Promise<string>;

export interface PipelineOutput {
  columns: Columns;
  shortened: ColumnKey[];
  remainingOver: ColumnKey[];
  /** Result of the deterministic guardians (days, routing, grounding). */
  guardians: GuardianReport;
}

export function specFor(columns: ColumnSpec[], key: ColumnKey): ColumnSpec {
  return (
    columns.find((column) => column.key === key) ??
    DEFAULT_COLUMNS[COLUMN_KEYS.indexOf(key)]
  );
}

export function overLimitColumns(columns: Columns, specs: ColumnSpec[]): ColumnKey[] {
  return COLUMN_KEYS.filter((key) => {
    const spec = specFor(specs, key);
    const limit = effectiveLimit(spec);
    if (limit <= 0) return false;
    return limitStatus(columns[key], limit, spec.unit).over > 0;
  });
}

export async function shortenColumnStep(
  chat: ChatFn,
  config: PipelineConfig,
  key: ColumnKey,
  current: string,
): Promise<string> {
  const spec = specFor(config.columns, key);
  const raw = await chat(
    [
      { role: "system", content: buildShortenSystemPrompt() },
      { role: "user", content: buildShortenUserPrompt(spec, current) },
    ],
    { json: true },
  );
  return normalizeColumn(parseColumnResponse(raw, key));
}

const REPAIR_PROMPT =
  'Tu respuesta anterior no sirvió: devolvé ÚNICAMENTE el objeto JSON válido, sin bloques de código ni texto extra, con las claves "diagnostico", "evolucion" y "plan" y el mismo contenido clínico.';

const COLUMN_LABELS: Record<ColumnKey, string> = {
  diagnostico: "DIAGNÓSTICO",
  evolucion: "EVOLUCIÓN",
  plan: "PLAN",
};

function guardianFeedback(violations: GuardianViolation[]): string {
  const list = violations
    .slice(0, 30)
    .map(
      (violation) =>
        `- [${violation.kind}] ${COLUMN_LABELS[violation.column]}: "${violation.token}" — línea: "${violation.context}"`,
    )
    .join("\n");
  return [
    "GUARDIÁN DE VERACIDAD: tu respuesta anterior contiene datos que NO figuran en el texto de entrada:",
    list,
    "",
    "Corregí el JSON: eliminá esos datos o reemplazalos por los que sí figuran en el texto. No agregues información nueva.",
    "Usá solo datos presentes literalmente en el texto (mismos números, fechas, fármacos y diagnósticos).",
    'Respondé ÚNICAMENTE con el JSON válido {"diagnostico": "...", "evolucion": "...", "plan": "..."} en MAYÚSCULAS.',
  ].join("\n");
}

async function requestColumns(
  chat: ChatFn,
  system: string,
  content: string | ContentPart[],
): Promise<Columns> {
  const messages: ChatMessage[] = [
    { role: "system", content: system },
    { role: "user", content },
  ];
  const raw = await chat(messages, { json: true });
  try {
    return parseColumns(raw);
  } catch (error) {
    if (!(error instanceof OutputError)) throw error;
    const repaired = await chat(
      [...messages, { role: "assistant", content: raw }, { role: "user", content: REPAIR_PROMPT }],
      { json: true },
    );
    return parseColumns(repaired);
  }
}

function normalizeColumns(parsed: Columns): Columns {
  return {
    diagnostico: normalizeColumn(parsed.diagnostico),
    evolucion: normalizeColumn(parsed.evolucion),
    plan: normalizeColumn(parsed.plan),
  };
}

function unique(items: string[]): string[] {
  return Array.from(new Set(items));
}

export async function runPipelineSteps(args: {
  input: string;
  images: PipelineImage[];
  config: PipelineConfig;
  chat: ChatFn;
  now?: Date;
  /** Bloque de recorrida y pendientes hechos (si están incluidos) para actualizar las tres columnas. */
  extras?: string;
}): Promise<PipelineOutput> {
  const { input, images, config, chat, extras = "" } = args;
  const today = args.now ?? new Date();
  const hasImages = images.length > 0;
  const system = buildSystemPrompt(
    config.columns,
    config.extraInstructions,
    config.promptOptions,
    config.template ?? null,
  );
  const metas = images.map((image, index) => ({
    index: index + 1,
    name: image.name,
    date: image.date,
  }));
  const userText = buildUserText(input, metas, today, extras);
  const content = buildUserContent(
    userText,
    images.map((image) => image.dataUrl),
  );
  const sanitizeOpts: SanitizeContext = {
    source: extras.trim() ? `${input}\n${extras.trim()}` : input,
    today,
    showClinicalDays:
      config.template?.showClinicalDays ?? config.promptOptions.showClinicalDays !== false,
    hasImages,
    template: config.template ?? null,
  };

  const parsed = await requestColumns(chat, system, content);
  const initialSan = sanitizeColumns({ columns: normalizeColumns(parsed), ...sanitizeOpts });
  let columns = initialSan.columns;
  let guardian: GuardianReport = initialSan;

  // One corrective retry when the text-only output still has ungrounded data.
  if (!hasImages && guardian.violations.length) {
    const retryMessages: ChatMessage[] = [
      { role: "system", content: system },
      { role: "user", content },
      { role: "assistant", content: JSON.stringify(columns) },
      { role: "user", content: guardianFeedback(guardian.violations) },
    ];
    try {
      const retryRaw = await chat(retryMessages, { json: true });
      const retrySanitized = sanitizeColumns({
        columns: normalizeColumns(parseColumns(retryRaw)),
        ...sanitizeOpts,
      });
      if (retrySanitized.violations.length <= guardian.violations.length) {
        columns = retrySanitized.columns;
        guardian = {
          violations: retrySanitized.violations,
          removed: unique([...guardian.removed, ...retrySanitized.removed]),
          corrected: unique([...guardian.corrected, ...retrySanitized.corrected]),
        };
      }
    } catch {
      // The retry is best-effort: keep the sanitized first answer.
    }
  }

  const shortened: ColumnKey[] = [];
  let over = overLimitColumns(columns, config.columns);
  if (config.autoShorten && over.length) {
    for (const key of over) {
      try {
        const next = await shortenColumnStep(chat, config, key, columns[key]);
        const spec = specFor(config.columns, key);
        const limit = effectiveLimit(spec);
        if (
          next &&
          limitStatus(next, limit, spec.unit).over <
            limitStatus(columns[key], limit, spec.unit).over
        ) {
          columns[key] = next;
          shortened.push(key);
        }
      } catch {
        // Keep the original column if shortening fails.
      }
    }
    over = overLimitColumns(columns, config.columns);
  }

  // Final deterministic pass (shortening may have dropped the day header or
  // introduced ungrounded values).
  const finalGuard = sanitizeColumns({ columns, ...sanitizeOpts });
  columns = finalGuard.columns;
  guardian = {
    violations: finalGuard.violations,
    removed: unique([...guardian.removed, ...finalGuard.removed]),
    corrected: unique([...guardian.corrected, ...finalGuard.corrected]),
  };

  return { columns, shortened, remainingOver: over, guardians: guardian };
}
