import { App, TFile, normalizePath } from "obsidian";
import type { ColumnSpec, Columns } from "./core";
import { shortPatientName } from "./core";
import { dataUrlExtension, dataUrlToArrayBuffer } from "./images";

export interface SaveImageInput {
  name: string;
  dataUrl: string;
  date: string;
}

export interface SaveNoteOptions {
  notesFolder: string;
  createdAt: Date;
  model: string;
  template?: string;
  columns: Columns;
  specs: ColumnSpec[];
  sourceText: string;
  images: SaveImageInput[];
  patientLabel?: string;
  bedName?: string;
}

export interface SaveNoteResult {
  file: TFile;
  attachments: TFile[];
}

export interface SaveExportOptions {
  notesFolder: string;
  createdAt: Date;
  text: string;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatStamp(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}-${pad(date.getMinutes())}`;
}

/** YY-MM-DD for note file names. */
export function formatShortDate(date: Date): string {
  return `${pad(date.getFullYear() % 100)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Note file name: "YY-MM-DD <cama o paciente>". Prefers the short patient name
 * ("PÉREZ, JUAN") and falls back to the bed/box name ("C1"), then "Evolución".
 */
export function buildNoteBaseName(
  date: Date,
  bedName?: string,
  patientLabel?: string,
): string {
  const patient = shortPatientName(patientLabel ?? "");
  const bed = (bedName ?? "").trim();
  const label = sanitizeFileName(patient || bed || "Evolución") || "Evolución";
  return `${formatShortDate(date)} ${label}`;
}

/** Friendly display title for a saved note: basename without folder, date prefix, legacy suffix or .md. */
export function noteDisplayTitle(path: string): string {
  const base = (path.split(/[\\/]/).pop() ?? path).replace(/\.md$/i, "").trim();
  const cleaned = base
    .replace(/^\d{2}-\d{2}-\d{2}\s+/, "")
    .replace(/\s+-\s+Evolución\s+\d{4}-\d{2}-\d{2}.*$/i, "")
    .trim();
  return cleaned || base;
}

export function sanitizeFileName(value: string): string {
  return value
    .replace(/[\\/:*?"<>|#[\]^]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function ensureFolder(app: App, folder: string): Promise<string> {
  const path = normalizePath(folder.trim() || "Evoluciones");
  if (path === "/" || path === ".") return "";
  let current = "";
  for (const segment of path.split("/")) {
    if (!segment) continue;
    current = current ? `${current}/${segment}` : segment;
    if (app.vault.getAbstractFileByPath(current)) continue;
    try {
      await app.vault.createFolder(current);
    } catch (error) {
      if (!app.vault.getAbstractFileByPath(current)) throw error;
    }
  }
  return path;
}

export function uniquePath(app: App, folder: string, base: string, ext: string): string {
  const prefix = folder ? `${folder}/` : "";
  let candidate = normalizePath(`${prefix}${base}.${ext}`);
  let counter = 2;
  while (app.vault.getAbstractFileByPath(candidate)) {
    candidate = normalizePath(`${prefix}${base} (${counter}).${ext}`);
    counter++;
  }
  return candidate;
}

export function buildNoteMarkdown(opts: {
  createdAt: Date;
  model: string;
  columns: Columns;
  specs: ColumnSpec[];
  sourceText: string;
  attachmentPaths: string[];
  patientLabel?: string;
  bedName?: string;
}): string {
  const patientLabel = opts.patientLabel?.trim() ?? "";
  const bedName = opts.bedName?.trim() ?? "";
  const lines: string[] = [];
  lines.push("---");
  lines.push(`created: ${JSON.stringify(opts.createdAt.toISOString())}`);
  lines.push(`modelo: ${JSON.stringify(opts.model)}`);
  if (bedName) lines.push(`cama: ${JSON.stringify(bedName)}`);
  if (patientLabel) lines.push(`paciente: ${JSON.stringify(patientLabel)}`);
  lines.push("---", "");
  lines.push(
    bedName
      ? `# ${bedName} — Evolución — ${formatStamp(opts.createdAt)}`
      : `# Evolución — ${formatStamp(opts.createdAt)}`,
    "",
  );
  if (patientLabel) lines.push(`**Paciente / cama / servicio:** ${patientLabel}`, "");

  for (const spec of opts.specs) {
    lines.push(`## ${spec.title}`, "");
    lines.push(opts.columns[spec.key]?.trim() || "(vacío)", "");
  }

  lines.push("---", "");
  lines.push("> [!quote]- Texto original pegado");
  const source = opts.sourceText.trim();
  if (source) {
    for (const line of source.split(/\r?\n/)) lines.push(`> ${line}`);
  } else {
    lines.push("> (sin texto pegado; solo imágenes)");
  }
  lines.push("");

  if (opts.attachmentPaths.length) {
    lines.push("## Adjuntos", "");
    for (const path of opts.attachmentPaths) lines.push(`![[${path}]]`, "");
  }

  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}

export async function saveEvolucionNote(app: App, opts: SaveNoteOptions): Promise<SaveNoteResult> {
  const folder = await ensureFolder(app, opts.notesFolder);
  const stamp = formatStamp(opts.createdAt);

  const attachments: TFile[] = [];
  if (opts.images.length) {
    const attachmentsFolder = await ensureFolder(app, folder ? `${folder}/adjuntos` : "adjuntos");
    for (let i = 0; i < opts.images.length; i++) {
      const image = opts.images[i];
      const ext = dataUrlExtension(image.dataUrl);
      const path = uniquePath(app, attachmentsFolder, `Estudio ${stamp} ${i + 1}`, ext);
      const file = await app.vault.createBinary(path, dataUrlToArrayBuffer(image.dataUrl));
      attachments.push(file);
    }
  }

  const markdown = buildNoteMarkdown({
    createdAt: opts.createdAt,
    model: opts.model,
    columns: opts.columns,
    specs: opts.specs,
    sourceText: opts.sourceText,
    attachmentPaths: attachments.map((file) => file.path),
    patientLabel: opts.patientLabel,
    bedName: opts.bedName,
  });

  const base = buildNoteBaseName(opts.createdAt, opts.bedName, opts.patientLabel);
  const notePath = uniquePath(app, folder, base, "md");
  const file = await app.vault.create(notePath, markdown);

  return { file, attachments };
}

export interface UpdateNoteOptions {
  path: string;
  createdAt: Date;
  model: string;
  template?: string;
  columns: Columns;
  specs: ColumnSpec[];
  sourceText: string;
  attachmentPaths: string[];
  patientLabel?: string;
  bedName?: string;
}

/** Rewrites an existing note with the edited/shortened columns. Returns false if the note is gone. */
export async function updateEvolucionNote(app: App, opts: UpdateNoteOptions): Promise<boolean> {
  const existing = app.vault.getAbstractFileByPath(normalizePath(opts.path));
  if (!existing || !(existing instanceof TFile)) return false;
  const markdown = buildNoteMarkdown({
    createdAt: opts.createdAt,
    model: opts.model,
    columns: opts.columns,
    specs: opts.specs,
    sourceText: opts.sourceText,
    attachmentPaths: opts.attachmentPaths,
    patientLabel: opts.patientLabel,
    bedName: opts.bedName,
  });
  await app.vault.modify(existing, markdown);
  return true;
}

export function buildExportMarkdown(createdAt: Date, text: string): string {
  return [
    "---",
    `created: ${JSON.stringify(createdAt.toISOString())}`,
    "tipo: exportacion",
    "---",
    "",
    `# Evolución — todas las camas — ${formatStamp(createdAt)}`,
    "",
    text.trim(),
    "",
  ].join("\n");
}

export async function saveExportNote(
  app: App,
  opts: SaveExportOptions,
): Promise<SaveNoteResult> {
  const baseFolder = await ensureFolder(app, opts.notesFolder);
  const folder = await ensureFolder(app, baseFolder ? `${baseFolder}/Exportadas` : "Exportadas");
  const stamp = formatStamp(opts.createdAt);
  const path = uniquePath(app, folder, `Evolución todas las camas ${stamp}`, "md");
  const file = await app.vault.create(path, buildExportMarkdown(opts.createdAt, opts.text));
  return { file, attachments: [] };
}

export async function saveBackupFile(
  app: App,
  opts: { notesFolder: string; createdAt: Date; json: string },
): Promise<TFile> {
  const baseFolder = await ensureFolder(app, opts.notesFolder);
  const folder = await ensureFolder(app, baseFolder ? `${baseFolder}/Exportadas` : "Exportadas");
  const stamp = formatStamp(opts.createdAt);
  const path = uniquePath(app, folder, `Backup camas ${stamp}`, "json");
  return app.vault.create(path, opts.json);
}

/** Saves (or updates today's) handoff note: "YY-MM-DD Entrega de guardia.md". */
export async function saveHandoffNote(
  app: App,
  opts: { notesFolder: string; createdAt: Date; markdown: string },
): Promise<TFile> {
  const folder = await ensureFolder(app, opts.notesFolder);
  const base = `${formatShortDate(opts.createdAt)} Entrega de guardia`;
  const prefix = folder ? `${folder}/` : "";
  const candidate = normalizePath(`${prefix}${base}.md`);
  const existing = app.vault.getAbstractFileByPath(candidate);
  if (existing instanceof TFile) {
    await app.vault.modify(existing, opts.markdown);
    return existing;
  }
  const path = uniquePath(app, folder, base, "md");
  return app.vault.create(path, opts.markdown);
}

/** Saves/updates the handoff Word document: "YY-MM-DD Entrega de guardia.docx" (standard OOXML). */
export async function saveHandoffWord(
  app: App,
  opts: { notesFolder: string; createdAt: Date; bytes: Uint8Array },
): Promise<TFile> {
  const folder = await ensureFolder(app, opts.notesFolder);
  const base = opts.bytes && opts.createdAt ? `${formatShortDate(opts.createdAt)} Entrega de guardia` : "Entrega de guardia";
  const prefix = folder ? `${folder}/` : "";
  const candidate = normalizePath(`${prefix}${base}.docx`);
  const buffer = opts.bytes.buffer.slice(
    opts.bytes.byteOffset,
    opts.bytes.byteOffset + opts.bytes.byteLength,
  ) as ArrayBuffer;
  const existing = app.vault.getAbstractFileByPath(candidate);
  if (existing instanceof TFile) {
    await app.vault.modifyBinary(existing, buffer);
    return existing;
  }
  const path = uniquePath(app, folder, base, "docx");
  return app.vault.createBinary(path, buffer);
}
