import { setIcon } from "obsidian";
import { tr } from "./i18n";
import { whatsappIconSvg } from "./uiUtils";
import { HANDOFF_COLUMNS } from "./handoffTable";

export const FONT_SIZES = [7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 22, 24];
export const FONT_SIZE_DEFAULT = 12;

export interface HandoffDomRefs {
  shellEl: HTMLElement;
  dateEl: HTMLElement;
  summaryEl: HTMLElement;
  backBtn: HTMLButtonElement;
  moreBtn: HTMLButtonElement;
  moreMenu: HTMLElement;
  collapseRestoreBtn: HTMLButtonElement;
  undoBtn: HTMLButtonElement;
  redoBtn: HTMLButtonElement;
  generateBtn: HTMLButtonElement;
  refreshBtn: HTMLButtonElement;
  wordBtn: HTMLButtonElement;
  fontDownBtn: HTMLButtonElement;
  fontUpBtn: HTMLButtonElement;
  regenBtn: HTMLButtonElement;
  copyBtn: HTMLButtonElement;
  waBtn: HTMLButtonElement;
  noteBtn: HTMLButtonElement;
  fontSelect: HTMLSelectElement;
  fullscreenBtn: HTMLButtonElement;
  rotateBtn: HTMLButtonElement;
  statusEl: HTMLElement;
  scrollEl: HTMLElement;
  listEl: HTMLElement;
  tbodyEl: HTMLElement;
  colEls: HTMLTableColElement[];
  initialFontSize: number;
}

function setButtonContent(button: HTMLButtonElement, icon: string, text: string): void {
  button.empty();
  if (icon === "whatsapp") button.appendChild(whatsappIconSvg());
  else if (icon) setIcon(button, icon);
  button.createSpan({ text });
}

function makeButton(
  parent: HTMLElement,
  opts: { text: string; icon?: string; cls?: string; title?: string },
): HTMLButtonElement {
  const button = parent.createEl("button", {
    cls: opts.cls ?? "evolucion-handoff-btn",
    attr: { type: "button", title: opts.title ?? opts.text, "aria-label": opts.title ?? opts.text },
  });
  setButtonContent(button, opts.icon ?? "", opts.text);
  return button;
}

