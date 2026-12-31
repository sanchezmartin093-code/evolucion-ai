import type { BedRecord } from "./draft";
import { tr, tf } from "./i18n";
import { splitLabGroups } from "./handoff";
import { HANDOFF_COLUMNS, handoffHasContent, handoffRowData, type HandoffCellKey } from "./handoffTable";

export interface RowRefs {
  rowEl: HTMLElement;
  nameInput: HTMLInputElement;
  cells: Record<HandoffCellKey, HTMLTextAreaElement>;
  labEl: HTMLElement | null;
}

export function renderLaboratorioChips(container: HTMLElement, raw: string): void {
  container.empty();
  const groups = splitLabGroups(raw);
  if (!groups.length) {
    container.createSpan({
      cls: "evolucion-handoff-lab-empty",
      text: raw.trim() || "SIN DATOS",
    });
    return;
  }
  for (const group of groups) {
    const groupEl = container.createDiv({ cls: "evolucion-handoff-lab-group" });
    for (const item of group) {
      const chip = groupEl.createSpan({ cls: "evolucion-handoff-lab-chip" });
      const match = /^(\S+)\s+(.+)$/.exec(item);
      if (match) {
        chip.createEl("b", { text: match[1] });
        chip.createSpan({ text: ` ${match[2]}` });
      } else {
        chip.setText(item);
      }
    }
  }
}

export interface HandoffRowsHost {
  busy(): boolean;
  onBedNameInput(bed: BedRecord, input: HTMLInputElement): void;
  onBedNameCommitted(bed: BedRecord, input: HTMLInputElement): void;
  onOpenBed(bedId: string, event: MouseEvent): void;
  onCellInput(bed: BedRecord): void;
  resizeArea(area: HTMLTextAreaElement): void;
}

export function resizeArea(area: HTMLTextAreaElement): void {
  area.setCssStyles({ height: "auto" });
  const next = area.scrollHeight;
  if (next > 0) area.setCssStyles({ height: `${next + 2}px` });
}

/** Builds one editable handoff row per bed (bed name + Ir → + 4 cells) and returns refs by bed id. */
export function renderHandoffRows(
  tbodyEl: HTMLElement,
  beds: BedRecord[],
  host: HandoffRowsHost,
): Map<string, RowRefs> {
  tbodyEl.empty();
  const rows = new Map<string, RowRefs>();
  for (const bed of beds) {
    const data = handoffRowData(bed);
    const row = tbodyEl.createEl("tr", {
      cls: handoffHasContent(bed) ? "evolucion-handoff-row" : "evolucion-handoff-row is-empty",
      attr: { "data-bed-id": bed.id },
    });

    const bedTd = row.createEl("td", { cls: "evolucion-handoff-bedcell" });
    const bedCell = bedTd.createDiv({ cls: "evolucion-handoff-bedcell-inner" });
    const nameInput = bedCell.createEl("input", {
      cls: "evolucion-handoff-bed-input",
      attr: {
        type: "text",
        value: bed.name,
        title: tr("Editar nombre de la cama"),
        "aria-label": tf("Nombre de la cama {name}", { name: bed.name }),
        spellcheck: "false",
      },
    });
    nameInput.addEventListener("input", () => host.onBedNameInput(bed, nameInput));
    nameInput.addEventListener("blur", () => host.onBedNameCommitted(bed, nameInput));

    const openRow = bedCell.createEl("button", {
      cls: "evolucion-handoff-open-row",
      text: tr("Ir →"),
      attr: {
        type: "button",
        title: tf("Abrir este paciente en Evolución AI: {name}", { name: bed.name }),
        "aria-label": tf("Abrir {name} en Evolución AI", { name: bed.name }),
      },
    });
    openRow.disabled = host.busy();
    openRow.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      host.onOpenBed(bed.id, event);
    });

    const cells = {} as Record<HandoffCellKey, HTMLTextAreaElement>;
    let labEl: HTMLElement | null = null;
    for (const column of HANDOFF_COLUMNS) {
      const field = row.createEl("td", {
        cls: "evolucion-handoff-field",
        attr: { "data-field": column.key },
      });
      field.createDiv({ cls: "evolucion-handoff-label", text: tr(column.label) });
      const area = field.createEl("textarea", {
        cls: "evolucion-handoff-cell",
        attr: {
          spellcheck: "false",
          rows: "1",
          "aria-label": tf("{title} de {bed}", { title: tr(column.title), bed: bed.name }),
          placeholder: "SIN DATOS",
        },
      });
      if (column.key === "laboratorio") {
        area.addClass("evolucion-handoff-lab-input");
        area.value = data.laboratorio ?? "";
        const lab = field.createDiv({ cls: "evolucion-handoff-lab" });
        renderLaboratorioChips(lab, area.value);
        lab.addEventListener("click", () => {
          field.addClass("is-editing");
          area.focus();
        });
        area.addEventListener("blur", () => {
          field.removeClass("is-editing");
          renderLaboratorioChips(lab, area.value);
        });
        labEl = lab;
      } else {
        area.value = data[column.key] ?? "";
      }
      cells[column.key] = area;
      area.addEventListener("input", () => {
        host.onCellInput(bed);
        host.resizeArea(area);
      });
    }
    rows.set(bed.id, { rowEl: row, nameInput, cells, labEl });
  }
  if (!beds.length) {
    const emptyRow = tbodyEl.createEl("tr", { cls: "evolucion-handoff-emptyrow" });
    emptyRow.createEl("td", {
      cls: "evolucion-handoff-empty",
      attr: { colspan: "6" },
      text: tr("No hay camas todavía. Agregá camas en Evolución AI."),
    });
  }
  return rows;
}
