import { tr } from "./i18n";

export interface FeedbackSectionRefs {
  statusEl: HTMLElement;
  progressEl: HTMLElement;
  progressBarEl: HTMLElement;
  stopInline: HTMLButtonElement;
  savedEl: HTMLElement;
  staleBannerEl: HTMLElement;
  staleUpdateBtn: HTMLButtonElement;
  rawDetailsEl: HTMLDetailsElement;
  rawPreEl: HTMLElement;
}

/** Status/progress/saved/stale-banner/raw-response block above the input. */
export function buildFeedbackSection(shell: HTMLElement): FeedbackSectionRefs {
  const feedback = shell.createDiv({ cls: "evolucion-feedback" });
  const statusEl = feedback.createDiv({
    cls: "evolucion-status",
    attr: { role: "status", "aria-live": "polite", "aria-atomic": "true" },
  });
  const progressEl = feedback.createDiv({
    cls: "evolucion-progress evolucion-hidden",
    attr: {
      role: "progressbar",
      "aria-label": tr("Progreso"),
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": "0",
    },
  });
  const progressBarEl = progressEl.createDiv({ cls: "evolucion-progress-bar" });
  const stopInline = feedback.createEl("button", {
    cls: "evolucion-stop-btn evolucion-hidden",
    text: tr("Detener"),
    attr: { type: "button", title: tr("Detener la cola al terminar la cama actual") },
  });
  const savedEl = feedback.createDiv({ cls: "evolucion-saved" });
  const staleBannerEl = feedback.createDiv({
    cls: "evolucion-stale evolucion-hidden",
    attr: { role: "status", "aria-live": "polite", "aria-hidden": "true" },
  });
  staleBannerEl.createSpan({
    cls: "evolucion-stale-text",
    text: tr("Evolución desactualizada por cambios en recorrida o pendientes. No se envió nada a la IA."),
  });
  const staleUpdateBtn = staleBannerEl.createEl("button", {
    cls: "evolucion-stale-btn",
    text: tr("Actualizar con IA"),
    attr: {
      type: "button",
      title: tr("Enviar a la IA la recorrida, los pendientes hechos y los datos para actualizar la evolución"),
    },
  });
  const rawDetailsEl = feedback.createEl("details", {
    cls: "evolucion-raw evolucion-hidden",
  });
  rawDetailsEl.createEl("summary", { text: "Respuesta original del modelo" });
  const rawPreEl = rawDetailsEl.createEl("pre", { cls: "evolucion-raw-pre" });
  return {
    statusEl,
    progressEl,
    progressBarEl,
    stopInline,
    savedEl,
    staleBannerEl,
    staleUpdateBtn,
    rawDetailsEl,
    rawPreEl,
  };
}

export interface PrevInputRefs {
  patientEl: HTMLInputElement;
  inputEl: HTMLTextAreaElement;
  pasteBtn: HTMLButtonElement;
  copyBtn: HTMLButtonElement;
  introExampleBtn: HTMLButtonElement;
}

/** EVOLUCIONES PREVIAS heading + patient field + compact boxed previous-evolutions input. */
export function buildPrevInputSection(inputWrap: HTMLElement): PrevInputRefs {
  const intro = inputWrap.createDiv({ cls: "evolucion-intro" });
  intro.createDiv({ cls: "evolucion-heading", text: tr("EVOLUCIONES PREVIAS") });
  intro.createDiv({
    cls: "evolucion-sub",
    text: tr("Copiá y pegá acá los datos de las evoluciones previas o cargá los datos de las evoluciones previas."),
  });

  const patientRow = inputWrap.createDiv({ cls: "evolucion-patient" });
  patientRow.createDiv({
    cls: "evolucion-patient-label",
    text: "PACIENTE / CAMA / SERVICIO",
  });
  const patientEl = patientRow.createEl("input", {
    cls: "evolucion-patient-input",
    attr: {
      type: "text",
      placeholder: tr("Opcional: ej. PÉREZ, JUAN — CAMA 12 — CLÍNICA MÉDICA"),
      "aria-label": tr("Paciente, cama o servicio"),
      spellcheck: "false",
    },
  });

  const prevBox = inputWrap.createDiv({ cls: "evolucion-prev-box" });
  const prevActions = prevBox.createDiv({ cls: "evolucion-prev-actions" });
  const pasteBtn = prevActions.createEl("button", {
    cls: "evolucion-prev-btn",
    text: tr("Pegar"),
    attr: { type: "button", title: tr("Pegar del portapapeles") },
  });
  const copyBtn = prevActions.createEl("button", {
    cls: "evolucion-prev-btn",
    text: tr("Copiar"),
    attr: { type: "button", title: tr("Copiar evoluciones previas") },
  });
  const introExampleBtn = prevActions.createEl("button", {
    cls: "evolucion-prev-btn evolucion-intro-example",
    text: tr("Cargar ejemplo"),
    attr: {
      type: "button",
      title: tr("Cargar un caso de ejemplo con datos ficticios"),
    },
  });

  const inputEl = prevBox.createEl("textarea", {
    cls: "evolucion-input",
    attr: {
      placeholder: tr(
        "Copiá y pegá acá los datos de las evoluciones previas o cargá los datos de las evoluciones previas.",
      ),
      spellcheck: "false",
    },
  });
  return { patientEl, inputEl, pasteBtn, copyBtn, introExampleBtn };
}
