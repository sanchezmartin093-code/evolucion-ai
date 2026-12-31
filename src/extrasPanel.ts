import { Notice } from "obsidian";
import { buildEvoExtrasBlock } from "./core";
import type { BedRecord, PendingItem } from "./draft";
import { tr, tf } from "./i18n";

export interface ExtrasPanelHost {
  activeBed(): BedRecord | undefined;
  /** Called after any local edit/toggle: updates the bed chip, stale notice and draft save. */
  extrasChanged(): void;
}

/** True when processed columns exist but the last run used different included extras. */
export function isExtrasStale(bed: BedRecord | undefined, hasColumns: boolean): boolean {
  return Boolean(bed) && hasColumns && (bed?.processedExtras ?? "") !== buildEvoExtrasBlock(bed ?? undefined);
}

export function addPendingToBed(bed: BedRecord, text: string, id: string): PendingItem | null {
  const clean = text.trim();
  if (!clean) return null;
  if (!Array.isArray(bed.pendientes)) bed.pendientes = [];
  const item: PendingItem = { id, text: clean, done: false };
  bed.pendientes.push(item);
  return item;
}

export function togglePendingInBed(bed: BedRecord, id: string): boolean {
  const item = bed.pendientes?.find((entry) => entry.id === id);
  if (!item) return false;
  item.done = !item.done;
  return true;
}

export function removePendingFromBed(bed: BedRecord, id: string): boolean {
  if (!Array.isArray(bed.pendientes)) return false;
  const before = bed.pendientes.length;
  bed.pendientes = bed.pendientes.filter((entry) => entry.id !== id);
  return bed.pendientes.length !== before;
}

/**
 * Recorrida + Pendientes panes (per bed). All edits are local: they only mark the bed
 * stale and never call the AI. Extracted from EvolucionView to keep the view smaller.
 */
export class ExtrasPanel {
  readonly recorridaEl: HTMLTextAreaElement;
  private readonly pendingInputEl: HTMLInputElement;
  private readonly pendingListEl: HTMLElement;
  private readonly pendingEmptyEl: HTMLElement;
  private readonly pendingCountEl: HTMLElement;
  private readonly recorridaToggleBtn: HTMLButtonElement;
  private readonly pendientesToggleBtn: HTMLButtonElement;

