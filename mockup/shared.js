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
    columnsEqual: () => columnsEqual,
    concisePlanesFromPlan: () => concisePlanesFromPlan,
    diffColumns: () => diffColumns,
    ensureConciseHandoffPlanes: () => ensureConciseHandoffPlanes,
    estimateCostUsd: () => estimateCostUsd,
    formatUsd: () => formatUsd,
    groundingViolations: () => groundingViolations,
    hasChanges: () => hasChanges,
    joinHandoffPlanes: () => joinHandoffPlanes,
    processingSignature: () => processingSignature,
    pushHistory: () => pushHistory
  });

  // src/core.ts
  var COLUMN_KEYS = ["diagnostico", "evolucion", "plan"];
  function normalizeColumn(text) {
    return text.replace(/\r\n?/g, "\n").trim().toUpperCase();
  }
  function stripAccents(value) {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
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

  // src/history.ts
  var MAX_HISTORY = 20;
  function randomSuffix() {
    return Math.random().toString(36).slice(2, 8);
  }
  function columnsEqual(a, b) {
    return COLUMN_KEYS.every((key) => {
      var _a, _b;
      return ((_a = a[key]) != null ? _a : "") === ((_b = b[key]) != null ? _b : "");
    });
  }
  function createHistoryVersion(columns, origin, at = Date.now()) {
    var _a, _b, _c;
    return {
      id: `v-${at.toString(36)}-${randomSuffix()}`,
      at,
      origin,
      columns: {
        diagnostico: (_a = columns.diagnostico) != null ? _a : "",
        evolucion: (_b = columns.evolucion) != null ? _b : "",
        plan: (_c = columns.plan) != null ? _c : ""
      }
    };
  }
  function pushHistory(history, columns, origin, max = MAX_HISTORY, at = Date.now()) {
    const list = Array.isArray(history) ? history.slice() : [];
    const last = list[list.length - 1];
    if (last && columnsEqual(last.columns, columns)) return list;
    list.push(createHistoryVersion(columns, origin, at));
    if (list.length > max) list.splice(0, list.length - max);
    return list;
  }
  function splitLines(text) {
    if (!text) return [];
    return text.replace(/\r\n?/g, "\n").split("\n");
  }
  function diffLines(prev, next) {
    const a = splitLines(prev);
    const b = splitLines(next);
    const n = a.length;
    const m = b.length;
    if (!n && !m) return [];
    const table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i2 = n - 1; i2 >= 0; i2--) {
      for (let j2 = m - 1; j2 >= 0; j2--) {
        table[i2][j2] = a[i2] === b[j2] ? table[i2 + 1][j2 + 1] + 1 : Math.max(table[i2 + 1][j2], table[i2][j2 + 1]);
      }
    }
    const out = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        out.push({ type: "same", text: a[i] });
        i++;
        j++;
      } else if (table[i + 1][j] >= table[i][j + 1]) {
        out.push({ type: "del", text: a[i] });
        i++;
      } else {
        out.push({ type: "add", text: b[j] });
        j++;
      }
    }
    while (i < n) out.push({ type: "del", text: a[i++] });
    while (j < m) out.push({ type: "add", text: b[j++] });
    return out;
  }
  function diffColumns(prev, next) {
    var _a, _b;
    const result = {};
    for (const key of COLUMN_KEYS) {
      result[key] = diffLines((_a = prev[key]) != null ? _a : "", (_b = next[key]) != null ? _b : "");
    }
    return result;
  }
  function hasChanges(diff) {
    return diff.some((line) => line.type !== "same");
  }

  // src/pricing.ts
  var MODEL_PRICES = {
    "gemini-2.5-flash": { input: 0.3, output: 2.5 },
    "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
    "gemini-2.5-pro": { input: 1.25, output: 10 },
    "gemini-2.0-flash": { input: 0.1, output: 0.4 },
    "gpt-4o": { input: 2.5, output: 10 },
    "gpt-4o-mini": { input: 0.15, output: 0.6 },
    "gpt-4.1": { input: 2, output: 8 },
    "gpt-4.1-mini": { input: 0.4, output: 1.6 },
    "gpt-4.1-nano": { input: 0.1, output: 0.4 },
    o3: { input: 2, output: 8 },
    "o4-mini": { input: 1.1, output: 4.4 }
  };
  var LOCAL_MODEL_PATTERN = /^(medgemma|meditron|llama|biomistral|marmoka|qwen|mistral|gemma)/i;
  function normalizeModelId(model) {
    return model.trim().replace(/^[a-z0-9_-]+\//i, "");
  }
  function priceForModel(model) {
    const id = normalizeModelId(model);
    if (!id) return null;
    if (MODEL_PRICES[id]) return MODEL_PRICES[id];
    const key = Object.keys(MODEL_PRICES).filter((name) => id.startsWith(name)).sort((a, b) => b.length - a.length)[0];
    if (key) return MODEL_PRICES[key];
    return null;
  }
  function isLocalModel(model, baseUrl = "") {
    if (/:11434(?:\/|$)/i.test(baseUrl) || /localhost|127\.0\.0\.1/i.test(baseUrl)) return true;
    return LOCAL_MODEL_PATTERN.test(normalizeModelId(model));
  }
  function estimateCostUsd(model, inputTokens, outputTokens, baseUrl = "", customPrices) {
    var _a;
    if (isLocalModel(model, baseUrl)) return 0;
    const normalized = normalizeModelId(model);
    const custom = (_a = customPrices == null ? void 0 : customPrices[model]) != null ? _a : customPrices == null ? void 0 : customPrices[normalized];
    const price = custom != null ? custom : priceForModel(model);
    if (!price) return null;
    const input = Math.max(0, inputTokens) * (price.input / 1e6);
    const output = Math.max(0, outputTokens) * (price.output / 1e6);
    return input + output;
  }
  function formatUsd(value) {
    if (value === 0) return "US$ 0.00";
    if (value < 1) return `US$ ${value.toFixed(4)}`;
    return `US$ ${value.toFixed(2)}`;
  }

  // src/templates.ts
  var DEFAULT_STUDY_RULES = [
    {
      system: "INFECCIOSO",
      pattern: "\\b(CULTIVO|UROCULTIVO|HEMOCULTIVO|PCR|PROCALCITONINA|SEROLOGIA|ANTIGENURIA|ANTIBIOGRAMA|HISOPADO|TEST RAPIDO)\\b"
    },
    {
      system: "HEMATOL\xD3GICO",
      pattern: "\\b(HEMOGRAMA|COAGULACION|TP|KPTT|INR|FERRITINA|HEMOGLOBINA|PLAQUETAS|LEUCOCITOS|HEMATOCRITO|FROTIS|RETICULOCITOS)\\b"
    },
    {
      system: "METAB\xD3LICO",
      pattern: "\\b(GLUCEMIA|GLICEMIA|HBA1C|HEMOGLOBINA GLICOSILADA|PERFIL LIPIDICO|COLESTEROL|LDL|HDL|TRIGLICERIDOS|TSH|T4|T3|TIROIDEA|TIROIDES)\\b"
    },
    {
      system: "RENAL",
      pattern: "\\b(CREATININA|UREA|IONOGRAMA|SODIO|POTASIO|CLORO|SEDIMENTO URINARIO|CLEARANCE|FILTRADO GLOMERULAR|EGF)\\b"
    },
    {
      system: "ABDOMEN",
      pattern: "\\b(HEPATOGRAMA|GOT|GPT|TGO|TGP|BILIRRUBINA|FOSFATASA ALCALINA|ECOGRAFIA ABDOMINAL|ECO ABDOMINAL|TAC (DE )?ABDOMEN|RX (DE )?ABDOMEN|RADIOLOGIA (DE )?ABDOMEN|FUNCION HEPATICA|PERFIL HEPATICO)\\b"
    },
    {
      system: "HEMODIN\xC1MICO",
      pattern: "\\b(TROPONINA|ECG|ELECTROCARDIOGRAMA|ECOCARDIOGRAMA|ECO CARDIOGRAMA|CATETERISMO|HEMODINAMIA|CORONARIOGRAFIA|CINECORONARIOGRAFIA|STENT|BNP|NT-PROBNP|HOLTER|ERGOMETRIA|ECO DOPPLER)\\b"
    },
    {
      system: "RESPIRATORIO",
      pattern: "\\b(GASOMETRIA|SATURACION|SAT O2|RX (DE )?TORAX|RADIOLOGIA (DE )?TORAX|TAC (DE )?TORAX|TAC TORACICO|ESPIROMETRIA|TORAX|PLEUROCENTESIS)\\b"
    },
    {
      system: "NEUROL\xD3GICO",
      pattern: "\\b(TAC (DE )?(CEREBRO|ENCEFALO|ENCEFALICA|CRANEO)|RMN|RESONANCIA|EEG|ELECTROENCEFALOGRAMA|PUNCION LUMBAR|LIQUIDO CEFALORRAQUIDEO)\\b"
    },
    {
      system: "QUIR\xDARGICO",
      pattern: "\\b(ANATOMIA PATOLOGICA|BIOPSIA|CURACION|DRENAJE)\\b"
    }
  ];
  var MARTIN_STUDY_RULES = [
    {
      system: "INFECCIOSO",
      pattern: "\\b(CULTIVO|UROCULTIVO|HEMOCULTIVO|PCR|PROCALCITONINA|SEROLOGIA|ANTIGENURIA|ANTIBIOGRAMA|HISOPADO|TEST RAPIDO|LEUCOCITOS|NEUTROFILOS|LINFOCITOS)\\b"
    },
    {
      system: "HEMATOL\xD3GICO",
      pattern: "\\b(HEMOGRAMA|COAGULACION|TP|KPTT|INR|FERRITINA|HEMOGLOBINA|PLAQUETAS|HEMATOCRITO|FROTIS|RETICULOCITOS)\\b"
    },
    ...DEFAULT_STUDY_RULES.filter(
      (rule) => !["INFECCIOSO", "HEMATOL\xD3GICO"].includes(rule.system)
    )
  ];
  var CLASICA_TEMPLATE = {
    id: "clasica",
    name: "Cl\xEDnica M\xE9dica \u2014 Cl\xE1sica",
    specialty: "Cl\xEDnica M\xE9dica",
    description: "Los 9 sistemas originales del plugin, con el enrutamiento de estudios est\xE1ndar.",
    builtin: true,
    source: "builtin",
    omitEmpty: false,
    uppercase: true,
    systems: [
      "NEUROL\xD3GICO",
      "HEMODIN\xC1MICO",
      "RESPIRATORIO",
      "INFECCIOSO",
      "RENAL",
      "HEMATOL\xD3GICO",
      "METAB\xD3LICO",
      "ABDOMEN",
      "QUIR\xDARGICO"
    ].map((name) => ({ name, guide: "" })),
    instructions: []
  };

  // src/guardians.ts
  var STOPWORDS = new Set(
    "CON,DEL,ENTRE,SOBRE,PARA,SIN,POR,LOS,LAS,UNA,UNO,QUE,COMO,SUS,ESA,ESE,EN,LA,EL,DE,Y,E,O,A,AL,SE,SU,UN".split(
      ","
    )
  );
  function norm(text) {
    return stripAccents(text.toUpperCase()).replace(/\s+/g, " ").trim();
  }
  function wordsOf(normalized) {
    return normalized.split(/[^A-Z0-9]+/).filter(Boolean);
  }
  function validYmd(day, month, year) {
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    if (year === void 0) return true;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }
  function extractDates(text) {
    const results = [];
    const re = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g;
    let match;
    while ((match = re.exec(text)) !== null) {
      const start = match.index;
      const before = start > 0 ? text[start - 1] : "";
      const end = start + match[0].length;
      const after = end < text.length ? text[end] : "";
      if (/[\d/]/.test(before) || /[\d/]/.test(after)) continue;
      const day = Number.parseInt(match[1], 10);
      const month = Number.parseInt(match[2], 10);
      let year;
      if (match[3]) {
        const parsed = Number.parseInt(match[3], 10);
        year = match[3].length === 2 ? 2e3 + parsed : parsed;
      }
      if (!validYmd(day, month, year)) continue;
      results.push({ raw: match[0], day, month, year, index: start });
    }
    return results;
  }
  var ANTIBIOTIC_TERMS = "ANTIBIOTICO,ATB,CEFALOSPORINA,CEFTRIAXONA,CEFOTAXIMA,CEFTAZIDIMA,CEFEPIMA,CEFUROXIMA,CEFAZOLINA,CEFADROXILO,CEFIXIMA,CEFPODOXIMA,AMOXICILINA,AMPICILINA,PIPERACILINA,TAZOBACTAM,PENICILINA,BENCILPENICILINA,BENZATINA,MEROPENEM,IMIPENEM,ERTAPENEM,AZTREONAM,VANCOMICINA,TEICOPLANINA,LINEZOLID,DAPTOMICINA,AZITROMICINA,CLARITROMICINA,ERITROMICINA,ESPIRAMICINA,MACROLIDO,LEVOFLOXACINA,CIPROFLOXACINA,MOXIFLOXACINO,NORFLOXACINA,METRONIDAZOL,ORNIDAZOL,CLINDAMICINA,GENTAMICINA,AMIKACINA,TOBRAMICINA,TRIMETOPRIMA,SULFAMETOXAZOL,COTRIMOXAZOL,NITROFURANTOINA,FOSFOMICINA,COLISTIN,COLISTINA,TIGECICLINA,DOXICICLINA,MINOCICLINA,TETRACICLINA,RIFAMPICINA,ISONIAZIDA,ETAMBUTOL,PIRAZINAMIDA,CLORANFENICOL,SULFASALAZINA,DAPSONA".split(",");
  var ANTIBIOTIC_PATTERNS = ANTIBIOTIC_TERMS.map((term) => new RegExp(`\\b${term}\\b`));
  var DAY_LINE_RE = /^-\s*D[IÍ]A\s+\d+/i;
  function compileStudyRules(rules) {
    const compiled = [];
    for (const rule of rules) {
      try {
        compiled.push({ system: rule.system, pattern: new RegExp(rule.pattern) });
      } catch (e) {
      }
    }
    return compiled;
  }
  var DEFAULT_COMPILED_RULES = compileStudyRules(DEFAULT_STUDY_RULES);
  var DRUG_TERMS = "ENOXAPARINA,HEPARINA,CLOPIDOGREL,ATORVASTATINA,ROSUVASTATINA,SIMVASTATINA,ASPIRINA,ACETILSALICILICO,CEFALOSPORINA,CEFTRIAXONA,CEFOTAXIMA,CEFTAZIDIMA,CEFEPIMA,CEFUROXIMA,CEFAZOLINA,CEFIXIMA,AMOXICILINA,AMPICILINA,PIPERACILINA,TAZOBACTAM,PENICILINA,BENCILPENICILINA,MEROPENEM,IMIPENEM,ERTAPENEM,VANCOMICINA,TEICOPLANINA,LINEZOLID,DAPTOMICINA,AZITROMICINA,CLARITROMICINA,ERITROMICINA,MACROLIDO,LEVOFLOXACINA,CIPROFLOXACINA,MOXIFLOXACINO,NORFLOXACINA,METRONIDAZOL,ORNIDAZOL,CLINDAMICINA,GENTAMICINA,AMIKACINA,TOBRAMICINA,TRIMETOPRIMA,SULFAMETOXAZOL,COTRIMOXAZOL,NITROFURANTOINA,FOSFOMICINA,COLISTIN,TIGECICLINA,DOXICICLINA,MINOCICLINA,TETRACICLINA,RIFAMPICINA,ISONIAZIDA,ETAMBUTOL,PIRAZINAMIDA,PREDNISONA,METILPREDNISOLONA,DEXAMETASONA,HIDROCORTISONA,SALBUTAMOL,IPRATROPIO,BUDESONIDA,FUROSEMIDA,ESPIRONOLACTONA,HIDROCLOROTIAZIDA,ENALAPRIL,LOSARTAN,AMLODIPINA,BISOPROLOL,CARVEDILOL,METOPROLOL,ATENOLOL,PROPRANOLOL,DIGOXINA,AMIODARONA,INSULINA,METFORMINA,OMEPRAZOL,PANTOPRAZOL,WARFARINA,RIVAROXABAN,APIXABAN,DABIGATRAN,PARACETAMOL,IBUPROFENO,DIPIRONA,MORFINA,TRAMADOL,ONDANSETRON,MIDAZOLAM,FENTANILO,PROPOFOL,NORADRENALINA,ADRENALINA,DOPAMINA,DOBUTAMINA,VASOPRESINA,MANITOL,LEVOTIROXINA,ALOPURINOL,COLCHICINA,METOTREXATO".split(",");
  var DRUG_SET = new Set(DRUG_TERMS);
  function levenshtein(a, b, max = 2) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const prev = new Array(b.length + 1);
    const curr = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      curr[0] = i;
      let rowMin = curr[0];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        rowMin = Math.min(rowMin, curr[j]);
      }
      if (rowMin > max) return max + 1;
      for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
    }
    return prev[b.length];
  }
  function nearestDrug(word) {
    if (DRUG_SET.has(word)) return word;
    if (word.length < 6) return void 0;
    let best;
    for (const term of DRUG_SET) {
      if (Math.abs(term.length - word.length) > 2) continue;
      const dist = levenshtein(word, term, 2);
      if (dist <= 2 && (!best || dist < best.dist)) best = { term, dist };
    }
    return best == null ? void 0 : best.term;
  }
  function canonicalNumber(token) {
    return token.replace(/[.,]/g, "");
  }
  function stripDates(text) {
    return text.replace(
      /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g,
      (whole, d, m, y) => {
        const day = Number.parseInt(d, 10);
        const month = Number.parseInt(m, 10);
        const year = y ? Number.parseInt(y, 10) : void 0;
        return validYmd(day, month, year) ? " " : whole;
      }
    );
  }
  function extractNumbers(text) {
    const cleaned = stripDates(text);
    const re = /\d+(?:[.,]\d+)*/g;
    const out = [];
    let match;
    while ((match = re.exec(cleaned)) !== null) {
      out.push({ token: match[0], canonical: canonicalNumber(match[0]) });
    }
    return out;
  }
  function stripDayHeader(text) {
    const lines = text.split(/\r?\n/);
    let index = 0;
    while (index < lines.length && (!lines[index].trim() || DAY_LINE_RE.test(lines[index].trim()))) {
      index++;
    }
    return lines.slice(index).join("\n");
  }
  function dateKey(d) {
    return `${d.day}/${d.month}`;
  }
  function lineAt(text, index) {
    const start = text.lastIndexOf("\n", index) + 1;
    const endIdx = text.indexOf("\n", index);
    const line = text.slice(start, endIdx === -1 ? text.length : endIdx).trim();
    return line.length > 120 ? `${line.slice(0, 117)}\u2026` : line;
  }
  function significantWords(text) {
    return wordsOf(norm(text)).filter((word) => word.length > 2 && !STOPWORDS.has(word));
  }
  function isWordGrounded(word, sourceWords, sourceNormalized) {
    if (sourceWords.has(word)) return true;
    if (word.length >= 5) {
      const head = word.slice(0, 5);
      if (sourceNormalized.includes(head) || sourceNormalized.includes(word)) return true;
    }
    return false;
  }
  function isDiagnosisGrounded(item, source) {
    const sourceNormalized = norm(source);
    const sourceWords = new Set(wordsOf(sourceNormalized));
    const significant = significantWords(item);
    if (!significant.length) return true;
    const acronym = significant.map((word) => word[0]).join("");
    if (acronym.length >= 3 && sourceWords.has(acronym)) return true;
    const grounded = significant.filter(
      (word) => isWordGrounded(word, sourceWords, sourceNormalized)
    ).length;
    return grounded >= Math.max(1, Math.ceil(significant.length * 0.5));
  }
  function wordGroundedInSource(word, sourceWords) {
    if (sourceWords.includes(word)) return true;
    if (word.length < 5) return false;
    for (const sw of sourceWords) {
      if (Math.abs(sw.length - word.length) > 3) continue;
      if (levenshtein(word, sw, 2) <= 2) return true;
    }
    return false;
  }
  function groundingViolations(columns, source, hasImages = false) {
    var _a;
    if (hasImages) return [];
    const violations = [];
    const seen = /* @__PURE__ */ new Set();
    const push = (item) => {
      const key = `${item.kind}|${item.column}|${item.token}`;
      if (seen.has(key)) return;
      seen.add(key);
      violations.push(item);
    };
    const sourceNormalized = norm(source);
    const sourceWords = new Set(wordsOf(sourceNormalized));
    const sourceNumbers = new Set(extractNumbers(source).map((n) => n.canonical));
    const sourceDates = new Set(extractDates(source).map((d) => dateKey(d)));
    const sourceWordList = Array.from(sourceWords);
    for (const key of COLUMN_KEYS) {
      const text = key === "evolucion" ? stripDayHeader(columns[key]) : columns[key];
      for (const num of extractNumbers(text)) {
        if (!sourceNumbers.has(num.canonical)) {
          const idx = text.indexOf(num.token);
          push({
            kind: "number",
            column: key,
            token: num.token,
            context: lineAt(text, idx < 0 ? 0 : idx)
          });
        }
      }
      for (const date of extractDates(text)) {
        if (!sourceDates.has(dateKey(date))) {
          push({
            kind: "date",
            column: key,
            token: date.raw,
            context: lineAt(text, date.index)
          });
        }
      }
      const words = (_a = text.match(/[A-ZÁÉÍÓÚÜÑa-záéíóúüñ]{6,}/g)) != null ? _a : [];
      for (const rawWord of words) {
        const word = stripAccents(rawWord.toUpperCase());
        if (!nearestDrug(word)) continue;
        if (wordGroundedInSource(word, sourceWordList)) continue;
        push({
          kind: "medication",
          column: key,
          token: word,
          context: lineAt(text, Math.max(0, text.indexOf(rawWord)))
        });
      }
    }
    const dx = columns.diagnostico.toUpperCase();
    for (const line of dx.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("- ")) continue;
      const item = trimmed.slice(2).trim();
      if (!item || item.includes("SIN DIAGN\xD3STICOS REGISTRADOS")) continue;
      if (!isDiagnosisGrounded(item, source)) {
        push({ kind: "diagnosis", column: "diagnostico", token: item, context: trimmed });
      }
    }
    return violations;
  }
  return __toCommonJS(mockupShared_exports);
})();
