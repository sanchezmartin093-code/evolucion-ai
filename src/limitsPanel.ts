import { DEFAULT_COLUMNS, type ColumnKey, type ColumnSpec } from "./core";
import { tr, tf } from "./i18n";

export interface LimitsPanelHost {
  columns(): ColumnSpec[];
  specFor(key: ColumnKey): ColumnSpec;
  updateCounter(key: ColumnKey): void;
  saveSettings(): Promise<void>;
  notify(message: string): void;
}

interface LimitRowRefs {
  labelEl: HTMLElement;
  limitEl: HTMLInputElement;
  unitEl: HTMLSelectElement;
}

/** Collapsible per-column text limit editor (advanced mode). Extracted from EvolucionView. */
export class LimitsPanel {
  readonly panelEl: HTMLElement;
  private readonly rows = new Map<ColumnKey, LimitRowRefs>();
  private readonly enableToggleEl: HTMLButtonElement;

  constructor(
    private readonly host: LimitsPanelHost,
    container: HTMLElement,
    private readonly toggleBtn: HTMLButtonElement,
  ) {
    this.panelEl = container.createDiv({ cls: "evolucion-limits" });
    const head = this.panelEl.createDiv({ cls: "evolucion-limits-head" });
    const headLeft = head.createDiv({ cls: "evolucion-limits-head-left" });
    const enableToggle = headLeft.createEl("button", {
      cls: "evolucion-limit-toggle evolucion-limits-enable",
      attr: {
        type: "button",
        role: "checkbox",
        "aria-checked": "true",
        title: tr("Activar o desactivar todos los límites"),
        "aria-label": tr("Activar o desactivar todos los límites"),
      },
    });
    enableToggle.createSpan({ cls: "evolucion-limit-box", attr: { "aria-hidden": "true" } });
    enableToggle.createSpan({ cls: "evolucion-limits-enable-label", text: tr("Activar límites") });
    this.enableToggleEl = enableToggle;
    headLeft.createDiv({
      cls: "evolucion-limits-title",
      text: tr("LÍMITES DE TEXTO POR COLUMNA"),
    });
    const resetBtn = head.createEl("button", {
      cls: "evolucion-limits-reset",
      text: tr("Restaurar"),
      attr: { type: "button" },
    });
    const grid = this.panelEl.createDiv({ cls: "evolucion-limits-grid" });

    for (const column of host.columns()) {
      const key = column.key;
      const row = grid.createDiv({ cls: "evolucion-limit-row" });
      const labelEl = row.createSpan({
        cls: "evolucion-limit-name",
        text: column.title,
      });
      const limitEl = row.createEl("input", {
        cls: "evolucion-limit-input",
        attr: {
          type: "number",
          min: "0",
          step: "1",
          "aria-label": tf("Límite de {title}", { title: column.title }),
        },
      });
      limitEl.value = String(column.limit);
      const unitEl = row.createEl("select", {
        cls: "evolucion-limit-unit",
        attr: { "aria-label": tf("Unidad del límite de {title}", { title: column.title }) },
      });
      unitEl.createEl("option", { text: tr("caracteres"), attr: { value: "chars" } });
      unitEl.createEl("option", { text: tr("palabras"), attr: { value: "words" } });
      unitEl.value = column.unit;
      this.rows.set(key, { labelEl, limitEl, unitEl });

      const applyLimit = async (): Promise<void> => {
        const target = host.specFor(key);
        const parsed = Number.parseInt(limitEl.value, 10);
        target.limit = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
        target.unit = unitEl.value === "words" ? "words" : "chars";
        host.updateCounter(key);
        this.syncFromSettings();
        await host.saveSettings();
      };
      limitEl.addEventListener("input", () => {
        void applyLimit();
      });
      unitEl.addEventListener("change", () => {
        void applyLimit();
      });
    }

    this.panelEl.createDiv({
      cls: "evolucion-limits-hint",
      text: tr("0 = sin límite. Se aplica al instante; si una columna queda por encima, usá Acortar."),
    });

    enableToggle.addEventListener("click", () => {
      const columns = host.columns();
      const allEnabled = columns.length > 0 && columns.every((column) => column.limitEnabled !== false);
      const next = !allEnabled;
      for (const column of host.columns()) {
        if (next && column.limit <= 0) {
          const fallback = DEFAULT_COLUMNS.find((item) => item.key === column.key);
          if (fallback) {
            column.limit = fallback.limit;
            column.unit = fallback.unit;
          }
        }
        column.limitEnabled = next;
        host.updateCounter(column.key);
      }
      this.syncFromSettings();
      void host.saveSettings();
    });
    toggleBtn.addEventListener("click", () => {
      this.setOpen(!this.panelEl.classList.contains("is-open"));
    });
    resetBtn.addEventListener("click", () => {
      void this.reset();
    });
    this.syncFromSettings();
  }

  setOpen(open: boolean): void {
    this.panelEl.classList.toggle("is-open", open);
    this.toggleBtn.classList.toggle("is-active", open);
    this.toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  openAndScroll(): void {
    this.setOpen(true);
    this.panelEl.scrollIntoView({ block: "nearest" });
  }

  /** Refreshes labels and values after settings change without stealing focus from active inputs. */
  syncFromSettings(): void {
    const columns = this.host.columns();
    const enabledCount = columns.filter((column) => column.limitEnabled !== false).length;
    const allEnabled = columns.length > 0 && enabledCount === columns.length;
    const anyEnabled = enabledCount > 0;
    this.enableToggleEl.setAttribute(
      "aria-checked",
      allEnabled ? "true" : anyEnabled ? "mixed" : "false",
    );
    for (const spec of columns) {
      const controls = this.rows.get(spec.key);
      if (!controls) continue;
      controls.labelEl.setText(spec.title);
      const disabled = spec.limitEnabled === false;
      controls.limitEl.disabled = disabled;
      controls.unitEl.disabled = disabled;
      if (document.activeElement !== controls.limitEl) {
        controls.limitEl.value = String(spec.limit);
      }
      if (document.activeElement !== controls.unitEl) {
        controls.unitEl.value = spec.unit;
      }
    }
  }

  private async reset(): Promise<void> {
    for (const column of this.host.columns()) {
      const fallback = DEFAULT_COLUMNS.find((item) => item.key === column.key);
      if (!fallback) continue;
      column.limit = fallback.limit;
      column.unit = fallback.unit;
      column.limitEnabled = true;
      const controls = this.rows.get(column.key);
      if (controls) {
        controls.limitEl.value = String(fallback.limit);
        controls.unitEl.value = fallback.unit;
      }
      this.host.updateCounter(column.key);
    }
    this.syncFromSettings();
    await this.host.saveSettings();
    this.host.notify(tr("Límites restaurados: 500 / 2.500 / 1.000 caracteres."));
  }
}