  constructor(
    private readonly host: ExtrasPanelHost,
    parent: HTMLElement,
  ) {
    const wrap = parent.createDiv({ cls: "evolucion-extra" });

    const rec = wrap.createEl("section", {
      cls: "evolucion-pane evolucion-recorrida-pane",
      attr: { "aria-label": tr("Recorrida") },
    });
    const recHead = rec.createDiv({ cls: "evolucion-pane-head" });
    const recTop = recHead.createDiv({ cls: "evolucion-pane-top" });
    recTop.createDiv({ cls: "evolucion-pane-title", text: tr("RECORRIDA") });
    this.recorridaToggleBtn = recTop.createEl("button", {
      cls: "evolucion-pane-toggle",
      attr: { type: "button" },
    });
    recHead.createDiv({
      cls: "evolucion-pane-hint",
      text: tr("Decisiones de la recorrida médica para esta cama."),
    });
    this.recorridaEl = rec.createEl("textarea", {
      cls: "evolucion-recorrida",
      attr: {
        placeholder: tr("Anotá lo que se decide en la recorrida: nuevos medicamentos, interconsultas, estudios solicitados…"),
        "aria-label": tr("Recorrida médica"),
        spellcheck: "false",
      },
    });

    const pend = wrap.createEl("section", {
      cls: "evolucion-pane evolucion-pendientes-pane",
      attr: { "aria-label": tr("Pendientes") },
    });
    const pendHead = pend.createDiv({ cls: "evolucion-pane-head" });
    const pendTop = pendHead.createDiv({ cls: "evolucion-pane-top" });
    pendTop.createDiv({ cls: "evolucion-pane-title", text: tr("Pendientes") });
    this.pendientesToggleBtn = pendTop.createEl("button", {
      cls: "evolucion-pane-toggle",
      attr: { type: "button" },
    });
    pendHead.createDiv({
      cls: "evolucion-pane-hint",
      text: tr("Agregá pendientes y marcá cada uno cuando esté hecho."),
    });
    const form = pend.createEl("form", { cls: "evolucion-pending-form" });
    this.pendingInputEl = form.createEl("input", {
      cls: "evolucion-pending-input",
      attr: {
        type: "text",
        placeholder: tr("Nuevo pendiente: ej. solicitar ecografía…"),
        "aria-label": tr("Nuevo pendiente"),
        spellcheck: "false",
      },
    });
    form.createEl("button", {
      cls: "evolucion-pending-add",
      text: tr("Agregar"),
      attr: { type: "submit" },
    });
    this.pendingListEl = pend.createEl("ul", {
      cls: "evolucion-pending-list",
      attr: { "aria-live": "polite" },
    });
    this.pendingEmptyEl = pend.createDiv({ cls: "evolucion-pending-empty", text: tr("Sin pendientes.") });
    this.pendingCountEl = pend.createDiv({ cls: "evolucion-pending-count" });

    this.recorridaEl.addEventListener("input", () => {
      const bed = this.host.activeBed();
      if (bed) bed.recorrida = this.recorridaEl.value;
      this.host.extrasChanged();
    });
    this.recorridaToggleBtn.addEventListener("click", () => {
      const bed = this.host.activeBed();
      if (!bed) return;
      bed.includeRecorrida = bed.includeRecorrida === false;
      this.updateToggles();
      this.host.extrasChanged();
    });
    this.pendientesToggleBtn.addEventListener("click", () => {
      const bed = this.host.activeBed();
      if (!bed) return;
      bed.includePendientes = bed.includePendientes === false;
      this.updateToggles();
      this.host.extrasChanged();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.addPending();
    });
    this.pendingListEl.addEventListener("click", (event) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.closest<HTMLElement>(".evolucion-pending-tag");
      const id = tag?.dataset.pendingId;
      if (!id) return;
      const bed = this.host.activeBed();
      if (!bed) return;
      if (target?.closest(".evolucion-pending-check")) {
        if (togglePendingInBed(bed, id)) {
          this.renderPending();
          this.host.extrasChanged();
        }
      } else if (target?.closest(".evolucion-pending-remove")) {
        if (removePendingFromBed(bed, id)) {
          this.renderPending();
          this.host.extrasChanged();
        }
      }
    });
    this.updateToggles();
  }

  /** Loads the active bed into the panes (normalizing old records). */
  loadBed(bed: BedRecord): void {
    if (typeof bed.recorrida !== "string") bed.recorrida = "";
    if (!Array.isArray(bed.pendientes)) bed.pendientes = [];
    this.recorridaEl.value = bed.recorrida;
    this.pendingInputEl.value = "";
    this.renderPending();
    this.updateToggles();
  }

  updateToggles(): void {
    const bed = this.host.activeBed();
    if (!bed) return;
    const recOn = bed.includeRecorrida !== false;
    const pendOn = bed.includePendientes !== false;
    this.recorridaToggleBtn.setText(recOn ? tr("Incluir en EVO ✓") : tr("Oculto en EVO"));
    this.recorridaToggleBtn.setAttribute("aria-pressed", recOn ? "true" : "false");
    this.recorridaToggleBtn.setAttribute("title", tr("Incluir u ocultar la recorrida en la evolución"));
    this.pendientesToggleBtn.setText(pendOn ? tr("Incluir en EVO ✓") : tr("Oculto en EVO"));
    this.pendientesToggleBtn.setAttribute("aria-pressed", pendOn ? "true" : "false");
    this.pendientesToggleBtn.setAttribute(
      "title",
      tr("Incluir u ocultar los pendientes hechos en la evolución y en la entrega"),
    );
  }

  private addPending(): void {
    const text = this.pendingInputEl.value.trim();
    if (!text) {
      new Notice(tr("Escribí un pendiente para agregarlo."));
      return;
    }
    const bed = this.host.activeBed();
    if (!bed) return;
    const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    addPendingToBed(bed, text, id);
    this.pendingInputEl.value = "";
    this.renderPending();
    this.host.extrasChanged();
  }

  private renderPending(): void {
    const bed = this.host.activeBed();
    const items = bed?.pendientes ?? [];
    this.pendingListEl.empty();
    for (const item of items) {
      const tag = this.pendingListEl.createEl("li", {
        cls: `evolucion-pending-tag${item.done ? " is-done" : ""}`,
        attr: { "data-pending-id": item.id },
      });
      tag.createEl("button", {
        cls: "evolucion-pending-check",
        attr: {
          type: "button",
          role: "checkbox",
          "aria-checked": item.done ? "true" : "false",
          "aria-label": item.done
            ? tf("Marcar como no hecho: {text}", { text: item.text })
            : tf("Marcar como hecho: {text}", { text: item.text }),
        },
      });
      tag.createSpan({ cls: "evolucion-pending-text", text: item.text });
      tag.createEl("button", {
        cls: "evolucion-pending-remove",
        text: "×",
        attr: {
          type: "button",
          "aria-label": tf("Quitar pendiente: {text}", { text: item.text }),
        },
      });
    }
    this.pendingEmptyEl.classList.toggle("evolucion-hidden", items.length > 0);
    const done = items.filter((item) => item.done).length;
    this.pendingCountEl.setText(
      items.length ? tf("{done} de {total} hechos", { done, total: items.length }) : "",
    );
  }
}
