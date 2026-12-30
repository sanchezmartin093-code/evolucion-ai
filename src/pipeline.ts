import type { ChatMessage, ColumnKey, ColumnSpec, Columns, ContentPart } from "./core";
import {
  COLUMN_KEYS,
  DEFAULT_COLUMNS,
  OutputError,
  limitStatus,
  normalizeColumn,
  parseColumnResponse,
  parseColumns,
} from "./core";
import type { PromptOptions } from "./prompt";
import {
  buildShortenSystemPrompt,
  buildShortenUserPrompt,
  buildSystemPrompt,
  buildUserContent,
  buildUserText,
} from "./prompt";

export interface PipelineConfig {
  columns: ColumnSpec[];
  extraInstructions: string;
  promptOptions: PromptOptions;
  autoShorten: boolean;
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
    if (!spec.limit || spec.limit <= 0) return false;
    return limitStatus(columns[key], spec.limit, spec.unit).over > 0;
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

export async function runPipelineSteps(args: {
  input: string;
  images: PipelineImage[];
  config: PipelineConfig;
  chat: ChatFn;
  now?: Date;
}): Promise<PipelineOutput> {
  const { input, images, config, chat } = args;
  const system = buildSystemPrompt(
    config.columns,
    config.extraInstructions,
    config.promptOptions,
  );
  const metas = images.map((image, index) => ({
    index: index + 1,
    name: image.name,
    date: image.date,
  }));
  const userText = buildUserText(input, metas, args.now ?? new Date());
  const content = buildUserContent(
    userText,
    images.map((image) => image.dataUrl),
  );

  const parsed = await requestColumns(chat, system, content);
  const columns: Columns = {
    diagnostico: normalizeColumn(parsed.diagnostico),
    evolucion: normalizeColumn(parsed.evolucion),
    plan: normalizeColumn(parsed.plan),
  };

  const shortened: ColumnKey[] = [];
  let over = overLimitColumns(columns, config.columns);
  if (config.autoShorten && over.length) {
    for (const key of over) {
      try {
        const next = await shortenColumnStep(chat, config, key, columns[key]);
        const spec = specFor(config.columns, key);
        if (
          next &&
          limitStatus(next, spec.limit, spec.unit).over <
            limitStatus(columns[key], spec.limit, spec.unit).over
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

  return { columns, shortened, remainingOver: over };
}