/** Header, action bar, more menu, status, sticky restore button and the empty handoff table shell. */
export function buildHandoffDom(
  root: HTMLElement,
  opts: { storedFontSize: number; onResizer(handle: HTMLElement, index: number): void },
): HandoffDomRefs {
  root.empty();
  root.addClass("evolucion-root", "evolucion-handoff-root");
  const shellEl = root.createDiv({ cls: "evolucion-handoff-shell" });

  const bar = shellEl.createDiv({ cls: "evolucion-handoff-bar" });
  const head = bar.createDiv({ cls: "evolucion-handoff-head" });
  const titles = head.createDiv({ cls: "evolucion-handoff-titles" });
  const title = titles.createDiv({ cls: "evolucion-handoff-title" });
  setIcon(title.createSpan({ cls: "evolucion-handoff-title-icon" }), "clipboard-list");
  title.createSpan({ text: tr("ENTREGA DE GUARDIA") });
  const subrow = titles.createDiv({ cls: "evolucion-handoff-subrow" });
  const dateEl = subrow.createDiv({ cls: "evolucion-handoff-date" });
  const summaryEl = subrow.createDiv({ cls: "evolucion-handoff-summary" });
  const actions = bar.createDiv({ cls: "evolucion-handoff-actions" });
  const backBtn = makeButton(actions, {
    text: "←",
    cls: "evolucion-handoff-back evolucion-handoff-iconbtn",
    title: tr("Volver a Evolución AI para seguir editando"),
  });
  backBtn.setAttr("aria-label", tr("Volver a Evolución AI"));
  const generateBtn = makeButton(actions, {
    text: tr("Generar"),
    icon: "sparkles",
    cls: "mod-cta evolucion-handoff-btn",
    title: tr("Generar con IA las filas faltantes o desactualizadas"),
  });
  const wordBtn = makeButton(actions, {
    text: tr("Word"),
    icon: "download",
    title: tr("Exportar a Word (.docx estándar): A4 horizontal, márgenes estrechos, una hoja"),
  });
  wordBtn.addClass("evolucion-handoff-word");
  const fontCtl = actions.createDiv({ cls: "evolucion-handoff-fontctl" });
  const fontDownBtn = makeButton(fontCtl, {
    text: "A−",
    cls: "evolucion-handoff-fontbtn",
    title: tr("Achicar letra"),
  });
  const fontUpBtn = makeButton(fontCtl, {
    text: "A+",
    cls: "evolucion-handoff-fontbtn",
    title: tr("Agrandar letra"),
  });
  fontDownBtn.setAttr("aria-label", tr("Achicar letra"));
  fontUpBtn.setAttr("aria-label", tr("Agrandar letra"));
  const waBtn = makeButton(actions, {
    text: "",
    icon: "whatsapp",
    title: tr("Compartir la entrega por WhatsApp (con guiones)"),
  });
  waBtn.addClass("evolucion-handoff-iconbtn");
  waBtn.addClass("evolucion-handoff-wa");
  waBtn.setAttr("aria-label", tr("Compartir por WhatsApp"));
  const moreBtn = actions.createEl("button", {
    cls: "evolucion-handoff-btn evolucion-handoff-morebtn",
    text: "⋯",
    attr: {
      type: "button",
      title: tr("Más acciones"),
      "aria-label": tr("Más acciones"),
      "aria-haspopup": "true",
      "aria-expanded": "false",
    },
  });
  const moreMenu = actions.createDiv({ cls: "evolucion-handoff-more" });
  const undoBtn = makeButton(moreMenu, {
    text: "↶",
    cls: "evolucion-handoff-undo",
    title: tr("Deshacer"),
  });
  undoBtn.setAttr("aria-label", tr("Deshacer"));
  const redoBtn = makeButton(moreMenu, {
    text: "↷",
    cls: "evolucion-handoff-redo",
    title: tr("Rehacer"),
  });
  redoBtn.setAttr("aria-label", tr("Rehacer"));
  const refreshBtn = moreMenu.createEl("button", {
    cls: "evolucion-handoff-btn evolucion-handoff-iconbtn evolucion-handoff-refresh",
    text: "↻",
    attr: {
      type: "button",
      title: tr("Actualizar: volver a leer las camas"),
      "aria-label": tr("Actualizar camas"),
    },
  });
  const rotateBtn = makeButton(moreMenu, {
    text: tr("Girar"),
    icon: "rotate-cw",
    title: tr("Girar la hoja para verla horizontal"),
  });
  rotateBtn.addClass("evolucion-handoff-rotate-btn", "evolucion-hidden");
  const fullscreenBtn = makeButton(moreMenu, {
    text: tr("Ampliar"),
    icon: "maximize-2",
    title: tr("Ver la hoja a pantalla completa (en horizontal)"),
  });
  fullscreenBtn.addClass("evolucion-handoff-fullscreen-btn");
  const regenBtn = makeButton(moreMenu, {
    text: tr("Regenerar todas"),
    icon: "refresh-cw",
    title: tr("Volver a generar con IA todas las camas, incluso las que ya están al día"),
  });
  regenBtn.addClass("evolucion-handoff-regen");
  const copyBtn = makeButton(moreMenu, {
    text: tr("Copiar"),
    icon: "copy",
    title: tr("Copiar la entrega como texto"),
  });
  copyBtn.addClass("evolucion-handoff-copy");
  const noteBtn = makeButton(moreMenu, {
    text: tr("Nota"),
    icon: "file-text",
    title: tr("Guardar la entrega como nota en la carpeta de evoluciones"),
  });
  noteBtn.addClass("evolucion-handoff-note");
  const fontSelect = moreMenu.createEl("select", {
    cls: "evolucion-handoff-fontselect evolucion-handoff-fontsel",
    attr: {
      "aria-label": tr("Tamaño de letra (px)"),
      title: tr("Tamaño de letra en píxeles"),
    },
  });
  for (const size of FONT_SIZES) {
    fontSelect.createEl("option", { text: String(size), attr: { value: String(size) } });
  }
  const storedFont = Number(opts.storedFontSize);
  const initialFontSize =
    Number.isFinite(storedFont) &&
    storedFont >= FONT_SIZES[0] &&
    storedFont <= FONT_SIZES[FONT_SIZES.length - 1]
      ? storedFont
      : FONT_SIZE_DEFAULT;
  fontSelect.value = String(initialFontSize);

  const statusEl = shellEl.createDiv({
    cls: "evolucion-handoff-status",
    attr: { role: "status", "aria-live": "polite", "aria-atomic": "true" },
  });
  const collapseRestoreBtn = shellEl.createEl("button", {
    cls: "evolucion-handoff-restore",
    text: "▾",
    attr: {
      type: "button",
      title: tr("Mostrar controles"),
      "aria-label": tr("Mostrar controles"),
    },
  });

  const scrollEl = shellEl.createDiv({ cls: "evolucion-handoff-scroll" });
  const wrap = scrollEl.createDiv({ cls: "evolucion-handoff-tablewrap" });
  const table = wrap.createEl("table", { cls: "evolucion-handoff-table" });
  const colgroup = table.createEl("colgroup");
  const colEls: HTMLTableColElement[] = [];
  for (let index = 0; index < 6; index++) colEls.push(colgroup.createEl("col"));
  const thead = table.createEl("thead");
  const headRow = thead.createEl("tr", {
    cls: "evolucion-handoff-row evolucion-handoff-headrow",
  });
  const headCells: HTMLElement[] = [];
  headCells.push(
    headRow.createEl("th", { cls: "evolucion-handoff-th evolucion-handoff-th-bed", text: tr("Cama") }),
  );
  for (const column of HANDOFF_COLUMNS) {
    headCells.push(headRow.createEl("th", { cls: "evolucion-handoff-th", text: tr(column.label) }));
  }
  for (let index = 0; index < 5; index++) {
    const handle = headCells[index].createDiv({
      cls: "evolucion-handoff-resizer",
      attr: {
        title: tr("Arrastrá para cambiar el ancho de la columna (doble toque: restablecer)"),
        "aria-label": tr("Cambiar ancho de columna"),
        "data-col": String(index),
      },
    });
    opts.onResizer(handle, index);
  }
  const tbodyEl = table.createEl("tbody");

  return {
    shellEl,
    dateEl,
    summaryEl,
    backBtn,
    moreBtn,
    moreMenu,
    collapseRestoreBtn,
    undoBtn,
    redoBtn,
    generateBtn,
    refreshBtn,
    wordBtn,
    fontDownBtn,
    fontUpBtn,
    regenBtn,
    copyBtn,
    waBtn,
    noteBtn,
    fontSelect,
    fullscreenBtn,
    rotateBtn,
    statusEl,
    scrollEl,
    listEl: table,
    tbodyEl,
    colEls,
    initialFontSize,
  };
}
