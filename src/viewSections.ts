import { setIcon } from "obsidian";
import type { ColumnKey, ColumnSpec } from "./core";
import { tr, tf } from "./i18n";
import { whatsappIconSvg } from "./uiUtils";

export interface FeedbackSectionRefs {
  feedbackEl: HTMLElement;
  statusEl: HTMLElement;
  saveChipEl: HTMLElement;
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
  const saveChipEl = feedback.createDiv({
    cls: "evolucion-save-chip",
    attr: { "aria-live": "polite" },
  });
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
    feedbackEl: feedback,
    statusEl,
    saveChipEl,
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
    text: tr("PACIENTE"),
  });
  const patientEl = patientRow.createEl("input", {
    cls: "evolucion-patient-input",
    attr: {
      type: "text",
      placeholder: tr("Opcional: ej. PÉREZ, JUAN"),
      "aria-label": tr("Paciente"),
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

export interface ColumnBox {
  colEl: HTMLElement;
  titleEl: HTMLElement;
  counterEl: HTMLElement;
  textEl: HTMLTextAreaElement;
  mirrorEl: HTMLElement;
  reviewEl: HTMLElement;
  copyBtn: HTMLButtonElement;
  menuBtn: HTMLButtonElement;
  limitToggleEl: HTMLButtonElement;
}

export interface OutputSectionRefs {
  outputEl: HTMLElement;
  emptyStateEl: HTMLElement;
  emptyProcessBtn: HTMLButtonElement;
  emptyDataBtn: HTMLButtonElement;
  boxes: Array<{ key: ColumnKey; box: ColumnBox }>;
  reviewModeBtn: HTMLButtonElement;
  historyBtn: HTMLButtonElement;
  undoBtn: HTMLButtonElement;
  historyEl: HTMLElement;
  checklistEl: HTMLElement;
  reviewChipEl: HTMLButtonElement;
  reviewChipTextEl: HTMLElement;
  reviewBodyEl: HTMLElement;
  plainEl: HTMLElement;
  plainCopyBtn: HTMLButtonElement;
  plainShareBtn: HTMLButtonElement;
  plainExpandBtn: HTMLButtonElement;
  plainNoteLink: HTMLAnchorElement;
  waBtn: HTMLButtonElement;
  mailBtn: HTMLButtonElement;
  plainTextEl: HTMLTextAreaElement;
}

/** Output area: empty state, 3 result columns, review checklist and editable plain text block. */
export function buildOutputSection(parent: HTMLElement, columns: ColumnSpec[]): OutputSectionRefs {
  const output = parent.createDiv({ cls: "evolucion-output" });
  const emptyStateEl = output.createDiv({ cls: "evolucion-empty-state" });
  emptyStateEl.createDiv({
    cls: "evolucion-empty-title",
    text: tr("Todavía no procesaste esta cama"),
  });
  emptyStateEl.createDiv({
    cls: "evolucion-empty-sub",
    text: tr("Cargá el texto o las fotos y tocá Procesar; o volvé a Datos para completarlos."),
  });
  const emptyActions = emptyStateEl.createDiv({ cls: "evolucion-empty-actions" });
  const emptyProcessBtn = emptyActions.createEl("button", {
    cls: "mod-cta",
    text: tr("Procesar ahora"),
    attr: { type: "button" },
  });
  const emptyDataBtn = emptyActions.createEl("button", {
    text: tr("Ir a Datos"),
    attr: { type: "button" },
  });

  const results = output.createDiv({ cls: "evolucion-results" });
  const boxes: Array<{ key: ColumnKey; box: ColumnBox }> = [];
  for (const spec of columns) {
    const col = results.createDiv({
      cls: "evolucion-col",
      attr: { "data-column": spec.key },
    });
    const head = col.createDiv({ cls: "evolucion-col-head" });
    const titles = head.createDiv({ cls: "evolucion-col-titles" });
    const titleEl = titles.createDiv({ cls: "evolucion-col-title", text: spec.title });
    const counterEl = titles.createDiv({ cls: "evolucion-counter" });
    const headActions = head.createDiv({ cls: "evolucion-col-actions" });
    const limitToggleEl = headActions.createEl("button", {
      cls: "evolucion-limit-toggle",
      attr: {
        type: "button",
        role: "checkbox",
        "aria-checked": spec.limitEnabled === false ? "false" : "true",
        title: tf("Activar o desactivar límite de {title}", { title: spec.title }),
        "aria-label": tf("Activar o desactivar límite de {title}", { title: spec.title }),
      },
    });
    limitToggleEl.createSpan({ cls: "evolucion-limit-box", attr: { "aria-hidden": "true" } });
    const copyBtn = headActions.createEl("button", {
      cls: "evolucion-copy",
      text: tr("Copiar"),
    });
    const menuBtn = headActions.createEl("button", {
      cls: "evolucion-copy evolucion-icon-action evolucion-col-menu",
      attr: {
        type: "button",
        title: tr("Opciones de la sección"),
        "aria-label": tr("Opciones de la sección"),
      },
    });
    setIcon(menuBtn, "more-horizontal");
    const fieldEl = col.createDiv({ cls: "evolucion-col-field" });
    const textEl = fieldEl.createEl("textarea", {
      cls: "evolucion-col-text",
      attr: {
        placeholder: tr("El resultado aparece acá…"),
        spellcheck: "false",
      },
    });
    const mirrorEl = fieldEl.createDiv({
      cls: "evolucion-col-mirror",
      attr: { "aria-hidden": "true" },
    });
    mirrorEl.hidden = true;
    const reviewEl = col.createDiv({ cls: "evolucion-col-review" });
    reviewEl.hidden = true;
    boxes.push({
      key: spec.key,
      box: { colEl: col, titleEl, counterEl, textEl, mirrorEl, reviewEl, copyBtn, menuBtn, limitToggleEl },
    });
  }

  const toolsEl = output.createDiv({ cls: "evolucion-output-tools" });
  const reviewModeBtn = toolsEl.createEl("button", {
    cls: "evolucion-tool-toggle",
    text: tr("Modo revisión"),
    attr: { type: "button", "aria-pressed": "false" },
  });
  const historyBtn = toolsEl.createEl("button", {
    cls: "evolucion-tool-toggle",
    text: tr("Historial"),
    attr: { type: "button", "aria-expanded": "false" },
  });
  const undoBtn = toolsEl.createEl("button", {
    cls: "evolucion-tool-toggle",
    text: tr("Deshacer"),
    attr: { type: "button" },
  });
  undoBtn.disabled = true;
  const historyEl = output.createDiv({
    cls: "evolucion-history evolucion-hidden",
    attr: { "aria-live": "polite" },
  });

  const checklistEl = output.createDiv({ cls: "evolucion-checklist evolucion-hidden" });
  const reviewChipEl = checklistEl.createEl("button", {
    cls: "evolucion-review-chip",
    attr: { type: "button", "aria-expanded": "false" },
  });
  const reviewChipTextEl = reviewChipEl.createSpan({ cls: "evolucion-review-text" });
  reviewChipEl.createSpan({ cls: "evolucion-review-caret", text: "▾" });
  const reviewBodyEl = checklistEl.createDiv({
    cls: "evolucion-review-body evolucion-hidden",
  });

  const plain = output.createDiv({ cls: "evolucion-plain" });
  const plainHead = plain.createDiv({ cls: "evolucion-plain-head" });
  const plainNoteLink = plainHead.createEl("a", {
    cls: "evolucion-note-wikilink evolucion-hidden",
    attr: { href: "#" },
  });
  const plainActions = plainHead.createDiv({ cls: "evolucion-plain-actions" });
  const plainCopyBtn = plainActions.createEl("button", {
    cls: "evolucion-copy evolucion-plain-copy-all",
    text: tr("Copiar todo"),
    attr: { type: "button" },
  });
  const plainExpandBtn = plainActions.createEl("button", {
    cls: "evolucion-copy evolucion-icon-action evolucion-plain-expand",
    attr: {
      type: "button",
      title: tr("Ver el texto plano completo"),
      "aria-label": tr("Ver el texto plano completo"),
    },
  });
  setIcon(plainExpandBtn, "maximize-2");
  const plainShareBtn = plainActions.createEl("button", {
    cls: "evolucion-copy evolucion-icon-action",
    attr: {
      type: "button",
      title: tr("Compartir con las apps del teléfono"),
      "aria-label": tr("Compartir"),
    },
  });
  setIcon(plainShareBtn, "share-2");
  const waBtn = plainActions.createEl("button", {
    cls: "evolucion-copy evolucion-icon-action",
    attr: {
      type: "button",
      title: tr("Compartir por WhatsApp"),
      "aria-label": tr("Compartir por WhatsApp"),
    },
  });
  waBtn.appendChild(whatsappIconSvg());
  const mailBtn = plainActions.createEl("button", {
    cls: "evolucion-copy evolucion-icon-action",
    attr: {
      type: "button",
      title: tr("Compartir por correo"),
      "aria-label": tr("Compartir por correo"),
    },
  });
  setIcon(mailBtn, "mail");

  const plainTextEl = plain.createEl("textarea", {
    cls: "evolucion-plain-text",
    attr: {
      placeholder: tr("Acá aparece el texto plano; podés editarlo y se actualizan las columnas…"),
      spellcheck: "false",
      "aria-label": "Texto plano editable",
    },
  });

  return {
    outputEl: output,
    emptyStateEl,
    emptyProcessBtn,
    emptyDataBtn,
    boxes,
    reviewModeBtn,
    historyBtn,
    undoBtn,
    historyEl,
    checklistEl,
    reviewChipEl,
    reviewChipTextEl,
    reviewBodyEl,
    plainEl: plain,
    plainCopyBtn,
    plainShareBtn,
    plainExpandBtn,
    plainNoteLink,
    waBtn,
    mailBtn,
    plainTextEl,
  };
}

export type NavKey = "entrada" | "recorrida" | "pendientes" | ColumnKey | "todo";

export interface BedsNavRefs {
  bedsEl: HTMLElement;
  bedsTabsEl: HTMLElement;
  actionsEl: HTMLElement;
  menuBtn: HTMLButtonElement;
  navBtns: Map<NavKey, HTMLButtonElement>;
}

/** Sticky top-bar content: bed chips container + action buttons + 7 nav tabs. */
export function buildBedsNavSection(topbar: HTMLElement): BedsNavRefs {
  const bedsEl = topbar.createDiv({ cls: "evolucion-beds" });
  const bedsTabsEl = bedsEl.createDiv({
    cls: "evolucion-beds-tabs",
    attr: { role: "tablist", "aria-label": tr("Camas") },
  });
  const actionsEl = bedsEl.createDiv({ cls: "evolucion-beds-actions" });
  const menuBtn = actionsEl.createEl("button", {
    cls: "evolucion-icon-btn evolucion-menu-btn",
    text: "⋯",
    attr: {
      type: "button",
      title: tr("Menú: cama, nuevo día, procesar, exportar, ajustes y modo avanzado"),
      "aria-label": tr("Menú principal"),
    },
  });

  const nav = topbar.createDiv({
    cls: "evolucion-nav",
    attr: { role: "tablist", "aria-label": tr("Navegación de Evolución AI") },
  });
  const items: Array<[NavKey, string, string]> = [
    ["entrada", tr("Datos"), tr("Carga de datos: pegar notas y fotos")],
    ["recorrida", tr("Recorrida"), tr("Decisiones de la recorrida médica para esta cama.")],
    ["pendientes", tr("Pendientes"), tr("Agregá pendientes y marcá cada uno cuando esté hecho.")],
    ["diagnostico", "DX", tr("Diagnóstico")],
    ["evolucion", "EVO", tr("Evolución")],
    ["plan", "PLAN", "Plan"],
    ["todo", tr("Enviar"), tr("Para revisar y texto plano")],
  ];
  const navBtns = new Map<NavKey, HTMLButtonElement>();
  for (const [id, label, title] of items) {
    const btn = nav.createEl("button", {
      cls: "evolucion-nav-btn",
      attr: { type: "button", role: "tab", title, "aria-label": title, "data-nav": id },
    });
    btn.createSpan({ cls: "evolucion-nav-label", text: label });
    if (id !== "entrada" && id !== "recorrida" && id !== "pendientes") {
      btn.createSpan({ cls: "evolucion-tab-dot" });
    }
    navBtns.set(id, btn);
  }
  return { bedsEl, bedsTabsEl, actionsEl, menuBtn, navBtns };
}
