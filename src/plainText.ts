import { Notice } from "obsidian";
import {
  COLUMN_KEYS,
  parsePlainText,
  shortPatientName,
  whatsAppDashes,
  type ColumnKey,
  type ColumnSpec,
} from "./core";
import type { BedRecord } from "./draft";
import { tr } from "./i18n";
import { WHATSAPP_TEXT_LIMIT, copyText, longTextNotice } from "./uiUtils";

export interface PlainTextHost {
  columns(): ColumnSpec[];
  columnText(key: ColumnKey): string;
  setColumnText(key: ColumnKey, value: string): void;
  patient(): string;
  setPatient(value: string): void;
  activeBed(): BedRecord | undefined;
  plainTextEl(): HTMLTextAreaElement | null;
  plainCopyBtn(): HTMLButtonElement | null;
  plainShareBtn(): HTMLButtonElement | null;
  barCopyBtn(): HTMLButtonElement | null;
  confirmIfUngrounded(action: string): Promise<boolean>;
  updateChecklist(): void;
  updateActiveChipLabel(): void;
  scheduleDraftSave(): void;
  scheduleNoteSync(bed: BedRecord): void;
  flashCopied(button: HTMLButtonElement, original: string): void;
}

/**
 * Plain-text composition (DX/EVO/PLAN + patient), two-way sync back to the columns,
 * copy/share/WhatsApp/mail actions and share-button visibility. Extracted from EvolucionView.
 */
export class PlainTextController {
  private editTimer: ReturnType<typeof setTimeout> | null = null;
  private skipSync = false;

  constructor(private readonly host: PlainTextHost) {}

  buildPlainText(): string {
    const parts: string[] = [];
    for (const spec of this.host.columns()) {
      const text = this.host.columnText(spec.key).trim().toUpperCase();
      if (!text) continue;
      parts.push(`${spec.title.toUpperCase()}\n${text}`);
    }
    if (!parts.length) return "";
    const patient = this.host.patient().trim().toUpperCase();
    const body = parts.join("\n\n");
    return patient ? `PACIENTE: ${patient}\n\n${body}` : body;
  }

  updatePlainText(): void {
    const el = this.host.plainTextEl();
    if (!el || this.skipSync) return;
    const text = this.buildPlainText();
    if (el.value !== text) el.value = text;
  }

  scheduleSync(): void {
    if (this.editTimer !== null) clearTimeout(this.editTimer);
    this.editTimer = setTimeout(() => {
      this.editTimer = null;
      this.syncToColumns();
    }, 200);
  }

  cancelScheduledSync(): void {
    if (this.editTimer !== null) {
      clearTimeout(this.editTimer);
      this.editTimer = null;
    }
  }

  /** Applies edits made in the plain text back to the patient and the three columns. */
  syncToColumns(): void {
    const el = this.host.plainTextEl();
    if (!el) return;
    const parsed = parsePlainText(el.value, this.host.columns());
    const keys = COLUMN_KEYS.filter((key) => parsed.columns[key] !== undefined);
    if (!keys.length && parsed.patient === undefined) return;
    if (parsed.patient !== undefined && this.host.patient() !== parsed.patient) {
      this.host.setPatient(parsed.patient);
    }
    if (!keys.length) {
      this.host.updateActiveChipLabel();
      this.host.scheduleDraftSave();
      return;
    }
    this.skipSync = true;
    try {
      for (const key of keys) {
        this.host.setColumnText(key, parsed.columns[key] ?? "");
      }
      this.host.updateChecklist();
      this.host.updateActiveChipLabel();
    } finally {
      this.skipSync = false;
    }
    this.host.scheduleDraftSave();
    const bed = this.host.activeBed();
    if (bed) this.host.scheduleNoteSync(bed);
  }

  applyShareVisibility(): void {
    const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
    this.host.plainShareBtn()?.classList.toggle("evolucion-hidden", !canShare);
  }

  async copyPlain(): Promise<void> {
    const text = this.buildPlainText();
    if (!text.trim()) {
      new Notice(tr("No hay texto para copiar todavía."));
      return;
    }
    if (!(await this.host.confirmIfUngrounded("copiar el texto plano"))) return;
    const ok = await copyText(text);
    if (!ok) {
      new Notice(
        tr("No se pudo copiar automáticamente. Selecciona el texto y copialo a mano."),
        5000,
      );
      return;
    }
    const copyBtn = this.host.plainCopyBtn();
    if (copyBtn) this.host.flashCopied(copyBtn, tr("Copiar todo"));
    const barCopy = this.host.barCopyBtn();
    if (barCopy) this.host.flashCopied(barCopy, tr("Copiar"));
    new Notice(tr("Texto plano copiado."));
  }

  async sharePlain(): Promise<void> {
    const text = this.buildPlainText();
    if (!text.trim()) {
      new Notice(tr("No hay texto para compartir todavía."));
      return;
    }
    if (!(await this.host.confirmIfUngrounded("compartir"))) return;
    if (await this.tryShare(text, this.shareTitle())) return;
    const ok = await copyText(text);
    new Notice(
      ok
        ? tr("No se pudo abrir el menú de compartir; el texto quedó copiado.")
        : tr("No se pudo abrir el menú de compartir."),
      5000,
    );
  }

  openWhatsApp(): void {
    void (async () => {
      const raw = this.buildPlainText().trim();
      if (!raw) {
        new Notice(tr("No hay texto para enviar todavía."));
        return;
      }
      if (!(await this.host.confirmIfUngrounded("enviar"))) return;
      const text = whatsAppDashes(raw);
      if (text.length > WHATSAPP_TEXT_LIMIT) {
        if (await this.tryShare(text, this.shareTitle())) return;
        const copied = await copyText(text);
        new Notice(longTextNotice(copied), 7000);
        return;
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    })();
  }

  openMail(): void {
    void (async () => {
      const text = this.buildPlainText().trim();
      if (!text) {
        new Notice(tr("No hay texto para enviar todavía."));
        return;
      }
      if (!(await this.host.confirmIfUngrounded("enviar"))) return;
      const url = `mailto:?subject=${encodeURIComponent(this.shareTitle())}&body=${encodeURIComponent(text)}`;
      window.open(url, "_blank");
    })();
  }

  private shareTitle(): string {
    const bed = this.host.activeBed();
    const short = shortPatientName(this.host.patient()).toUpperCase();
    return [bed?.name, short].filter(Boolean).join(" — ") || tr("Evolución");
  }

  private async tryShare(text: string, title: string): Promise<boolean> {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
    try {
      await navigator.share({ title, text });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return true;
      return false;
    }
  }
}
