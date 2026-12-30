import { App, TFile, normalizePath } from "obsidian";
import {
  builtinTemplates,
  findTemplate,
  parseTemplateMarkdown,
  serializeTemplate,
  type ClinicalTemplate,
} from "./templates";
import { ensureFolder, sanitizeFileName, uniquePath } from "./notes";

export const DEFAULT_TEMPLATES_FOLDER = "Evoluciones/Plantillas";

function normalizeFolder(folder: string): string {
  return normalizePath(folder.trim() || DEFAULT_TEMPLATES_FOLDER);
}

export async function loadVaultTemplates(
  app: App,
  folder: string,
): Promise<ClinicalTemplate[]> {
  const root = normalizeFolder(folder);
  const prefix = `${root}/`;
  const files = app.vault
    .getMarkdownFiles()
    .filter((file) => file.path === root || file.path.startsWith(prefix));
  const templates: ClinicalTemplate[] = [];
  for (const file of files) {
    try {
      const markdown = await app.vault.cachedRead(file);
      const parsed = parseTemplateMarkdown(
        markdown,
        file.path,
        file.basename,
      );
      if (parsed) templates.push(parsed);
    } catch {
      // Una nota rota no debe romper la lista de plantillas.
    }
  }
  return templates.sort((a, b) => a.name.localeCompare(b.name));
}

export async function listAllTemplates(
  app: App,
  folder: string,
): Promise<ClinicalTemplate[]> {
  const builtins = builtinTemplates();
  let vault: ClinicalTemplate[] = [];
  try {
    vault = await loadVaultTemplates(app, folder);
  } catch {
    vault = [];
  }
  return [...builtins, ...vault];
}

export async function resolveTemplate(
  app: App,
  folder: string,
  id: string | undefined | null,
): Promise<ClinicalTemplate> {
  const all = await listAllTemplates(app, folder);
  return findTemplate(all, id);
}

export async function saveTemplateToVault(
  app: App,
  folder: string,
  template: ClinicalTemplate,
  existingPath?: string,
): Promise<TFile> {
  const root = await ensureFolder(app, normalizeFolder(folder));
  const markdown = serializeTemplate(template);
  if (existingPath) {
    const existing = app.vault.getAbstractFileByPath(normalizePath(existingPath));
    if (existing instanceof TFile) {
      await app.vault.modify(existing, markdown);
      return existing;
    }
  }
  const base = sanitizeFileName(template.name) || "Plantilla";
  const path = uniquePath(app, root, base, "md");
  return app.vault.create(path, markdown);
}

export async function deleteVaultTemplate(app: App, path: string): Promise<void> {
  const file = app.vault.getAbstractFileByPath(normalizePath(path));
  if (!(file instanceof TFile)) return;
  const manager = app.fileManager as unknown as {
    trashFile?: (target: TFile) => Promise<void>;
  };
  if (manager?.trashFile) await manager.trashFile(file);
  else await app.vault.delete(file);
}
