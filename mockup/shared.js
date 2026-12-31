"use strict";
var EvolucionShared = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/mockupShared.ts
  var mockupShared_exports = {};
  __export(mockupShared_exports, {
    appendEvoExtras: () => appendEvoExtras,
    buildDonePendingHandoffBlock: () => buildDonePendingHandoffBlock,
    buildEvoExtrasBlock: () => buildEvoExtrasBlock,
    concisePlanesFromPlan: () => concisePlanesFromPlan,
    ensureConciseHandoffPlanes: () => ensureConciseHandoffPlanes,
    joinHandoffPlanes: () => joinHandoffPlanes,
    processingSignature: () => processingSignature
  });

  // src/core.ts
  function normalizeColumn(text) {
    return text.replace(/\r\n?/g, "\n").trim().toUpperCase();
  }
  function processingSignature(input, patient, images, extras = "") {
    const source = [
      input.trim(),
      patient.trim(),
      ...images.map((image) => `${image.id}@${image.date}`),
      extras.trim()
    ].join("");
    let h1 = 3735928559;
    let h2 = 1103547991;
    for (let i = 0; i < source.length; i++) {
      const ch = source.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
    h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
    const a = (h1 >>> 0).toString(16).padStart(8, "0");
    const b = (h2 >>> 0).toString(16).padStart(8, "0");
    return `${a}${b}-${source.length}`;
  }
  function buildEvoExtrasBlock(extras) {
    var _a, _b, _c, _d;
    if (!extras) return "";
    const blocks = [];
    const recorrida = extras.includeRecorrida === false ? "" : ((_a = extras.recorrida) != null ? _a : "").trim();
    if (recorrida) blocks.push(`${(_b = extras.recorridaLabel) != null ? _b : "RECORRIDA"}
${recorrida}`);
    const done = extras.includePendientes === false ? [] : ((_c = extras.pendientes) != null ? _c : []).filter((item) => {
      var _a2;
      return item && item.done && ((_a2 = item.text) != null ? _a2 : "").trim();
    }).map((item) => {
      var _a2;
      return `- ${((_a2 = item.text) != null ? _a2 : "").trim().replace(/^[-*•]\s+/, "")}`;
    });
    if (done.length) blocks.push(`${(_d = extras.pendientesLabel) != null ? _d : "PENDIENTES REALIZADOS"}
${done.join("\n")}`);
    return blocks.join("\n\n");
  }
  function appendEvoExtras(base, block) {
    const cleanBase = (base != null ? base : "").replace(/\s+$/, "");
    const cleanBlock = (block != null ? block : "").trim();
    if (!cleanBlock) return cleanBase;
    return cleanBase ? `${cleanBase}

${cleanBlock}` : cleanBlock;
  }

  // src/docx.ts
  var CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let value = i;
      for (let bit = 0; bit < 8; bit++) {
        value = value & 1 ? 3988292384 ^ value >>> 1 : value >>> 1;
      }
      table[i] = value >>> 0;
    }
    return table;
  })();

  // src/handoff.ts
  var SIN_DATOS = "SIN DATOS";
  var ACTION_RE = /\b(SOLICITAR|PENDIENTE|INTERCONSULTA|CONTROL(?:AR|ES)?|PASA|ALTA|VACUNA|REPETIR|CULTIVO|BIOPSIA|ESTUDIO|TAC|ECOGRAF\w*|ECO|RX|RADIOGRAF\w*|LABORATORIO|CONSULTA|DERIVAR|EVALUAR|INICIAR|AGREGAR|SUSPENDER|AJUSTAR|TITULAR|MONITOR\w*|OBSERVAR|RETIRO|CUIDADO|TOLERANCIA|COMPLETAR|DIETA|DEAMBULAR|CURACI[OÓ]N)\b/i;
  function concisePlanesFromPlan(plan, maxItems = 4) {
    const text = normalizeColumn(plan != null ? plan : "");
    if (!text) return SIN_DATOS;
    const items = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let content = line.replace(/^[-*]\s*/, "").trim();
      const colon = content.indexOf(":");
      if (colon > 0) content = content.slice(colon + 1);
      for (const rawClause of content.split(/[;.]/)) {
        const clause = rawClause.trim().replace(/^[-*]\s*/, "").replace(/\s+/g, " ");
        if (!clause || !ACTION_RE.test(clause)) continue;
        const item = clause.toUpperCase();
        if (!items.includes(item)) items.push(item);
        if (items.length >= maxItems) break;
      }
      if (items.length >= maxItems) break;
    }
    return items.length ? items.map((item) => `- ${item}`).join("\n") : SIN_DATOS;
  }
  function ensureConciseHandoffPlanes(planes, opts = {}) {
    var _a, _b, _c;
    const maxItems = (_a = opts.maxItems) != null ? _a : 4;
    const maxChars = (_b = opts.maxChars) != null ? _b : 420;
    const clean = (planes != null ? planes : "").trim();
    if (!clean || clean === SIN_DATOS) return concisePlanesFromPlan(opts.plan, maxItems);
    const lines = clean.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return concisePlanesFromPlan(opts.plan, maxItems);
    const dxLines = normalizeColumn((_c = opts.diagnosticos) != null ? _c : "").split(/\r?\n/).map((line) => line.replace(/^[-*]\s*/, "").trim()).filter((line) => line.length >= 8);
    const repeatsDx = lines.some((line) => {
      const text = line.replace(/^[-*]\s*/, "").trim();
      return dxLines.some((dx) => {
        const prefix = dx.slice(0, Math.min(dx.length, 30));
        return prefix.length >= 8 && text.toUpperCase().startsWith(prefix.toUpperCase());
      });
    });
    const tooLongLine = lines.some((line) => line.replace(/^[-*]\s*/, "").length > 120);
    if (lines.length > maxItems || clean.length > maxChars || tooLongLine || repeatsDx) {
      return concisePlanesFromPlan(opts.plan, maxItems);
    }
    return lines.map((line) => /^[-*]\s+/.test(line) ? line : `- ${line}`).join("\n");
  }
  function buildDonePendingHandoffBlock(pendientes, label = "PENDIENTES REALIZADOS") {
    const done = (pendientes != null ? pendientes : []).filter((item) => {
      var _a;
      return item && item.done && ((_a = item.text) != null ? _a : "").trim();
    }).map((item) => {
      var _a;
      return `- ${normalizeColumn((_a = item.text) != null ? _a : "").replace(/^[-*•]\s+/, "")}`;
    });
    if (!done.length) return "";
    return `- ${label}
${done.join("\n")}`;
  }
  function joinHandoffPlanes(base, block) {
    const cleanBase = (base != null ? base : "").trimEnd();
    const cleanBlock = (block != null ? block : "").trim();
    const hasBase = Boolean(cleanBase) && cleanBase !== SIN_DATOS;
    if (!cleanBlock) return hasBase ? cleanBase : SIN_DATOS;
    return hasBase ? `${cleanBase}
${cleanBlock}` : cleanBlock;
  }
  var WORD_USABLE_WIDTH_MM = 297 - 16;
  var WORD_USABLE_HEIGHT_MM = 210 - 16;
  var DOCX_PAGE_WIDTH_TWIPS = 16838;
  var DOCX_MARGIN_TWIPS = 454;
  var DOCX_TABLE_WIDTH_TWIPS = DOCX_PAGE_WIDTH_TWIPS - DOCX_MARGIN_TWIPS * 2;
  return __toCommonJS(mockupShared_exports);
})();
