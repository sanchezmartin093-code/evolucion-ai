(function () {
  var LIMITS = {
    diagnostico: { limit: 500, unit: "chars", enabled: true },
    evolucion: { limit: 2500, unit: "chars", enabled: true },
    plan: { limit: 1000, unit: "chars", enabled: true }
  };
  var DEFAULT_LIMITS = {
    diagnostico: { limit: 500, unit: "chars", enabled: true },
    evolucion: { limit: 2500, unit: "chars", enabled: true },
    plan: { limit: 1000, unit: "chars", enabled: true }
  };
  function activeLimit(key) {
    var cfg = LIMITS[key];
    if (!cfg || cfg.enabled === false) return 0;
    return cfg.limit > 0 ? cfg.limit : 0;
  }
  var KEYS = ["diagnostico", "evolucion", "plan"];
  var TITLES = { diagnostico: T("Diagnóstico"), evolucion: T("Evolución"), plan: "Plan" };

  var INPUT = "16/12: TAC control muestra mejoría del infiltrado. Continúa cefalosporina de 3ra + macrólido. Pasa a sala.\n" +
    "11/12 guardia: ingreso x dolor torácico opresivo. Se interna en observación.\n" +
    "15/12: lúcido, Glasgow 15/15, eupneico en aire ambiente. TA 118/65 FC 72. Diuresis 1.2 ml/kg/h. Eco: FEVI 45%, hipoquinesia anteroseptal. Lab: troponina I 0.8 (13/12) y 0.2 ng/ml (15/12); Hb 12.8; plaquetas 210k; leucocitos 12.400; PCR 85. Cr 1.1, urea 38, ionograma normal. Se suspende heparina → enoxaparina. Hemocultivos x2 sin desarrollo.\n" +
    "12/12 guardia: ECG supradesnivel ST V1-V4. Troponina I 2.3 ng/ml. Código infarto. TAC tórax: infiltrado LID. Carga de antiagregados, heparina, atorvastatina 80 mg.\n" +
    "14/12 UTI: afebril, TA 120/70, FC 78, sin vasoactivos. K 4.2, Cr 1.1.\n" +
    "12/12 23:10 hemodinamia: lesión crítica DA, stent, sin complicaciones.\n" +
    "13/12: mejoría del dolor, sin disnea. Crepitantes en base derecha. Abdomen blando. Herida femoral sin hematoma. Clopidogrel 75 mg.";

  var DX = "- INFARTO AGUDO DE MIOCARDIO CON SUPRADESNIVEL DEL ST ANTERIOR, REVASCULARIZADO CON STENT EN DESCENDENTE ANTERIOR (12/12)\n" +
    "- NEUMONÍA EN LÓBULO INFERIOR DERECHO";

  var LONG_EVO = [
    "- DÍA 6 DE INTERNACIÓN / DÍA 5 DE ANTIBIÓTICO.",
    "- NEUROLÓGICO: SIN CAMBIOS. G15/15, LÚCIDO, SIN FOCALIDAD MOTORA NI SENSITIVA EN CADA CONTROL (12/12, 13/12, 14/12, 15/12, 16/12). SIN CEFALEA NI NÁUSEAS. LENGUAJE CONSERVADO. PUPILAS SIMÉTRICAS REACTIVAS. FUERZA Y SENSIBILIDAD CONSERVADAS EN LOS CUATRO MIEMBROS. SIN SIGNOS MENÍNGEOS.",
    "- HEMODINÁMICO: TROPONINA EN DESCENSO (0,2 NG/ML, 15/12); ESTABLE, SIN VASOACTIVOS, NORMOTENSO (TA 120/70, FC 78, 14/12; TA 118/65, FC 72, 15/12). RITMO SINUSAL SIN ARRITMIAS AL MONITOREO. DIURESIS 1,2 ML/KG/H. EXTREMIDADES SIN EDEMA. PULSOS PERIFÉRICOS PRESENTES Y SIMÉTRICOS. LLENADO CAPILAR < 2 SEGUNDOS.",
    "  * CATETERISMO 12/12: LESIÓN CRÍTICA DE DESCENDENTE ANTERIOR; STENT; SIN COMPLICACIONES.",
    "  * ECOCARDIOGRAMA 15/12: FEVI 45%, HIPOQUINESIA ANTEROSEPTAL, SIN DERRAME.",
    "  * TROPONINA I: 2,3 (12/12) → 0,8 (13/12) → 0,2 NG/ML (15/12).",
    "  * ECG 12/12: SUPRADESNIVEL ST V1-V4. ECG 13/12: DESAPARICIÓN DEL SUPRADESNIVEL, SIN ARRITMIAS.",
    "- RESPIRATORIO: MEJORÍA DEL INFILTRADO EN TAC CONTROL 16/12; EUPNEICO EN AIRE AMBIENTE, SIN DISNEA (13/12, 15/12); MV CONSERVADO CON CREPITANTES EN BASE DERECHA (13/12) QUE DISMINUYEN (15/12); SAT O2 96% AL AIRE AMBIENTE (15/12). NO REQUIERE OXIGENOTERAPIA. TOS ESCASA, EXPECTORACIÓN MUCOIDE ESCASA. NO SE AUSCULTAN SIBILANCIAS.",
    "  * TAC TÓRAX 12/12: INFILTRADO EN LÓBULO INFERIOR DERECHO.",
    "  * TAC TÓRAX CONTROL 16/12: MEJORÍA DEL INFILTRADO.",
    "  * RADIOGRAFÍA DE TÓRAX 14/12: OPACIDAD EN BASE DERECHA.",
    "- INFECCIOSO: SIN CAMBIOS. AFEBRIL (14/12, 15/12, 16/12); HEMOCULTIVOS X2 SIN DESARROLLO A LAS 48 H; PCR 85 (15/12); UROCULTIVO PENDIENTE. SIN ESCALOFRÍOS. SIN FIEBRE DURANTE LA INTERNACIÓN. CULTIVO DE EXPECTORACIÓN PENDIENTE. SIN DRENAJE DE COLECCIONES.",
    "- RENAL: SIN CAMBIOS. CR 1,1 (15/12); UREA 38 (15/12); IONOGRAMA NORMAL (15/12). DIURESIS CONSERVADA 1,2 ML/KG/H. SIN ALTERACIÓN DEL SEDIMENTO. SIN EDEMAS. BALANCE HÍDRICO EQUILIBRADO.",
    "- HEMATOLÓGICO: SIN CAMBIOS. HB 12,8 (15/12); PLAQUETAS 210.000 (15/12); LEUCOCITOS 12.400 (15/12); HEMATOCRITO 38% (15/12). SIN SANGRADO ACTIVO NI EQUIMOSIS. SIN TRANSFUSIONES DURANTE LA INTERNACIÓN.",
    "  * HEMOGRAMA 12/12: HB 13,1; PLAQUETAS 220.000; LEUCOCITOS 9.800.",
    "  * HEMOGRAMA 15/12: HB 12,8; PLAQUETAS 210.000; LEUCOCITOS 12.400; HTO 38%.",
    "  * COAGULACIÓN 12/12: TP 12,5 S; KPTT 32 S; INR 1,0.",
    "- METABÓLICO: SIN CAMBIOS. GLUCEMIA 110 MG/DL (15/12); K 4,2 (14/12). RESTO DEL IONOGRAMA NORMAL. SIN REQUERIMIENTO DE INSULINA.",
    "  * PERFIL LIPÍDICO 15/12: COLESTEROL TOTAL 190 MG/DL, LDL 120 MG/DL, HDL 40 MG/DL.",
    "  * FUNCIÓN TIROIDEA 15/12: TSH 2,1 UI/ML (NORMAL).",
    "- ABDOMEN: SIN CAMBIOS. BLANDO, INDOLORO, SIN DEFENSA (13/12, 15/12). RHA PRESENTES. SIN HEPATOESPLENOMEGALIA. TRÁNSITO INTESTINAL CONSERVADO.",
    "- QUIRÚRGICO: SIN CAMBIOS. HERIDA FEMORAL POR CATETERISMO SIN HEMATOMA NI SANGRADO (13/12). PUNCIONES ARTERIALES SIN COMPLICACIONES. SE REALIZA CURACIÓN DE HERIDA SIN NOVEDAD."
  ].join("\n");

  var SHORT_EVO = [
    "- DÍA 6 DE INTERNACIÓN / DÍA 5 DE ANTIBIÓTICO.",
    "- NEUROLÓGICO: SIN CAMBIOS. G15/15, LÚCIDO, SIN FOCALIDAD. LENGUAJE CONSERVADO.",
    "- HEMODINÁMICO: TROPONINA EN DESCENSO (0,2 NG/ML, 15/12); ESTABLE, SIN VASOACTIVOS, NORMOTENSO (TA 118/65, FC 72, 15/12); DIURESIS 1,2 ML/KG/H.",
    "  * CATETERISMO 12/12: LESIÓN CRÍTICA DE DA; STENT; SIN COMPLICACIONES.",
    "  * ECOCARDIOGRAMA 15/12: FEVI 45%, HIPOQUINESIA ANTEROSEPTAL, SIN DERRAME.",
    "  * TROPONINA I: 2,3 (12/12) → 0,8 (13/12) → 0,2 NG/ML (15/12).",
    "- RESPIRATORIO: MEJORÍA DEL INFILTRADO (TAC 16/12); EUPNEICO AL AIRE AMBIENTE; CREPITANTES EN BASE DERECHA; SAT O2 96%.",
    "  * TAC TÓRAX 12/12: INFILTRADO EN LÓBULO INFERIOR DERECHO. CONTROL 16/12: MEJORÍA.",
    "- INFECCIOSO: SIN CAMBIOS. AFEBRIL; HEMOCULTIVOS X2 SIN DESARROLLO; PCR 85; UROCULTIVO PENDIENTE.",
    "- RENAL: SIN CAMBIOS. CR 1,1; UREA 38; IONOGRAMA NORMAL.",
    "- HEMATOLÓGICO: SIN CAMBIOS. HB 12,8; PLAQUETAS 210.000; LEUCOCITOS 12.400.",
    "  * HEMOGRAMA 12/12: HB 13,1; LEUCOCITOS 9.800. COAGULACIÓN 12/12: TP 12,5 S; KPTT 32 S; INR 1,0.",
    "- METABÓLICO: SIN CAMBIOS. GLUCEMIA 110 MG/DL; K 4,2.",
    "  * PERFIL LIPÍDICO 15/12: LDL 120; HDL 40. TSH 2,1 (NORMAL).",
    "- ABDOMEN: SIN CAMBIOS. BLANDO, INDOLORO.",
    "- QUIRÚRGICO: SIN CAMBIOS. HERIDA FEMORAL POR CATETERISMO SIN HEMATOMA."
  ].join("\n");

  var PLAN = "- ANTIAGREGACIÓN DUAL\n" +
    "- ATORVASTATINA 80 MG\n" +
    "- CEFALOSPORINA + MACRÓLIDO\n" +
    "- PASA A SALA";
  var LEGACY_PLAN = "- INFARTO AGUDO DE MIOCARDIO CON SUPRADESNIVEL DEL ST ANTERIOR: STENT EN DESCENDENTE ANTERIOR (12/12); ANTIAGREGACIÓN DUAL (CARGA + CLOPIDOGREL 75 MG); ATORVASTATINA 80 MG; HEPARINA SUSPENDIDA Y CAMBIO A ENOXAPARINA (15/12).\n" +
    "- NEUMONÍA EN LÓBULO INFERIOR DERECHO: CEFALOSPORINA DE 3RA GENERACIÓN + MACRÓLIDO; TAC CONTROL 16/12 CON MEJORÍA; PASA A SALA (16/12).";

  var CAMA2_INPUT = "16/12: afebril 48 h, se suspende noradrenalina. TA 110/65. Se retira drenaje abdominal, débito seroso escaso. Leucocitos 11.200. Continúa piperacilina-tazobactam.\n" +
    "14/12 postop: colectomía por peritonitis. Ingreso a UTI. Noradrenalina 0,05 mcg/kg/min. TA 95/60.\n" +
    "15/12: eco FEVI 55%. PCR 60. Cr 1,3. Diuresis 280 ml/h. Hemo 16/12: Hb 10,9, leucocitos 11.200, plaquetas 180.000.";
  var CAMA2_DX = "- SEPSIS DE ORIGEN ABDOMINAL\n- POSTOPERATORIO DE COLECTOMÍA (14/12)";
  var CAMA2_EVO = [
    "- DÍA 4 DE INTERNACIÓN / DÍA 4 DE ANTIBIÓTICO.",
    "- NEUROLÓGICO: SIN CAMBIOS. LÚCIDO, G15/15, SIN FOCALIDAD.",
    "- HEMODINÁMICO: VASOACTIVO SUSPENDIDO (16/12); TA 110/65, FC 88. DIURESIS 0,8 ML/KG/H.",
    "  * ECOCARDIOGRAMA 15/12: FEVI 55%, SIN DERRAME.",
    "- RESPIRATORIO: EUPNEICO AL AIRE AMBIENTE; SAT O2 95%.",
    "  * RX TÓRAX 16/12: SIN INFILTRADOS.",
    "- INFECCIOSO: AFEBRIL 48 H; LEUCOCITOS EN DESCENSO (11.200, 16/12); PCR 60 (15/12); HEMOCULTIVOS PENDIENTES.",
    "- RENAL: CR 1,3; UREA 52.",
    "- HEMATOLÓGICO: SIN CAMBIOS. HB 10,9; PLAQUETAS 180.000.",
    "  * HEMOGRAMA 16/12: HB 10,9; LEUCOCITOS 11.200; PLAQUETAS 180.000.",
    "- METABÓLICO: GLUCEMIA 145 MG/DL; K 3,8.",
    "- ABDOMEN: DOLOR EN DESCENSO; HERIDA QUIRÚRGICA SIN SECRECIÓN (16/12).",
    "- QUIRÚRGICO: DRENAJE ABDOMINAL SEROSO ESCASO; SE RETIRA (16/12)."
  ].join("\n");
  var CAMA2_PLAN = "- PIPERACILINA-TAZOBACTAM\n" +
    "- CONTROL DE FOCO\n" +
    "- CUIDADO DE HERIDA";
  var LEGACY_CAMA2_PLAN = "- SEPSIS DE ORIGEN ABDOMINAL: PIPERACILINA-TAZOBACTAM; VASOACTIVO SUSPENDIDO (16/12); CONTROL DE FOCO.\n" +
    "- POSTOPERATORIO DE COLECTOMÍA: CUIDADO DE HERIDA; RETIRO DE DRENAJE (16/12); TOLERA DIETA LÍQUIDA.";

  var CAMA3_INPUT = "16/12: menos disnea. Sat 93% con O2 2 lpm. Sibilancias esparsas. Afebril.\n" +
    "15/12 ingreso: EPOC reagudizado. Rx hiperinsuflación sin condensación. Leucocitos 9.800, PCR 25. Se inicia ceftriaxona + claritromicina y prednisona 40 mg.\n" +
    "Antecedente: EPOC severo. Hb 13,5, plaquetas 250k, Cr 0,9. Sin cirugías previas.";
  var CAMA3_DX = "- EPOC REAGUDIZADO (AGUDIZACIÓN INFECCIOSA)";
  var CAMA3_EVO = [
    "- DÍA 2 DE INTERNACIÓN / DÍA 2 DE ANTIBIÓTICO.",
    "- NEUROLÓGICO: SIN CAMBIOS. LÚCIDO, G15/15.",
    "- HEMODINÁMICO: TA 130/75, FC 90. SIN VASOACTIVOS.",
    "- RESPIRATORIO: DISMINUCIÓN DE DISNEA (16/12); SIBILANCIAS ESPARSAS; SAT O2 93% CON O2 2 L/PM.",
    "  * RX TÓRAX 15/12: HIPERINSUFLACIÓN, SIN CONDENSACIÓN.",
    "- INFECCIOSO: AFEBRIL; LEUCOCITOS 9.800; PCR 25.",
    "- RENAL: SIN CAMBIOS. CR 0,9; IONOGRAMA NORMAL.",
    "- HEMATOLÓGICO: HB 13,5; PLAQUETAS 250.000.",
    "- METABÓLICO: GLUCEMIA 105 MG/DL.",
    "- ABDOMEN: SIN CAMBIOS. BLANDO, INDOLORO.",
    "- QUIRÚRGICO: SIN CIRUGÍAS PREVIAS."
  ].join("\n");
  var CAMA3_PLAN = "- CEFTRIAXONA + CLARITROMICINA\n" +
    "- PREDNISONA 40 MG\n" +
    "- SALBUTAMOL + IPRATROPIO A DEMANDA\n" +
    "- O2 2 L/PM\n" +
    "- VACUNA ANTIGRIPAL PENDIENTE\n" +
    "- CONSULTA NEUMONOLOGÍA AL ALTA";

  var BEDS = [
    {
      name: "C1",
      patient: "PÉREZ, JUAN — CLÍNICA MÉDICA",
      input: INPUT,
      fresh: { diagnostico: DX, evolucion: LONG_EVO, plan: PLAN },
      legacyPlan: LEGACY_PLAN,
      evoShort: SHORT_EVO,
      saved: "Evoluciones/26-12-30 PÉREZ, JUAN.md"
    },
    {
      name: "C2",
      patient: "GÓMEZ, ANA — AISLAMIENTO",
      input: CAMA2_INPUT,
      fresh: { diagnostico: CAMA2_DX, evolucion: CAMA2_EVO, plan: CAMA2_PLAN },
      legacyPlan: LEGACY_CAMA2_PLAN,
      saved: "Evoluciones/C2 - Evolución 2026-12-30 10-15.md"
    },
    {
      name: "C3",
      patient: "RODRÍGUEZ, LUIS — SALA COMÚN",
      input: CAMA3_INPUT,
      fresh: { diagnostico: CAMA3_DX, evolucion: CAMA3_EVO, plan: CAMA3_PLAN },
      saved: "Evoluciones/C3 - Evolución 2026-12-30 10-15.md"
    }
  ];

  var NEW_BED_FRESH = {
    diagnostico: "- SIN DIAGNÓSTICOS REGISTRADOS",
    evolucion: "- NEUROLÓGICO: G15/15, LÚCIDO.\n- SIN DATOS REGISTRADOS EN EL RESTO DE LOS SISTEMAS.",
    plan: "- SIN INDICACIONES REGISTRADAS"
  };
  var SHARE_PARAM = /[?&]share=1/.test(location.search);
  var NOKEY_PARAM = /[?&]nokey=1/.test(location.search);
  var canShare = (typeof navigator !== "undefined" && typeof navigator.share === "function") || SHARE_PARAM;

  function $(id) { return document.getElementById(id); }

  function isEditableElement(el) {
    if (!el || typeof el !== "object") return false;
    if (el.isContentEditable) return true;
    var tag = (el.tagName || "").toUpperCase();
    if (tag === "TEXTAREA") return true;
    if (tag === "INPUT") {
      var type = (el.type || "text").toLowerCase();
      return ["button", "submit", "checkbox", "radio", "file", "range", "color", "reset"].indexOf(type) === -1;
    }
    return false;
  }

  function makeCollapseController(opts) {
    opts = opts || {};
    var collapseAfter = opts.collapseAfter !== undefined ? opts.collapseAfter : 32;
    var expandAt = opts.expandAt !== undefined ? opts.expandAt : 16;
    var hysteresis = opts.hysteresis !== undefined ? opts.hysteresis : 8;
    var cooldownMs = opts.cooldownMs !== undefined ? opts.cooldownMs : 160;
    var minScrollable = opts.minScrollable !== undefined ? opts.minScrollable : 40;
    var collapsed = false;
    var lastTop = 0;
    var cooldownUntil = 0;
    return {
      isCollapsed: function () { return collapsed; },
      reset: function () { collapsed = false; lastTop = 0; cooldownUntil = 0; },
      handle: function (top, scrollHeight, clientHeight, now, blocked) {
        var safeTop = Math.max(0, top);
        if (blocked) {
          lastTop = safeTop;
          if (collapsed) { collapsed = false; cooldownUntil = now + cooldownMs; }
          return collapsed;
        }
        if (now < cooldownUntil) { lastTop = safeTop; return collapsed; }
        var scrollable = scrollHeight - clientHeight;
        var delta = safeTop - lastTop;
        if (!collapsed) {
          if (scrollable >= minScrollable && safeTop > collapseAfter && delta > hysteresis) {
            collapsed = true;
            cooldownUntil = now + cooldownMs;
          }
        } else if (delta < -hysteresis || safeTop <= expandAt) {
          collapsed = false;
          cooldownUntil = now + cooldownMs;
        }
        lastTop = safeTop;
        return collapsed;
      }
    };
  }
  function sigOf(input, patient, bed) {
    return window.EvolucionShared.processingSignature(input || "", patient || "", [], bed ? evoExtrasBlock(bed) : "");
  }

  function updateStaleBanner() {
    if (!staleBanner) return;
    var bed = beds[activeBed];
    var hasCols = KEYS.some(function (key) { return (areaOf(key).value || "").trim().length > 0; });
    var stale = Boolean(bed) && hasCols && (bed.processedExtras || "") !== evoExtrasBlock(bed);
    staleBanner.classList.toggle("evolucion-hidden", !stale);
    staleBanner.setAttribute("aria-hidden", stale ? "false" : "true");
    if (staleUpdateBtn) staleUpdateBtn.disabled = busy;
  }

  /* ---------- Recorrida y pendientes hechos dentro de la EVO ---------- */
  function evoExtrasBlock(bed) {
    if (!bed) return "";
    return window.EvolucionShared.buildEvoExtrasBlock({
      recorrida: bed.recorrida,
      pendientes: bed.pendientes,
      includeRecorrida: bed.includeRecorrida,
      includePendientes: bed.includePendientes,
      recorridaLabel: T("RECORRIDA"),
      pendientesLabel: T("PENDIENTES REALIZADOS")
    });
  }

  function appendEvoExtras(base, block) {
    return window.EvolucionShared.appendEvoExtras(base, block);
  }

  var beds = BEDS.map(function (b) {
    var bed = {
      name: b.name,
      patient: b.patient,
      demoInput: b.input,
      demoPatient: b.patient,
      input: b.input,
      fresh: b.fresh,
      evoShort: b.evoShort || "",
      saved: b.saved || "",
      recorrida: "",
      pendientes: [],
      includeRecorrida: true,
      includePendientes: true,
      result: {
        diagnostico: b.fresh.diagnostico,
        evolucion: b.fresh.evolucion,
        plan: window.EvolucionShared.condensePlan(
          window.EvolucionShared.cleanRetrospectivePlan(b.legacyPlan || b.fresh.plan).plan
        )
      },
      processedSig: null,
      history: []
    };
    bed.processedExtras = evoExtrasBlock(bed);
    bed.processedSig = sigOf(bed.input, bed.patient, bed);
    bed.history = window.EvolucionShared.pushHistory(undefined, bed.result, "ia");
    return bed;
  });

  var activeBed = 0;
  var stage = "cargar";
  var resultTab = "evolucion";
  var busy = false;
  var queueRunning = false;
  var stopRequested = false;

  var shell = $("shell");
  var bedsBar = $("bedsBar");
  var bedsTabsEl = $("bedsTabs");
  var menuBtn = $("menuBtn");
  var newDayBtn = $("newDayBtn");
  var advancedMode = false;
  try { advancedMode = localStorage.getItem("evolucion-advanced-mode") === "1"; } catch (e) { advancedMode = false; }
  var inputEl = $("input");
  var patientEl = $("patientInput");
  var recorridaEl = $("recorrida");
  var pendingListEl = $("pendingList");
  var pendingInputEl = $("pendingInput");
  var pendingEmptyEl = $("pendingEmpty");
  var pendingCountEl = $("pendingCount");
  var recorridaToggle = $("recorridaToggle");
  var pendientesToggle = $("pendientesToggle");
  var plainEl = $("plainText");
  var checklistEl = $("checklist");
  var reviewModeBtn = $("reviewModeBtn");
  var historyBtn = $("historyBtn");
  var undoBtn = $("undoBtn");
  var historyPanel = $("historyPanel");
  var onboardingMock = $("onboardingMock");
  var saveChip = $("saveChip");
  var saveChipTimer = null;
  var lastBedTapId = "";
  var lastBedTapAt = 0;
  var reviewMode = false;
  var historyOpen = false;
  var statusEl = $("status");
  var savedEl = $("saved");
  function noteDisplayTitle(path) {
    var base = String(path || "").split(/[\\/]/).pop().replace(/\.md$/i, "").trim();
    var cleaned = base
      .replace(/^\d{2}-\d{2}-\d{2}\s+/, "")
      .replace(/\s+-\s+Evolución\s+\d{4}-\d{2}-\d{2}.*$/i, "")
      .trim();
    return cleaned || base;
  }
  function updatePlainNoteLink() {
    var bed = beds[activeBed];
    var link = $("plainNoteLink");
    if (savedEl) savedEl.style.display = "none";
    if (!link) return;
    var path = bed && bed.saved;
    if (!path) {
      link.textContent = "";
      link.removeAttribute("data-path");
      link.classList.add("evolucion-hidden");
      return;
    }
    link.textContent = noteDisplayTitle(path);
    link.setAttribute("data-path", path);
    link.title = T("Abrir nota en el vault");
    link.classList.remove("evolucion-hidden");
  }
  var staleBanner = $("staleBanner");
  var staleUpdateBtn = $("staleUpdateBtn");
  var savedLinkEl = $("savedLink");
  var toastEl = $("toast");
  var processBtn = $("processBtn");
  var processAllBtn = $("processAllBtn");
  var shortenBtn = $("shortenBtn");
  var limitsBtn = $("limitsBtn");
  var limitsPanel = $("limitsPanel");
  var limitsReset = $("limitsReset");
  var exportAllBtn = $("exportAllBtn");
  var exportAllEl = $("exportAll");
  var exportAllTextEl = $("exportAllText");
  var exportAllStatusEl = $("exportAllStatus");
  var progressEl = $("progress");
  var progressBarEl = $("progressBar");
  var stopInline = $("stopInline");
  var waBtn = $("waBtn");
  var mailBtn = $("mailBtn");
  var copyPlainBtn = $("copyPlain");
  var sharePlainBtn = $("sharePlain");
  var keyBanner = $("keyBanner");
  var keyBtn = $("keyBtn");
  var mockMenu = $("mockMenu");
  var confirmMock = $("confirmMock");
  var confirmTitle = $("confirmTitle");
  var confirmText = $("confirmText");
  var confirmOk = $("confirmOk");
  var confirmCancel = $("confirmCancel");
  var renameMock = $("renameMock");
  var renameInput = $("renameInput");
  var renameOk = $("renameOk");
  var renameCancel = $("renameCancel");
  var thumbsEl = $("thumbs");
  var galleryBtn = $("galleryBtn");
  var galleryInput = $("galleryInput");
  var MAX_IMAGES = 8;
  var toastTimer = null;
  var reviewOpen = false;
  var plainEditing = false;
  var plainEditTimer = null;
  var confirmCallback = null;
  var renameCallback = null;
  var flashTimer = null;

  function col(key) { return document.querySelector('.evolucion-col[data-column="' + key + '"]'); }
  function areaOf(key) { return col(key).querySelector(".evolucion-col-text"); }
  function counterOf(key) { return col(key).querySelector(".evolucion-counter"); }
  function tabOf(tab) { return document.querySelector('.evolucion-nav-btn[data-nav="' + tab + '"]'); }
  function fmt(n) { return n.toLocaleString("es-AR"); }
  function countUnits(text, unit) {
    if (unit === "chars") return text.length;
    var t = text.trim();
    return t ? t.split(/\s+/).length : 0;
  }
  function stripAccents(v) { return v.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

  function autosizeField(el) {
    if (!el) return;
    if (window.innerWidth > 760) {
      el.style.height = "";
      el.style.overflowY = "";
      return;
    }
    if (el.getClientRects().length === 0) return;
    el.style.height = "auto";
    el.style.height = Math.max(el.scrollHeight, 24) + "px";
    el.style.overflowY = "hidden";
  }

  function autosizeFields() {
    autosizeField(plainEl);
    KEYS.forEach(function (key) { autosizeField(areaOf(key)); });
  }

  function scheduleAutosize() {
    requestAnimationFrame(autosizeFields);
  }
  window.addEventListener("resize", function () { scheduleAutosize(); });

  function showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2800);
  }

  function updateExtrasToggles() {
    var bed = beds[activeBed];
    if (!bed) return;
    var recOn = bed.includeRecorrida !== false;
    var pendOn = bed.includePendientes !== false;
    if (recorridaToggle) {
      recorridaToggle.textContent = recOn ? T("Incluir en EVO ✓") : T("Oculto en EVO");
      recorridaToggle.setAttribute("aria-pressed", recOn ? "true" : "false");
    }
    if (pendientesToggle) {
      pendientesToggle.textContent = pendOn ? T("Incluir en EVO ✓") : T("Oculto en EVO");
      pendientesToggle.setAttribute("aria-pressed", pendOn ? "true" : "false");
    }
  }

  function handoffPendingBlock(bed) {
    if (!bed || bed.includePendientes === false) return "";
    return window.EvolucionShared.buildDonePendingHandoffBlock(bed.pendientes, T("PENDIENTES REALIZADOS"));
  }

  function joinHandoffPlanes(base, block) {
    return window.EvolucionShared.joinHandoffPlanes(base, block);
  }

  function concisePlanesFromPlan(plan) {
    return window.EvolucionShared.concisePlanesFromPlan(plan);
  }

  /* ---------- Etapas y pestañas ---------- */

  function syncNav() {
    var active = stage === "cargar" ? "entrada" : (stage === "recorrida" || stage === "pendientes") ? stage : resultTab;
    document.querySelectorAll(".evolucion-nav-btn").forEach(function (btn) {
      var on = btn.getAttribute("data-nav") === active;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function updateEmptyState() {
    if (!shell) return;
    var result = {
      diagnostico: areaOf("diagnostico").value,
      evolucion: areaOf("evolucion").value,
      plan: areaOf("plan").value
    };
    shell.classList.toggle("is-result-empty", stage === "resultado" && !hasColumns(result));
  }

  function setStage(next) {
    stage = next;
    shell.setAttribute("data-stage", next);
    syncNav();
    updateEmptyState();
    scheduleAutosize();
  }

  function setResultTab(tab) {
    resultTab = tab;
    shell.setAttribute("data-result-tab", tab);
    syncNav();
    scheduleAutosize();
  }

  function setTabStatus(tab, status) {
    var btn = tabOf(tab);
    if (!btn) return;
    if (status) btn.setAttribute("data-status", status);
    else btn.removeAttribute("data-status");
  }

  /* ---------- Texto plano, contadores y checklist ---------- */

  function buildPlainText() {
    var parts = [];
    KEYS.forEach(function (key) {
      var text = areaOf(key).value.trim().toUpperCase();
      if (!text) return;
      parts.push(TITLES[key].toUpperCase() + "\n" + text);
    });
    if (!parts.length) return "";
    var body = parts.join("\n\n");
    var patient = patientEl.value.trim().toUpperCase();
    return patient ? "PACIENTE: " + patient + "\n\n" + body : body;
  }

  function updatePlainText() {
    if (plainEditing) return;
    var text = buildPlainText();
    if (plainEl.value !== text) plainEl.value = text;
  }

  function whatsAppDashes(text) {
    return text.replace(/^(\s*)[-*]\s+/gm, "$1\u2013 ");
  }

  function normPlainHeading(value) {
    return stripAccents(value.trim().toUpperCase()).replace(/^[-*\u2022]\s*/, "").replace(/[:\s]+$/, "");
  }

  function parsePlainTextMock(text) {
    var lines = text.replace(/\r\n?/g, "\n").split("\n");
    var headings = { DIAGNOSTICO: "diagnostico", DX: "diagnostico", EVOLUCION: "evolucion", EVO: "evolucion", PLAN: "plan" };
    KEYS.forEach(function (key) { headings[stripAccents(TITLES[key].trim().toUpperCase())] = key; });
    var buckets = {};
    var found = [];
    var patient;
    var current = null;
    lines.forEach(function (line) {
      var trimmed = line.trim();
      if (!current) {
        var match = /^PACIENTE\s*:\s*(.*)$/i.exec(trimmed);
        if (match) { patient = match[1].trim().toUpperCase(); return; }
      }
      var heading = normPlainHeading(trimmed);
      if (heading && headings[heading]) {
        current = headings[heading];
        if (!buckets[current]) { buckets[current] = []; found.push(current); }
        return;
      }
      if (current) buckets[current].push(line);
    });
    return { patient: patient, found: found, columns: buckets };
  }

  function syncPlainFromText() {
    var parsed = parsePlainTextMock(plainEl.value);
    if (parsed.patient !== undefined) patientEl.value = parsed.patient;
    if (!parsed.found.length) { updateActiveChip(); return; }
    plainEditing = true;
    try {
      parsed.found.forEach(function (key) {
        var value = parsed.columns[key].join("\n").trim().toUpperCase();
        if (areaOf(key).value !== value) areaOf(key).value = value;
        markCopied(key, false);
        updateCounter(key);
      });
      updateChecklist();
      updateActiveChip();
    } finally {
      plainEditing = false;
    }
    scheduleAutosize();
  }

  function updateCounter(key) {
    var cfg = LIMITS[key];
    var limit = activeLimit(key);
    var text = areaOf(key).value;
    var count = countUnits(text, cfg.unit);
    var label = cfg.unit === "words" ? T("palabras") : T("caracteres");
    var header = counterOf(key);
    header.classList.remove("is-ok", "is-warn", "is-over");
    var tabStatus = "ok";
    if (!limit || limit <= 0) {
      header.textContent = fmt(count) + " " + label + " · sin límite";
      header.classList.add("is-ok");
    } else if (count > limit) {
      header.textContent = fmt(count) + " / " + fmt(limit) + " " + label + " · SOBRAN " + fmt(count - limit);
      header.classList.add("is-over");
      tabStatus = "over";
    } else {
      var remaining = limit - count;
      header.textContent = fmt(count) + " / " + fmt(limit) + " " + label + " · FALTAN " + fmt(remaining);
      var warn = remaining <= Math.max(1, Math.ceil(limit * 0.1));
      header.classList.add(warn ? "is-warn" : "is-ok");
      tabStatus = warn ? "warn" : "ok";
    }
    var hasText = text.trim().length > 0;
    col(key).classList.toggle("is-over", hasText && tabStatus === "over");
    setTabStatus(key, hasText ? tabStatus : "");
    updatePlainText();
    updateChecklist();
    updateActiveChip();
    updateEmptyState();
  }

  function computeChecklist() {
    var warnings = [];
    var evo = areaOf("evolucion").value.toUpperCase();
    var dx = areaOf("diagnostico").value.toUpperCase();
    var plan = areaOf("plan").value.toUpperCase();
    var systems = ["NEUROLÓGICO", "HEMODINÁMICO", "RESPIRATORIO", "INFECCIOSO", "RENAL", "HEMATOLÓGICO", "METABÓLICO", "ABDOMEN", "QUIRÚRGICO"];
    var evoLines = evo.split("\n").map(function (l) { return l.trim(); });
    var evoFlat = stripAccents(evoLines.join("\n"));

    var missing = systems.filter(function (s) {
      return evoFlat.indexOf("- " + stripAccents(s)) === -1;
    });
    if (missing.length) warnings.push(TF("Falta(n) en EVOLUCIÓN: {missing}.", { missing: missing.join(", ") }));

    var sinDatos = systems.filter(function (s) {
      var norm = stripAccents(s);
      var line = evoLines.filter(function (l) { return stripAccents(l).indexOf("- " + norm) === 0; })[0];
      return line && line.indexOf("SIN DATOS REGISTRADOS") !== -1;
    });
    if (sinDatos.length) warnings.push(TF("Sistemas sin datos: {list}.", { list: sinDatos.join(", ") }));

    var dxItems = dx.split("\n").map(function (l) { return l.trim(); })
      .filter(function (l) { return l.indexOf("- ") === 0; })
      .map(function (l) { return l.slice(2).trim(); })
      .filter(Boolean);
    var STOP = {};
    ["CON", "DEL", "ENTRE", "SOBRE", "PARA", "SIN", "POR", "LOS", "LAS", "UNA", "UNO", "QUE", "COMO", "SUS", "ESA", "ESE", "EN", "LA", "EL", "DE", "Y", "E", "O", "A", "AL"].forEach(function (w) { STOP[w] = true; });
    var planNorm = stripAccents(plan);
    var planWords = planNorm.replace(/[()[\].,;:]/g, " ").split(/\s+/).filter(Boolean);
    var planWordSet = {};
    planWords.forEach(function (w) { planWordSet[w] = true; });
    function coveredByPlan(token) {
      if (planNorm.indexOf(token) !== -1) return true;
      if (token.length < 5) return false;
      var head = token.slice(0, 5);
      return planWords.some(function (w) {
        return w.length >= 5 && (w.indexOf(head) === 0 || token.indexOf(w.slice(0, 5)) === 0);
      });
    }
    dxItems.forEach(function (item) {
      var significant = stripAccents(item).replace(/[()[\].,;:]/g, " ").split(/\s+/)
        .filter(function (w) { return w.length > 2 && !STOP[w]; });
      if (!significant.length) return;
      var tokens = significant.slice(0, 2);
      var acronym = significant.map(function (w) { return w[0]; }).join("");
      var okTokens = tokens.every(coveredByPlan);
      var okAcronym = acronym.length >= 3 && !!planWordSet[acronym];
      if (!okTokens && !okAcronym) {
        var label = item.length > 64 ? item.slice(0, 61).trim() + "…" : item;
        warnings.push(TF("Diagnóstico sin ítem en el PLAN: {label}.", { label }));
      }
    });

    if (!dxItems.length || dx.indexOf("SIN DIAGNÓSTICOS REGISTRADOS") !== -1) warnings.push(T("DIAGNÓSTICO vacío o sin diagnósticos registrados."));
    var planItems = plan.split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l.indexOf("- ") === 0; });
    if (!planItems.length || plan.indexOf("SIN INDICACIONES REGISTRADAS") !== -1) warnings.push(T("PLAN vacío o sin indicaciones registradas."));

    var illegible = (evo.match(/FECHA NO LEGIBLE/g) || []).length;
    if (illegible) warnings.push(TF("Hay {n} estudio(s) con FECHA NO LEGIBLE: revisalos antes de enviar.", { n: illegible }));

    var pending = ((dx + "\n" + evo + "\n" + plan).match(/PENDIENTE/g) || []).length;
    if (pending) warnings.push(TF("Hay {n} ítem(s) marcados PENDIENTE: verificá si siguen pendientes y su fecha.", { n: pending }));

    return warnings;
  }

  function renderChecklist() {
    if (!checklistEl.__hasContent) return;
    var warnings = checklistEl.__warnings || [];
    checklistEl.className = "evolucion-checklist" + (checklistEl.__state || "");
    checklistEl.classList.toggle("is-open", reviewOpen);
    checklistEl.innerHTML = "";
    var chip = document.createElement("button");
    chip.type = "button";
    chip.className = "evolucion-review-chip";
    chip.setAttribute("aria-expanded", reviewOpen ? "true" : "false");
    var text = document.createElement("span");
    text.className = "evolucion-review-text";
    text.textContent = warnings.length
      ? warnings.length + " " + (warnings.length === 1 ? T("OBSERVACIÓN") : T("OBSERVACIONES"))
      : T("SIN OBSERVACIONES");
    chip.appendChild(text);
    var caret = document.createElement("span");
    caret.className = "evolucion-review-caret";
    caret.textContent = "▾";
    chip.appendChild(caret);
    chip.addEventListener("click", function () {
      reviewOpen = !reviewOpen;
      renderChecklist();
    });
    checklistEl.appendChild(chip);
    if (warnings.length) {
      var body = document.createElement("div");
      body.className = "evolucion-review-body" + (reviewOpen ? "" : " evolucion-hidden");
      var ul = document.createElement("ul");
      ul.className = "evolucion-checklist-list";
      warnings.forEach(function (w) {
        var li = document.createElement("li");
        li.textContent = w;
        ul.appendChild(li);
      });
      body.appendChild(ul);
      checklistEl.appendChild(body);
    }
  }

  function updateChecklist() {
    var hasContent = areaOf("diagnostico").value.trim() || areaOf("evolucion").value.trim() || areaOf("plan").value.trim();
    checklistEl.__hasContent = Boolean(hasContent);
    checklistEl.innerHTML = "";
    if (!hasContent) {
      checklistEl.className = "evolucion-checklist evolucion-hidden";
      setTabStatus("todo", "");
        return;
    }
    var warnings = computeChecklist();
    checklistEl.__warnings = warnings;
    checklistEl.__state = warnings.length ? " is-warn" : " is-ok";
    setTabStatus("todo", warnings.length ? "warn" : "ok");
    renderChecklist();
    updateColumnReviews();
    renderHistoryTools();
  }

  function hasOverLimit() {
    return KEYS.some(function (key) {
      var cfg = LIMITS[key];
      var limit = activeLimit(key);
      if (!limit) return false;
      return countUnits(areaOf(key).value, cfg.unit) > limit;
    });
  }

  function setColumn(key, text) {
    areaOf(key).value = text;
    markCopied(key, false);
    updateCounter(key);
    scheduleAutosize();
  }

  function markCopied(key, value) {
    var btn = col(key).querySelector(".evolucion-copy");
    if (value) {
      btn.textContent = T("Copiado ✓");
      btn.classList.add("is-copied");
    } else {
      btn.textContent = T("Copiar");
      btn.classList.remove("is-copied");
    }
  }

  /* ---------- Copiar y compartir ---------- */

  function copyViaClipboard(text, onOk, onFail) {
    function fail() {
      if (onFail) onFail();
      showToast("Esta vista previa bloqueó el portapapeles; en Obsidian copia directo.");
    }
    function fallback() {
      try {
        var helper = document.createElement("textarea");
        helper.value = text;
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(helper);
        if (ok) { onOk(); return; }
      } catch (e) { /* ignore */ }
      fail();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onOk, fallback);
    } else {
      fallback();
    }
  }

  function copyColumn(key) {
    var text = areaOf(key).value.trim().toUpperCase();
    if (!text) { showToast(T("No hay texto para copiar todavía.")); return; }
    confirmIfUngrounded("copiar", function () {
      copyViaClipboard(text, function () {
        markCopied(key, true);
        showToast(TITLES[key] + " copiado.");
      });
    });
  }

  function copyPlain() {
    var text = buildPlainText();
    if (!text.trim()) { showToast(T("No hay texto para copiar todavía.")); return; }
    confirmIfUngrounded("copiar el texto plano", function () {
      copyViaClipboard(text, function () {
        copyPlainBtn.textContent = T("¡Copiado!");
        copyPlainBtn.classList.add("is-copied");
        showToast(T("Texto plano copiado."));
        setTimeout(() => {
          copyPlainBtn.textContent = T("Copiar todo");
          copyPlainBtn.classList.remove("is-copied");
        }, 1500);
      });
    });
  }

  function shareTitle() {
    var bed = beds[activeBed];
    var short = shortPatient(patientEl.value).toUpperCase();
    return [bed ? bed.name : "", short].filter(Boolean).join(" — ") || T("Evolución");
  }

  function fallbackShare(text) {
    copyViaClipboard(text, function () {
      showToast(T("No se pudo abrir el menú de compartir; el texto quedó copiado."));
    });
  }

  function shareText(text, title) {
    if (!text.trim()) { showToast(T("No hay texto para compartir todavía.")); return; }
    if (typeof navigator.share === "function") {
      navigator.share({ title: title, text: text }).then(function () {}, function (error) {
        if (error && error.name === "AbortError") return;
        fallbackShare(text);
      });
      return;
    }
    if (SHARE_PARAM) {
      showToast("En el teléfono abriría la hoja de compartir con " + title + " (" + text.length + " caracteres).");
      return;
    }
    fallbackShare(text);
  }

  function sharePlain() {
    var text = buildPlainText();
    if (!text.trim()) { showToast(T("No hay texto para compartir todavía.")); return; }
    shareText(text, shareTitle());
  }

  function applyShareVisibility() {
    [sharePlainBtn, $("exportAllShare")].forEach(function (el) {
      el.classList.toggle("evolucion-hidden", !canShare);
    });
  }

  /* ---------- Camas ---------- */

  function shortPatient(value) {
    return String(value || "").split(/\s*(?:—|–|\|)\s*|\s+-\s+/)[0].trim();
  }

  function bedChip(bed) {
    var short = shortPatient(bed.patient).toUpperCase();
    return short ? bed.name + ": " + short : bed.name;
  }

  function hasColumns(result) {
    return !!(result.diagnostico.trim() || result.evolucion.trim() || result.plan.trim());
  }

  function isPending(bed) {
    var isActive = beds.indexOf(bed) === activeBed;
    var hasImages = isActive && thumbsEl.querySelectorAll(".evolucion-thumb").length > 0;
    var hasContent = (bed.input || "").trim() || hasImages;
    if (!hasContent) return false;
    if (!hasColumns(bed.result)) return true;
    if (!bed.processedSig) return false;
    return sigOf(bed.input, bed.patient, bed) !== bed.processedSig;
  }

  function bedStatus(bed) {
    var isActive = beds.indexOf(bed) === activeBed;
    var result = isActive
      ? { diagnostico: areaOf("diagnostico").value, evolucion: areaOf("evolucion").value, plan: areaOf("plan").value }
      : bed.result;
    var patient = isActive ? patientEl.value : bed.patient;
    var input = isActive ? inputEl.value : bed.input;
    if (hasColumns(result)) {
      var over = KEYS.some(function (key) {
        var cfg = LIMITS[key];
        var limit = activeLimit(key);
        if (!limit) return false;
        return countUnits(result[key], cfg.unit) > limit;
      });
      if (over) return "over";
      if (bed.processedSig && sigOf(input, patient, bed) !== bed.processedSig) return "pending";
      return "done";
    }
    var hasImages = isActive && thumbsEl.querySelectorAll(".evolucion-thumb").length > 0;
    if ((input || "").trim() || (patient || "").trim() || hasImages) return "pending";
    return "empty";
  }

  function updateActiveChip() {
    var bed = beds[activeBed];
    if (!bed) return;
    var chip = bedsTabsEl.querySelector('.evolucion-bed[data-bed-idx="' + activeBed + '"]');
    if (!chip) return;
    var short = shortPatient(patientEl.value).toUpperCase();
    chip.textContent = short ? bed.name + ": " + short : bed.name;
    var status = bedStatus(bed);
    if (status === "empty") chip.removeAttribute("data-status");
    else chip.setAttribute("data-status", status);
  }

  function renderBeds() {
    bedsTabsEl.innerHTML = "";
    beds.forEach(function (bed, index) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "evolucion-bed" + (index === activeBed ? " is-active" : "");
      chip.setAttribute("data-bed-idx", String(index));
      chip.textContent = bedChip(bed);
      chip.setAttribute("role", "tab");
      chip.setAttribute("aria-selected", index === activeBed ? "true" : "false");
      var status = bedStatus(bed);
      if (status !== "empty") chip.setAttribute("data-status", status);
      chip.addEventListener("click", function () {
        if (suppressBedClick) return;
        selectBed(index);
      });
      chip.addEventListener("dblclick", function () {
        if (busy) return;
        openRenameOverlay();
      });
      chip.addEventListener("touchend", function () {
        if (busy || bedDrag) return;
        var now = Date.now();
        if (lastBedTapId === bed.name && now - lastBedTapAt < 350) {
          lastBedTapId = "";
          lastBedTapAt = 0;
          openRenameOverlay();
        } else {
          lastBedTapId = bed.name;
          lastBedTapAt = now;
        }
      });
      chip.addEventListener("pointerdown", function (event) {
        if (event.pointerType && event.pointerType !== "mouse") return;
        if (busy || event.button !== 0) return;
        startBedDrag(chip, index, event.clientX, "mouse");
      });
      chip.addEventListener("touchstart", function (event) {
        if (busy || event.touches.length !== 1) return;
        startBedDrag(chip, index, event.touches[0].clientX, "touch");
      }, { passive: true });
      bedsTabsEl.appendChild(chip);
    });
    var add = document.createElement("button");
    add.type = "button";
    add.className = "evolucion-bed evolucion-bed-add";
    add.textContent = T("+ Cama");
    add.title = T("Agregar una cama nueva");
    add.addEventListener("click", addBed);
    bedsTabsEl.appendChild(add);
  }

  function snapshotActiveBed() {
    var bed = beds[activeBed];
    if (!bed) return;
    bed.input = inputEl.value;
    bed.patient = patientEl.value;
    bed.result = {
      diagnostico: areaOf("diagnostico").value,
      evolucion: areaOf("evolucion").value,
      plan: areaOf("plan").value
    };
    if (recorridaEl) bed.recorrida = recorridaEl.value;
    if (!Array.isArray(bed.pendientes)) bed.pendientes = [];
  }

  function loadBedToDom() {
    var bed = beds[activeBed];
    if (!bed) return;
    inputEl.value = bed.input;
    patientEl.value = bed.patient;
    if (typeof bed.recorrida !== "string") bed.recorrida = "";
    if (!Array.isArray(bed.pendientes)) bed.pendientes = [];
    if (typeof bed.processedExtras !== "string") bed.processedExtras = "";
    if (recorridaEl) recorridaEl.value = bed.recorrida;
    renderPendientes();
    KEYS.forEach(function (key) {
      areaOf(key).value = bed.result[key] || "";
      markCopied(key, false);
    });
    KEYS.forEach(function (key) { updateCounter(key); });
    updatePlainText();
    updateExtrasToggles();
    updateStaleBanner();
    savedEl.style.display = bed.saved ? "" : "none";
    if (bed.saved) savedLinkEl.textContent = "Nota guardada: " + bed.saved;
    updatePlainNoteLink();
    statusEl.textContent = "";
    updateActiveChip();
    updateEmptyState();
    showSavedChip();
    scheduleAutosize();
  }

  function selectBed(index) {
    if (busy || index === activeBed) return;
    snapshotActiveBed();
    activeBed = index;
    renderBeds();
    loadBedToDom();
    if (stage === "resultado" && !hasColumns(beds[activeBed].result)) setStage("cargar");
  }

  function nextBedName() {
    var max = 0;
    beds.forEach(function (bed) {
      var match = /^(?:c|cama)\s*(\d+)$/i.exec((bed.name || "").trim());
      if (match) max = Math.max(max, parseInt(match[1], 10));
    });
    return "C" + (Math.max(max, beds.length) + 1);
  }

  function addBed() {
    if (busy) return;
    snapshotActiveBed();
    var name = nextBedName();
    beds.push({
      name: name,
      patient: "",
      demoInput: BEDS[0].input,
      demoPatient: BEDS[0].patient,
      input: "",
      fresh: NEW_BED_FRESH,
      evoShort: "",
      saved: "",
      recorrida: "",
      pendientes: [],
      includeRecorrida: true,
      includePendientes: true,
      processedExtras: "",
      result: { diagnostico: "", evolucion: "", plan: "" },
      processedSig: null,
      history: []
    });
    activeBed = beds.length - 1;
    renderBeds();
    loadBedToDom();
    setStage("cargar");
    showToast("Cama agregada: " + name);
  }

  function moveBed(delta) {
    if (busy) return;
    var target = activeBed + delta;
    if (target < 0 || target >= beds.length) return;
    snapshotActiveBed();
    var moved = beds[activeBed];
    beds[activeBed] = beds[target];
    beds[target] = moved;
    activeBed = target;
    renderBeds();
    loadBedToDom();
    showToast("Movida: " + bedChip(moved));
  }

  var bedDrag = null;
  var suppressBedClick = false;

  function clearBedDrag() {
    if (!bedDrag) return;
    if (bedDrag.timer) clearTimeout(bedDrag.timer);
    if (bedDrag.chip) bedDrag.chip.classList.remove("is-dragging");
    bedsTabsEl.classList.remove("is-dragging");
    bedDrag = null;
  }

  function beginBedDrag() {
    if (!bedDrag || bedDrag.active) return;
    if (busy) { clearBedDrag(); return; }
    bedDrag.active = true;
    if (bedDrag.timer) { clearTimeout(bedDrag.timer); bedDrag.timer = null; }
    bedDrag.chip.classList.add("is-dragging");
    bedsTabsEl.classList.add("is-dragging");
  }

  function moveBedDrag(clientX) {
    if (!bedDrag || !bedDrag.active) return;
    var chip = bedDrag.chip;
    var chips = Array.prototype.slice.call(bedsTabsEl.querySelectorAll(".evolucion-bed:not(.evolucion-bed-add)"));
    var before = null;
    for (var i = 0; i < chips.length; i++) {
      var other = chips[i];
      if (other === chip) continue;
      var rect = other.getBoundingClientRect();
      if (clientX < rect.left + rect.width / 2) { before = other; break; }
    }
    if (before) {
      if (chip.nextElementSibling !== before) bedsTabsEl.insertBefore(chip, before);
    } else {
      var add = bedsTabsEl.querySelector(".evolucion-bed-add");
      if (add) bedsTabsEl.insertBefore(chip, add);
      else bedsTabsEl.appendChild(chip);
    }
  }

  function finishBedDrag(commit) {
    if (!bedDrag) return;
    var wasActive = Boolean(bedDrag.active);
    clearBedDrag();
    if (!wasActive) return;
    suppressBedClick = true;
    setTimeout(function () { suppressBedClick = false; }, 80);
    if (!commit) { renderBeds(); return; }
    var chips = Array.prototype.slice.call(bedsTabsEl.querySelectorAll(".evolucion-bed:not(.evolucion-bed-add)"));
    var order = chips.map(function (el) { return parseInt(el.getAttribute("data-bed-idx"), 10); });
    var valid = order.length === beds.length && order.every(function (idx) { return idx >= 0 && idx < beds.length; });
    if (!valid) { renderBeds(); return; }
    var unchanged = order.every(function (idx, pos) { return idx === pos; });
    if (unchanged) { renderBeds(); return; }
    snapshotActiveBed();
    var previous = beds[activeBed];
    var reordered = order.map(function (idx) { return beds[idx]; });
    var newActive = reordered.indexOf(previous);
    if (newActive < 0) newActive = 0;
    beds = reordered;
    activeBed = newActive;
    renderBeds();
    updateActiveChip();
    showToast("Movida: " + bedChip(beds[activeBed]));
  }

  function startBedDrag(chip, index, clientX, kind) {
    if (bedDrag) clearBedDrag();
    bedDrag = { chip: chip, startIdx: index, startX: clientX, active: false, kind: kind, timer: null };
    if (kind === "touch") {
      bedDrag.timer = setTimeout(beginBedDrag, 280);
    }
  }

  document.addEventListener("pointermove", function (event) {
    if (!bedDrag || bedDrag.kind !== "mouse") return;
    if (!bedDrag.active) {
      if (Math.abs(event.clientX - bedDrag.startX) < 6) return;
      beginBedDrag();
    }
    event.preventDefault();
    moveBedDrag(event.clientX);
  });
  document.addEventListener("pointerup", function () {
    if (bedDrag && bedDrag.kind === "mouse") finishBedDrag(true);
  });
  document.addEventListener("pointercancel", function () {
    if (bedDrag && bedDrag.kind === "mouse") finishBedDrag(false);
  });
  document.addEventListener("touchmove", function (event) {
    if (!bedDrag || bedDrag.kind !== "touch") return;
    var x = event.touches[0].clientX;
    if (!bedDrag.active) {
      if (Math.abs(x - bedDrag.startX) > 10) clearBedDrag();
      return;
    }
    if (event.cancelable) event.preventDefault();
    moveBedDrag(x);
  }, { passive: false });
  document.addEventListener("touchend", function () {
    if (bedDrag && bedDrag.kind === "touch") finishBedDrag(true);
  });
  document.addEventListener("touchcancel", function () {
    if (bedDrag && bedDrag.kind === "touch") finishBedDrag(false);
  });

  function openRenameOverlay() {
    if (busy) return;
    var bed = beds[activeBed];
    if (!bed) return;
    renameInput.value = bed.name;
    renameCallback = function (value) {
      bed.name = value;
      if (bed.saved) {
        bed.saved = "Evoluciones/" + value.toUpperCase() + " - Evolución 2026-12-30 10-15.md";
        savedLinkEl.textContent = "Nota guardada: " + bed.saved;
      }
      updatePlainNoteLink();
      renderBeds();
      updateActiveChip();
      showToast("Cama renombrada: " + value);
    };
    renameMock.hidden = false;
    renameInput.focus();
    renameInput.select();
  }

  function closeRenameOverlay() {
    renameMock.hidden = true;
    renameCallback = null;
  }

  function confirmRename() {
    var value = renameInput.value.trim();
    if (!value) { showToast(T("Escribí un nombre para la cama.")); return; }
    var cb = renameCallback;
    closeRenameOverlay();
    if (cb) cb(value);
  }

  /* ---------- Confirmación y menús ---------- */

  function openConfirm(title, text, okLabel, onOk) {
    confirmTitle.textContent = title;
    confirmText.textContent = text;
    confirmOk.textContent = okLabel;
    confirmCallback = onOk;
    confirmMock.hidden = false;
    confirmCancel.focus();
  }

  function closeConfirm() {
    confirmMock.hidden = true;
    confirmCallback = null;
  }

  function closeMenu() {
    mockMenu.hidden = true;
    mockMenu.innerHTML = "";
  }

  function showMockMenu(anchor, items) {
    closeMenu();
    items.forEach(function (item) {
      if (item.sep) {
        var sep = document.createElement("div");
        sep.className = "mock-menu-sep";
        mockMenu.appendChild(sep);
        return;
      }
      if (item.heading) {
        var heading = document.createElement("div");
        heading.className = "mock-menu-heading";
        heading.textContent = item.heading;
        mockMenu.appendChild(heading);
        return;
      }
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mock-menu-item";
      btn.textContent = item.title;
      btn.disabled = !!item.disabled;
      btn.addEventListener("click", function () {
        closeMenu();
        if (item.onClick) item.onClick();
      });
      mockMenu.appendChild(btn);
    });
    mockMenu.hidden = false;
    var rect = anchor.getBoundingClientRect();
    var top = rect.bottom + 4;
    var left = Math.min(rect.left, window.innerWidth - mockMenu.offsetWidth - 8);
    if (top + mockMenu.offsetHeight > window.innerHeight - 8) {
      top = Math.max(8, window.innerHeight - mockMenu.offsetHeight - 8);
    }
    mockMenu.style.top = top + "px";
    mockMenu.style.left = Math.max(8, left) + "px";
  }

  function toggleAdvancedMode() {
    advancedMode = !advancedMode;
    try { localStorage.setItem("evolucion-advanced-mode", advancedMode ? "1" : "0"); } catch (e) { /* ignore */ }
    shell.classList.toggle("is-advanced", advancedMode);
    showToast(advancedMode ? T("Modo avanzado activado.") : T("Modo enfocado activado."));
  }

  function openMainMenu() {
    var bed = beds[activeBed];
    if (!bed) return;
    var index = activeBed;
    var items = [
      { heading: T("Cama") },
      { title: T("Renombrar cama"), disabled: busy, onClick: openRenameOverlay }
    ];
    if (advancedMode) {
      items.push({ title: T("Plantilla de esta cama"), disabled: busy, onClick: function () { showToast("En el plugin abre el menú de plantillas de la cama."); } });
      items.push({ title: T("Limpiar cama"), disabled: busy, onClick: requestClearBed });
      items.push({ title: T("Borrar cama"), disabled: busy, onClick: requestDeleteBed });
    }
    items.push({ sep: true });
    items.push({ heading: T("Procesar y exportar") });
    if (!advancedMode) {
      items.push({ title: T("Procesar pendientes"), disabled: busy, onClick: function () { void processAll("pending"); } });
    } else {
      items.push({ title: T("Procesar todas de nuevo"), disabled: busy, onClick: function () { void processAll("all"); } });
    }
    items.push({ sep: true });
    items.push({ heading: T("Ajustes") });
    items.push({ title: T("Primeros pasos"), onClick: openOnboarding });
    items.push({ title: T("Ajustes del plugin (modelo y plantilla)"), onClick: function () { showToast("En Obsidian abriría Ajustes → Evolución AI (Modelo y Plantilla activa)."); } });
    items.push({ title: window.__MOCK_LANG === "en" ? "Español (interfaz)" : "English (interface)", onClick: function () { window.toggleMockLanguage(); } });
    items.push({ title: advancedMode ? T("Modo avanzado (activo)") : T("Modo avanzado"), onClick: toggleAdvancedMode });
    showMockMenu(menuBtn, items);
  }

  function openLimitsFromMenu() {
    setStage("cargar");
    limitsPanel.classList.add("is-open");
    limitsBtn.classList.add("is-active");
    limitsBtn.setAttribute("aria-expanded", "true");
    if (limitsPanel.scrollIntoView) limitsPanel.scrollIntoView({ block: "nearest" });
  }

  /* ---------- Estado ocupado / progreso ---------- */

  var busyButtons = [processBtn, processAllBtn, shortenBtn, exportAllBtn, newDayBtn, $("handoffBtn")];

  function setBusy(value) {
    busy = value;
    busyButtons.forEach(function (btn) { if (btn) btn.disabled = value; });
    bedsBar.classList.toggle("is-busy", value);
    processBtn.textContent = value ? T("Procesando…") : T("Procesar");
    updateStaleBanner();
  }

  function setQueueVisible(running) {
    queueRunning = running;
    stopInline.classList.toggle("evolucion-hidden", !running);
  }

  function requestStopAll() {
    if (!queueRunning) return;
    stopRequested = true;
    statusEl.textContent = T("Se detiene al terminar la cama actual…");
  }

  function setProgress(done, total) {
    if (done === null || !total) {
      progressEl.classList.add("evolucion-hidden");
      progressBarEl.style.width = "0%";
      progressEl.setAttribute("aria-valuenow", "0");
      return;
    }
    progressEl.classList.remove("evolucion-hidden");
    var pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
    progressBarEl.style.width = pct + "%";
    progressEl.setAttribute("aria-valuenow", String(pct));
  }

  /* ---------- Limpiar, borrar, nuevo día ---------- */

  function requestClearBed() {
    if (busy) return;
    var bed = beds[activeBed];
    if (!bed) return;
    openConfirm(
      T("Limpiar cama"),
      "Se borran el texto, el paciente, las columnas y las fotos de " + bedChip({ name: bed.name, patient: patientEl.value }) + ".",
      T("Limpiar"),
      clearActiveBed
    );
  }

  function clearActiveBed() {
    if (busy) return;
    var bed = beds[activeBed];
    if (!bed) return;
    inputEl.value = "";
    patientEl.value = "";
    if (recorridaEl) recorridaEl.value = "";
    bed.recorrida = "";
    bed.pendientes = [];
    bed.includeRecorrida = true;
    bed.includePendientes = true;
    bed.processedExtras = "";
    bed.history = [];
    updateExtrasToggles();
    updateStaleBanner();
    renderPendientes();
    thumbsEl.innerHTML = "";
    KEYS.forEach(function (key) { areaOf(key).value = ""; markCopied(key, false); });
    savedEl.style.display = "none";
    statusEl.textContent = "";
    bed.input = "";
    bed.patient = "";
    bed.saved = "";
    bed.processedSig = null;
    bed.result = { diagnostico: "", evolucion: "", plan: "" };
    updatePlainNoteLink();
    KEYS.forEach(function (key) { updateCounter(key); });
    renderBeds();
    showToast("Cama limpia: " + bed.name + ".");
  }

  function requestDeleteBed() {
    if (busy) return;
    if (beds.length <= 1) { showToast(T("Tiene que quedar al menos una cama.")); return; }
    var bed = beds[activeBed];
    openConfirm(
      T("Borrar cama"),
      "Se borra " + bedChip({ name: bed.name, patient: patientEl.value }) + " con su borrador, columnas y fotos. Esta acción no se puede deshacer.",
      T("Borrar"),
      function () {
        if (busy) return;
        var removed = beds.splice(activeBed, 1)[0];
        activeBed = Math.min(activeBed, beds.length - 1);
        renderBeds();
        loadBedToDom();
        showToast("Cama borrada: " + removed.name);
      }
    );
  }

  function startNewDay() {
    if (busy) return;
    var bed = beds[activeBed];
    if (!bed) return;
    var sections = [];
    KEYS.forEach(function (key) {
      var text = areaOf(key).value.trim().toUpperCase();
      if (text) sections.push(TITLES[key].toUpperCase() + "\n" + text);
    });
    if (!sections.length) { showToast(T("Todavía no hay evolución procesada para pasar como base.")); return; }
    var base = "--- EVOLUCIÓN PREVIA (30/12/2026) ---\n" + sections.join("\n\n");
    bed.history = window.EvolucionShared.pushHistory(bed.history, {
      diagnostico: areaOf("diagnostico").value,
      evolucion: areaOf("evolucion").value,
      plan: areaOf("plan").value
    }, "dia");
    KEYS.forEach(function (key) { areaOf(key).value = ""; markCopied(key, false); });
    thumbsEl.innerHTML = "";
    inputEl.value = base;
    savedEl.style.display = "none";
    statusEl.textContent = "";
    bed.saved = "";
    bed.processedSig = null;
    bed.processedExtras = "";
    bed.input = base;
    bed.result = { diagnostico: "", evolucion: "", plan: "" };
    updatePlainNoteLink();
    KEYS.forEach(function (key) { updateCounter(key); });
    renderBeds();
    setStage("cargar");
    updateStaleBanner();
    inputEl.focus();
    inputEl.scrollTop = inputEl.scrollHeight;
    showToast(T("Nuevo día: la evolución anterior quedó como base en la entrada. Agregá solo las novedades de hoy."));
  }

  /* ---------- Procesar ---------- */

  function processActive() {
    if (busy) return;
    var hasText = inputEl.value.trim().length > 0;
    var photos = thumbsEl.querySelectorAll(".evolucion-thumb").length;
    if (!hasText && !photos) {
      showToast(T("Pega el texto o adjunta al menos una foto de estudio."));
      return;
    }
    snapshotActiveBed();
    setBusy(true);
    statusEl.textContent = "Procesando con gemini-2.5-flash" + (photos ? " (texto + " + photos + " imágenes)…" : "…");
    setTimeout(function () {
      var bed = beds[activeBed];
      var before = {
        diagnostico: areaOf("diagnostico").value,
        evolucion: areaOf("evolucion").value,
        plan: areaOf("plan").value
      };
      if (KEYS.some(function (key) { return before[key].trim(); })) {
        bed.history = window.EvolucionShared.pushHistory(bed.history, before, "manual");
      }
      var block = evoExtrasBlock(bed);
      bed.processedExtras = block;
      bed.result = {
        diagnostico: bed.fresh.diagnostico,
        evolucion: appendEvoExtras(bed.fresh.evolucion, block),
        plan: window.EvolucionShared.condensePlan(
          window.EvolucionShared.cleanRetrospectivePlan(bed.fresh.plan).plan
        )
      };
      bed.history = window.EvolucionShared.pushHistory(bed.history, bed.result, "ia");
      bed.processedSig = sigOf(bed.input, bed.patient, bed);
      KEYS.forEach(function (key) { setColumn(key, bed.result[key]); });
      updatePlainText();
      updateStaleBanner();
      statusEl.textContent = "";
      if (bed.saved) {
        savedEl.style.display = "";
        savedLinkEl.textContent = "Nota guardada: " + bed.saved;
      }
      updatePlainNoteLink();
      setBusy(false);
      setStage("resultado");
      setResultTab("evolucion");
      updateActiveChip();
      showToast(T("Evolución lista."));
    }, 1200);
  }

  async function processAll(mode) {
    if (busy) return;
    snapshotActiveBed();
    var targets = beds.filter(function (bed) {
      if (!(bed.input || "").trim()) return false;
      if (mode === "all") return true;
      return isPending(bed);
    });
    if (!targets.length) {
      showToast(mode === "pending" ? T("No hay camas pendientes: todas están procesadas con el texto actual.") : T("No hay camas con texto o fotos para procesar."));
      return;
    }
    setBusy(true);
    setQueueVisible(true);
    stopRequested = false;
    setProgress(0, targets.length);
    var processed = 0;
    for (var i = 0; i < targets.length; i++) {
      if (stopRequested) break;
      var bed = targets[i];
      statusEl.textContent = "Procesando " + bedChip(bed) + " (" + (i + 1) + "/" + targets.length + ")…";
      await new Promise(function (resolve) { setTimeout(resolve, 700); });
      if (!stopRequested || i === 0) {
        var block = evoExtrasBlock(bed);
        bed.processedExtras = block;
        bed.result = {
          diagnostico: bed.fresh.diagnostico,
          evolucion: appendEvoExtras(bed.fresh.evolucion, block),
          plan: window.EvolucionShared.condensePlan(
            window.EvolucionShared.cleanRetrospectivePlan(bed.fresh.plan).plan
          )
        };
        bed.processedSig = sigOf(bed.input, bed.patient, bed);
        processed++;
      }
      setProgress(i + 1, targets.length);
    }
    setQueueVisible(false);
    setProgress(null);
    statusEl.textContent = "";
    setBusy(false);
    loadBedToDom();
    var summary = "Procesadas " + processed + " de " + targets.length + " camas.";
    if (stopRequested && processed < targets.length) summary += " Detenida por pedido.";
    showToast(summary);
  }

  function shortenOverLimit() {
    if (busy) return;
    var keys = KEYS.filter(function (key) {
      var cfg = LIMITS[key];
      var limit = activeLimit(key);
      if (!limit) return false;
      return countUnits(areaOf(key).value, cfg.unit) > limit;
    });
    if (!keys.length) { showToast(T("Ninguna columna supera su límite.")); return; }
    setBusy(true);
    statusEl.textContent = "Acortando " + keys.map(function (key) { return TITLES[key]; }).join(", ") + "…";
    setTimeout(function () {
      var bed = beds[activeBed];
      var block = evoExtrasBlock(bed);
      keys.forEach(function (key) {
        if (key === "evolucion" && bed.evoShort) {
          var currentEvo = areaOf("evolucion").value;
          var nextEvo = appendEvoExtras(bed.evoShort, block);
          if (countUnits(nextEvo, LIMITS.evolucion.unit) < countUnits(currentEvo, LIMITS.evolucion.unit)) {
            areaOf("evolucion").value = nextEvo;
            markCopied("evolucion", false);
            updateCounter("evolucion");
            updatePlainText();
            updateEmptyState();
            scheduleAutosize();
          }
        }
      });
      snapshotActiveBed();
      bed.processedSig = sigOf(bed.input, bed.patient, bed);
      statusEl.textContent = "";
      setBusy(false);
      showToast(T("Acortado. Revisá el resultado antes de copiar."));
    }, 900);
  }

  /* ---------- Exportar todas las camas ---------- */

  function buildAllBedsTextMock() {
    snapshotActiveBed();
    var blocks = [];
    beds.forEach(function (bed) {
      var parts = [];
      KEYS.forEach(function (key) {
        var text = (bed.result[key] || "").trim().toUpperCase();
        if (text) parts.push(TITLES[key].toUpperCase() + "\n" + text);
      });
      if (!parts.length) return;
      var head = ["=== " + bed.name.trim().toUpperCase() + " ==="];
      var patient = (bed.patient || "").trim().toUpperCase();
      if (patient) head.push("PACIENTE: " + patient);
      blocks.push(head.join("\n") + "\n\n" + parts.join("\n\n"));
    });
    return blocks.join("\n\n");
  }

  function openExportAll() {
    if (busy) return;
    var text = buildAllBedsTextMock();
    if (!text.trim()) { showToast(T("No hay evoluciones procesadas para exportar.")); return; }
    exportAllTextEl.value = text;
    exportAllStatusEl.textContent = "";
    exportAllEl.hidden = false;
  }

  function closeExportAll() { exportAllEl.hidden = true; }

  var handoffMockEl = $("handoffMock");
  var handoffMockList = $("handoffMockList");
  var hmUndoBtn = $("handoffMockUndo");
  var hmRedoBtn = $("handoffMockRedo");
  var hmUndoStack = [];
  var hmRedoStack = [];
  var hmLastValues = {};
  var hmApplyingHistory = false;
  var handoffFontSelect = $("handoffMockFont");
  var handoffFontDown = $("handoffMockFontDown");
  var handoffFontUp = $("handoffMockFontUp");
  var HANDOFF_FONT_SIZES = [7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 22, 24];
  var HANDOFF_FONT_DEFAULT = 12;
  var hmCustomCols = false;
  var hmColWidths = null;
  var HANDOFF_DEMO = [
    {
      nombre: "PÉREZ, JUAN (72 AÑOS)",
      afiliacion: ["CI: 12.345.678", "FI: 25/12/2026 · DI: D6", "VVP: 27/12 · D4", "VVC: 26/12 · D5", "SVD: 28/12 · D3", "SNG: SIN DATOS"],
      tratamiento: "- CEFTRIAXONA D(5)\n- ATORVASTATINA 80 MG\n- ENOXAPARINA 40 MG\n- O2 0 L (AIRE AMBIENTE)",
      laboratorio: "Na 138 · K 4.2 · Cl 98 · HCO3 24 · BUN 18 · Cr 1.1 · Glu 110\nPT 12 · PTT 30 · INR 1.1\nWBC 12.4 · Hb 12.8 · Hct 38 · PLT 210\nTB .8 · AST 32 · ALT 28 · ALP 90\npH 7.40 · pCO2 38 · HCO3 24 · pO2 92\nCa 9.2 · Mg 1.8 · P 3.1"
    },
    {
      nombre: "GÓMEZ, ANA (58 AÑOS)",
      afiliacion: ["CI: 20.111.222", "FI: 26/12/2026 · DI: D5", "VVP: 27/12 · D4", "VVC: SIN DATOS", "SVD: 26/12 · D5", "SNG: 26/12 · D5"],
      tratamiento: "- PIPERACILINA-TAZOBACTAM D(5)\n- NORADRENALINA SUSPENDIDA (16/12)\n- INSULINA NPH SEGÚN GLICEMIA",
      laboratorio: "Na 132 · K 3.2 · Cl 96 · HCO3 19 · BUN 28 · Cr 1.6 · Glu 186\nPT 14 · PTT 42 · INR 1.3\nWBC 16.2 · Hb 10.4 · Hct 31 · PLT 140\nTB 1.1 · AST 48 · ALT 52 · ALP 130\npH 7.31 · pCO2 31 · HCO3 18 · pO2 74\nCa 8.6 · Mg 1.4 · P 2.1"
    },
    {
      nombre: "RODRÍGUEZ, LUIS (67 AÑOS)",
      afiliacion: ["CI: 18.222.333", "FI: 29/12/2026 · DI: D2", "VVP: 29/12 · D2", "VVC: SIN DATOS", "SVD: SIN DATOS", "SNG: SIN DATOS"],
      tratamiento: "- CEFTRIAXONA + CLARITROMICINA D(2)\n- PREDNISONA 40 MG\n- SALBUTAMOL + IPRATROPIO A DEMANDA\n- O2 2 L/PM",
      laboratorio: "SIN DATOS"
    }
  ];

  function autoResizeHandoffCell(area) {
    area.style.height = "auto";
    var next = area.scrollHeight;
    if (next > 0) area.style.height = next + 2 + "px";
  }

  function fitHandoffCells() {
    if (!handoffMockList) return;
    handoffMockList.querySelectorAll(".hm-cell:not(.hm-lab-input)").forEach(autoResizeHandoffCell);
  }

  function hmKey(index, field) { return index + ":" + field; }

  function hmUpdateHistoryButtons() {
    if (hmUndoBtn) hmUndoBtn.disabled = hmUndoStack.length === 0;
    if (hmRedoBtn) hmRedoBtn.disabled = hmRedoStack.length === 0;
  }

  function hmRecordEdit(index, field, before, after) {
    if (hmApplyingHistory || before === after) return;
    var last = hmUndoStack[hmUndoStack.length - 1];
    if (last && last.index === index && last.field === field && last.after === before) {
      last.after = after;
    } else {
      hmUndoStack.push({ index: index, field: field, before: before, after: after });
      if (hmUndoStack.length > 200) hmUndoStack.shift();
    }
    hmRedoStack = [];
    hmUpdateHistoryButtons();
  }

  function hmApplyEdit(entry, value) {
    if (!handoffMockList) return;
    var row = handoffMockList.querySelector('.hm-row[data-bed-idx="' + entry.index + '"]');
    var bed = beds[entry.index];
    if (!row || !bed) return;
    hmApplyingHistory = true;
    try {
      hmLastValues[hmKey(entry.index, entry.field)] = value;
      if (entry.field === "name") {
        var nameInput = row.querySelector(".hm-name-input");
        if (nameInput) nameInput.value = value;
        bed.name = value;
        row.setAttribute("data-search", value + " " + bed.patient);
      } else {
        var field = row.querySelector('.hm-field[data-field="' + entry.field + '"]');
        var area = field && field.querySelector(".hm-cell");
        if (!field || !area) return;
        area.value = value;
        if (entry.field === "laboratorio") {
          renderMockLab(field.querySelector(".hm-lab"), value);
        } else {
          autoResizeHandoffCell(area);
        }
        syncHandoffCellInput(bed, entry.index, entry.field, value);
      }
    } finally {
      hmApplyingHistory = false;
    }
  }

  function hmUndo() {
    var entry = hmUndoStack.pop();
    if (!entry) return;
    hmApplyEdit(entry, entry.before);
    hmRedoStack.push(entry);
    hmUpdateHistoryButtons();
  }

  function hmRedo() {
    var entry = hmRedoStack.pop();
    if (!entry) return;
    hmApplyEdit(entry, entry.after);
    hmUndoStack.push(entry);
    hmUpdateHistoryButtons();
  }

  function applyMockFont(size) {
    if (handoffMockEl) handoffMockEl.style.setProperty("--handoff-mock-fs", size + "px");
  }

  function updateMockFontButtons() {
    if (!handoffFontSelect) return;
    var size = Number(handoffFontSelect.value) || HANDOFF_FONT_DEFAULT;
    var index = HANDOFF_FONT_SIZES.indexOf(size);
    if (index < 0) index = HANDOFF_FONT_SIZES.indexOf(HANDOFF_FONT_DEFAULT);
    if (handoffFontDown) handoffFontDown.disabled = index <= 0;
    if (handoffFontUp) handoffFontUp.disabled = index >= HANDOFF_FONT_SIZES.length - 1;
  }

  function setMockFont(size) {
    var next = Math.min(HANDOFF_FONT_SIZES[HANDOFF_FONT_SIZES.length - 1], Math.max(HANDOFF_FONT_SIZES[0], size));
    applyMockFont(next);
    if (handoffFontSelect) handoffFontSelect.value = String(next);
    updateMockFontButtons();
    fitHandoffCells();
  }

  function stepMockFont(direction) {
    if (!handoffFontSelect) return;
    var size = Number(handoffFontSelect.value) || HANDOFF_FONT_DEFAULT;
    var index = HANDOFF_FONT_SIZES.indexOf(size);
    if (index < 0) index = HANDOFF_FONT_SIZES.indexOf(HANDOFF_FONT_DEFAULT);
    var nextIndex = Math.min(HANDOFF_FONT_SIZES.length - 1, Math.max(0, index + direction));
    if (nextIndex === index) return;
    setMockFont(HANDOFF_FONT_SIZES[nextIndex]);
  }

  function initHandoffFontSelect() {
    if (!handoffFontSelect) return;
    if (!handoffFontSelect.options.length) {
      HANDOFF_FONT_SIZES.forEach(function (size) {
        var opt = document.createElement("option");
        opt.value = String(size);
        opt.textContent = String(size);
        handoffFontSelect.appendChild(opt);
      });
    }
    handoffFontSelect.value = String(HANDOFF_FONT_DEFAULT);
    handoffFontSelect.addEventListener("change", function () {
      var size = Number(handoffFontSelect.value) || HANDOFF_FONT_DEFAULT;
      setMockFont(size);
    });
    if (handoffFontDown) handoffFontDown.addEventListener("click", function () { stepMockFont(-1); });
    if (handoffFontUp) handoffFontUp.addEventListener("click", function () { stepMockFont(1); });
    updateMockFontButtons();
  }

  function autoHmColumns() {
    var scroller = handoffMockEl ? handoffMockEl.querySelector(".handoff-mock-scroll") : null;
    var avail = scroller && scroller.clientWidth > 0 ? scroller.clientWidth - 2 : 396;
    var compact = avail <= 640;
    var cama = compact ? 76 : 100;
    var weights = [1, 1.05, 1.05, 1.85];
    var sum = weights.reduce(function (total, value) { return total + value; }, 0);
    var unit = (avail - cama) / sum;
    var rest = weights.map(function (weight) { return Math.max(compact ? 72 : 60, Math.round(unit * weight)); });
    return [cama].concat(rest);
  }

  var hmColEls = [];

  function applyHmColumns(widths) {
    var w = (widths || autoHmColumns()).map(function (value) { return Math.round(value); });
    hmColWidths = widths ? w : null;
    hmColEls.forEach(function (col, index) {
      col.style.width = index < 5 ? w[index] + "px" : "";
    });
    var table = handoffMockList ? handoffMockList.querySelector(".hm-table") : null;
    if (table) {
      var scroller = handoffMockEl ? handoffMockEl.querySelector(".handoff-mock-scroll") : null;
      var compact = scroller && scroller.clientWidth > 0 && scroller.clientWidth <= 640;
      var minLast = Math.max(compact ? 116 : 80, w[4] || 0);
      var sum = 0;
      for (var i = 0; i < 5; i++) sum += w[i] || 0;
      table.style.minWidth = Math.round(sum + minLast) + "px";
    }
  }

  function refreshHmLayout() {
    if (!hmCustomCols) applyHmColumns(null);
    fitHandoffCells();
  }

  function setupHmResizer(handle, index) {
    handle.addEventListener("pointerdown", function (event) {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      try { handle.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
      var base = (hmColWidths || autoHmColumns()).slice();
      var startX = event.clientX;
      var startY = event.clientY;
      var startWidth = base[index];
      var min = index === 0 ? 34 : 58;
      function move(ev) {
        var next = base.slice();
        var delta = handoffMockEl && handoffMockEl.classList.contains("is-rotated") ? ev.clientY - startY : ev.clientX - startX;
        next[index] = Math.max(min, Math.round(startWidth + delta));
        hmCustomCols = true;
        applyHmColumns(next);
        fitHandoffCells();
      }
      function end() {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
      }
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
    });
    handle.addEventListener("dblclick", function (event) {
      event.preventDefault();
      hmCustomCols = false;
      hmColWidths = null;
      applyHmColumns(null);
      fitHandoffCells();
    });
  }

  function collectHandoffMockRows() {
    var rows = [];
    if (!handoffMockList) return rows;
    handoffMockList.querySelectorAll(".hm-row").forEach(function (row) {
      var nameInput = row.querySelector(".hm-name-input");
      var areas = row.querySelectorAll(".hm-cell");
      rows.push({
        name: (nameInput && nameInput.value.trim()) || T("CAMA"),
        cells: {
          afiliacion: (areas[0] && areas[0].value) || "",
          diagnosticos: (areas[1] && areas[1].value) || "",
          tratamiento: (areas[2] && areas[2].value) || "",
          laboratorio: (areas[3] && areas[3].value) || "",
          planes: (areas[4] && areas[4].value) || ""
        }
      });
    });
    return rows;
  }

  function buildHandoffMockPlain() {
    var rows = collectHandoffMockRows();
    var blocks = rows.map(function (row) {
      return [
        "=== " + row.name.toUpperCase() + " ===",
        "DATOS DE AFILIACIÓN",
        row.cells.afiliacion.trim() || "SIN DATOS",
        "DIAGNÓSTICOS",
        row.cells.diagnosticos.trim() || "SIN DATOS",
        "TRATAMIENTO",
        row.cells.tratamiento.trim() || "SIN DATOS",
        "LABORATORIO",
        row.cells.laboratorio.trim() || "SIN DATOS",
        "PLANES",
        row.cells.planes.trim() || "SIN DATOS"
      ].join("\n");
    });
    return ["ENTREGA DE GUARDIA — 30/12/2026", "PACIENTES: " + rows.length].join("\n") + "\n\n" + blocks.join("\n\n");
  }

  function buildHandoffMockMarkdown() {
    var rows = collectHandoffMockRows();
    function cell(value) {
      return (value.trim() || "SIN DATOS").split(/\r?\n/).map(function (line) { return line.trim(); }).join("<br>").replace(/\|/g, "\\|");
    }
    var lines = [
      "---",
      "tipo: entrega-guardia",
      "---",
      "",
      "# Entrega de guardia — 30/12/2026",
      "",
      "| Cama | Datos de afiliación | Diagnósticos | Tratamiento | Laboratorio | Planes |",
      "| --- | --- | --- | --- | --- | --- |"
    ];
    rows.forEach(function (row) {
      lines.push("| " + cell(row.name) + " | " + cell(row.cells.afiliacion) + " | " + cell(row.cells.diagnosticos) + " | " + cell(row.cells.tratamiento) + " | " + cell(row.cells.laboratorio) + " | " + cell(row.cells.planes) + " |");
    });
    return lines.join("\n") + "\n";
  }

  function escapeMockHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function mockHtmlMultiline(value) {
    var text = String(value || "").trim() || "SIN DATOS";
    return text.replace(/\r\n?/g, "\n").split("\n").map(escapeMockHtml).join("<br>");
  }

  function estimateMockWordHeight(rows, fontSize) {
    var lineHeightMm = fontSize * 1.2 * 0.3528;
    var colPercents = [8, 22, 22, 22, 26];
    var usableWidth = 297 - 16;
    var total = 7 + 5.5;
    rows.forEach(function (row) {
      var texts = [row.name, row.cells.afiliacion, row.cells.diagnosticos, row.cells.tratamiento, row.cells.planes];
      var maxLines = 1;
      texts.forEach(function (text, index) {
        var colWidthMm = (usableWidth * colPercents[index]) / 100 - 2.4;
        var charsPerLine = Math.max(4, Math.floor(colWidthMm / (fontSize * 0.52 * 0.3528)));
        var lines = (String(text || "").trim() || "SIN DATOS").replace(/\r\n?/g, "\n").split("\n").reduce(function (sum, line) {
          return sum + Math.max(1, Math.ceil(line.length / charsPerLine));
        }, 0);
        maxLines = Math.max(maxLines, lines);
      });
      total += maxLines * lineHeightMm + 1.8;
    });
    return total;
  }

  function buildHandoffMockWordHtml() {
    var rows = collectHandoffMockRows();
    var fontSize = 8;
    var titleSize = 10;
    var cols = [6, 13, 15, 15, 31, 20].map(function (pct) { return '<col style="width:' + pct + '%">'; }).join("");
    var headers = [T("Cama"), T("Datos de afiliación"), T("Diagnósticos"), T("Tratamiento"), T("Laboratorio"), T("Planes")].map(function (label) { return "<th>" + escapeMockHtml(label) + "</th>"; }).join("");
    var bodyRows = rows.map(function (row) {
      var cells = [row.name, row.cells.afiliacion, row.cells.diagnosticos, row.cells.tratamiento]
        .map(function (text) { return "<td>" + mockHtmlMultiline(text) + "</td>"; })
        .join("");
      var groups = splitMockLabGroups(row.cells.laboratorio);
      var labHtml = groups.length
        ? groups.map(function (group, index) {
            var border = index < groups.length - 1 ? "border-bottom:0.5pt solid #c8c8c8;padding-bottom:0.5pt;margin-bottom:0.5pt;" : "";
            return '<div style="' + border + '">' + escapeMockHtml(group.join(" · ")) + "</div>";
          }).join("")
        : mockHtmlMultiline(row.cells.laboratorio);
      var planes = "<td>" + mockHtmlMultiline(row.cells.planes) + "</td>";
      return "<tr>" + cells + '<td style="font-size:7pt;line-height:1.2;">' + labHtml + "</td>" + planes + "</tr>";
    }).join("\n");
    var subtitle = "30/12/2026 · " + rows.length + (rows.length === 1 ? " CAMA" : " CAMAS");
    return [
      '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">',
      "<head>",
      '<meta http-equiv="Content-Type" content="text/html; charset=utf-8">',
      "<title>Entrega de guardia — 30/12/2026</title>",
      "<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->",
      "<style>",
      "@page WordSection1 { size: 841.9pt 595.3pt; mso-page-orientation: landscape; margin: 22.68pt 22.68pt 22.68pt 22.68pt; }",
      "div.WordSection1 { page: WordSection1; }",
      "@page { size: A4 landscape; margin: 8mm; }",
      "body { font-family: Arial, Helvetica, sans-serif; color: #111111; margin: 0; }",
      "h1 { font-size: " + titleSize + "pt; margin: 0 0 1pt 0; letter-spacing: 0.2pt; }",
      ".sub { font-size: 9pt; color: #444444; margin: 0 0 3pt 0; }",
      "table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: " + fontSize + "pt; line-height: 1.2; }",
      "th { background: #e6e6e6; border: 0.5pt solid #555555; text-align: left; text-transform: uppercase; letter-spacing: 0.2pt; padding: 2pt 3pt; vertical-align: bottom; font-size: 8pt; }",
      "td { border: 0.5pt solid #555555; vertical-align: top; padding: 2pt 3pt; white-space: pre-wrap; word-wrap: break-word; }",
      "tr { page-break-inside: avoid; }",
      "</style>",
      "</head>",
      "<body>",
      '<div class="WordSection1">',
      "<h1>ENTREGA DE GUARDIA — 30/12/2026</h1>",
      '<div class="sub">' + escapeMockHtml(subtitle) + "</div>",
      "<table>",
      "<colgroup>" + cols + "</colgroup>",
      "<thead><tr>" + headers + "</tr></thead>",
      "<tbody>" + (bodyRows || '<tr><td colspan="6">SIN DATOS</td></tr>') + "</tbody>",
      "</table>",
      "</div>",
      "</body>",
      "</html>"
    ].join("\n");
  }

  function mockWordFontSize() {
    return 8;
  }

  function mockDocxLabCell(width, text) {
    var groups = splitMockLabGroups(text);
    var runProps = mockDocxRunProps(14, false, false, null);
    var paragraphs = groups.length
      ? groups.map(function (group, index) {
          var border = index < groups.length - 1 ? '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="C8C8C8"/></w:pBdr>' : "";
          return '<w:p><w:pPr>' + border + '<w:spacing w:before="0" w:after="20" w:line="240" w:lineRule="auto"/></w:pPr><w:r>' + runProps + '<w:t xml:space="preserve">' + escapeMockXml(group.join(" · ")) + "</w:t></w:r></w:p>";
        }).join("")
      : mockDocxCellParagraphs("SIN DATOS", 14, false, false, null);
    return '<w:tc><w:tcPr><w:tcW w:w="' + width + '" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>' + paragraphs + "</w:tc>";
  }

  function escapeMockXml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function sanitizeMockXml(value) {
    return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\t/g, "  ");
  }

  var MOCK_CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var value = i;
      for (var bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
      table[i] = value >>> 0;
    }
    return table;
  })();

  function mockCrc32(data) {
    var crc = 0xffffffff;
    for (var i = 0; i < data.length; i++) crc = MOCK_CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function createMockStoredZip(entries, date) {
    var encoder = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var dosTime = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | (Math.floor(date.getSeconds() / 2) & 0x1f);
    var dosDate = (((Math.max(1980, date.getFullYear()) - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f);
    var offset = 0;
    entries.forEach(function (entry) {
      var nameBytes = encoder.encode(entry.name);
      var data = entry.data;
      var crc = mockCrc32(data);
      var local = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      localParts.push(local, data);
      var central = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);
      centralParts.push(central);
      offset += local.length + data.length;
    });
    var centralSize = centralParts.reduce(function (sum, part) { return sum + part.length; }, 0);
    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    var out = new Uint8Array(offset + centralSize + end.length);
    var cursor = 0;
    localParts.concat(centralParts, [end]).forEach(function (part) {
      out.set(part, cursor);
      cursor += part.length;
    });
    return out;
  }

  function mockDocxRunProps(halfPoints, bold, caps, color) {
    return "<w:rPr>" +
      '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>' +
      (bold ? "<w:b/>" : "") +
      (caps ? "<w:caps/>" : "") +
      (color ? '<w:color w:val="' + color + '"/>' : "") +
      '<w:sz w:val="' + halfPoints + '"/><w:szCs w:val="' + halfPoints + '"/>' +
      "</w:rPr>";
  }

  function mockDocxCellParagraphs(text, halfPoints, bold, caps, color) {
    var raw = sanitizeMockXml(String(text || "").trim() || "SIN DATOS").replace(/\r\n?/g, "\n");
    var runProps = mockDocxRunProps(halfPoints, bold, caps, color);
    return raw.split("\n").map(function (line) {
      return '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r>' + runProps + '<w:t xml:space="preserve">' + escapeMockXml(line) + "</w:t></w:r></w:p>";
    }).join("");
  }

  function mockDocxCell(width, text, halfPoints, opts) {
    opts = opts || {};
    var span = opts.gridSpan && opts.gridSpan > 1 ? '<w:gridSpan w:val="' + opts.gridSpan + '"/>' : "";
    var shading = opts.header ? '<w:shd w:val="clear" w:color="auto" w:fill="E6E6E6"/>' : "";
    var vAlign = opts.header ? "bottom" : "top";
    return '<w:tc><w:tcPr><w:tcW w:w="' + width + '" w:type="dxa"/>' + span + shading + '<w:vAlign w:val="' + vAlign + '"/></w:tcPr>' + mockDocxCellParagraphs(text, halfPoints, !!opts.header, !!opts.header) + "</w:tc>";
  }

  function buildHandoffMockDocx() {
    var rows = collectHandoffMockRows();
    var halfPoints = 16;
    var titleHalf = 20;
    var subHalf = 18;
    var pageW = 16838;
    var pageH = 11906;
    var margin = 454;
    var tableW = pageW - margin * 2;
    var pcts = [6, 13, 15, 15, 31, 20];
    var widths = [];
    var used = 0;
    for (var c = 0; c < pcts.length; c++) {
      var width = c === pcts.length - 1 ? tableW - used : Math.round((tableW * pcts[c]) / 100);
      used += width;
      widths.push(width);
    }
    var headers = [T("Cama"), T("Datos de afiliación"), T("Diagnósticos"), T("Tratamiento"), T("Laboratorio"), T("Planes")];
    var headerRow = "<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>" + headers.map(function (label, index) {
      return mockDocxCell(widths[index], label, halfPoints, { header: true });
    }).join("") + "</w:tr>";
    var bodyRows = rows.map(function (row) {
      var values = [row.name, row.cells.afiliacion, row.cells.diagnosticos, row.cells.tratamiento];
      var left = values.map(function (text, index) {
        return mockDocxCell(widths[index], text, halfPoints);
      }).join("");
      var lab = mockDocxLabCell(widths[4], row.cells.laboratorio);
      var planes = mockDocxCell(widths[5], row.cells.planes, halfPoints);
      return "<w:tr><w:trPr><w:cantSplit/></w:trPr>" + left + lab + planes + "</w:tr>";
    }).join("");
    var emptyRow = rows.length ? "" : "<w:tr><w:trPr><w:cantSplit/></w:trPr>" + mockDocxCell(tableW, "SIN DATOS", halfPoints, { gridSpan: 6 }) + "</w:tr>";
    var subtitle = "30/12/2026 · " + rows.length + (rows.length === 1 ? " CAMA" : " CAMAS");
    var border = function (name) { return '<w:' + name + ' w:val="single" w:sz="4" w:space="0" w:color="555555"/>'; };
    var grid = widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join("");
    var documentXml = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
      "<w:body>",
      '<w:p><w:pPr><w:spacing w:before="0" w:after="20"/></w:pPr><w:r>' + mockDocxRunProps(titleHalf, true) + '<w:t xml:space="preserve">' + escapeMockXml("ENTREGA DE GUARDIA — 30/12/2026") + "</w:t></w:r></w:p>",
      '<w:p><w:pPr><w:spacing w:before="0" w:after="40"/></w:pPr><w:r>' + mockDocxRunProps(subHalf, false, false, "444444") + '<w:t xml:space="preserve">' + escapeMockXml(subtitle) + "</w:t></w:r></w:p>",
      "<w:tbl>",
      '<w:tblPr><w:tblW w:w="' + tableW + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' + border("top") + border("left") + border("bottom") + border("right") + border("insideH") + border("insideV") + '</w:tblBorders><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="45" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="45" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>',
      "<w:tblGrid>" + grid + "</w:tblGrid>",
      headerRow,
      bodyRows || emptyRow,
      "</w:tbl>",
      '<w:sectPr><w:pgSz w:w="' + pageW + '" w:h="' + pageH + '" w:orient="landscape"/><w:pgMar w:top="' + margin + '" w:right="' + margin + '" w:bottom="' + margin + '" w:left="' + margin + '" w:header="0" w:footer="0" w:gutter="0"/><w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>',
      "</w:body>",
      "</w:document>"
    ].join("");
    var encoder = new TextEncoder();
    var iso = "2026-12-30T12:00:00.000Z";
    var entries = [
      { name: "[Content_Types].xml", data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>') },
      { name: "_rels/.rels", data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>') },
      { name: "word/document.xml", data: encoder.encode(documentXml) },
      { name: "word/styles.xml", data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="es-AR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>') },
      { name: "word/_rels/document.xml.rels", data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') },
      { name: "docProps/core.xml", data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Entrega de guardia — 30/12/2026</dc:title><dc:creator>Evolución AI</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + "</dcterms:modified></cp:coreProperties>") },
      { name: "docProps/app.xml", data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Evolución AI</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged><AppVersion>16.0000</AppVersion></Properties>') }
    ];
    return createMockStoredZip(entries, new Date());
  }

  function ensureBedHandoff(bed, index) {
    if (!bed.handoff) {
      var demo = HANDOFF_DEMO[index] || {};
      var nombre = demo.nombre || shortPatient(bed.patient).toUpperCase() || "SIN DATOS";
      bed.handoff = {
        afiliacion: [nombre]
          .concat(demo.afiliacion || ["CI: SIN DATOS", "FI: SIN DATOS", "VVP: SIN DATOS", "VVC: SIN DATOS", "SVD: SIN DATOS", "SNG: SIN DATOS"])
          .join("\n"),
        tratamiento: demo.tratamiento || "SIN DATOS",
        laboratorio: demo.laboratorio || "SIN DATOS"
      };
    }
    if (!bed.handoff.laboratorio) bed.handoff.laboratorio = "SIN DATOS";
    return bed.handoff;
  }

  function computeHandoffCells(bed, index) {
    var handoff = ensureBedHandoff(bed, index);
    var result = bed.result || { diagnostico: "", evolucion: "", plan: "" };
    handoff.afiliacion = window.EvolucionShared.syncAfiliacionWithPatient(handoff.afiliacion, bed.patient);
    handoff.diagnosticos = (result.diagnostico || "").trim() || "SIN DATOS";
    var futurePlan = (result.plan || "").trim();
    if (futurePlan) {
      futurePlan = window.EvolucionShared.condensePlan(
        window.EvolucionShared.cleanRetrospectivePlan(futurePlan).plan
      );
    }
    handoff.planes = window.EvolucionShared.joinHandoffPlanes(
      futurePlan,
      handoffPendingBlock(bed)
    );
    if (!handoff.tratamiento) handoff.tratamiento = "SIN DATOS";
    if (!handoff.laboratorio) handoff.laboratorio = "SIN DATOS";
    return {
      afiliacion: handoff.afiliacion,
      diagnosticos: handoff.diagnosticos,
      tratamiento: handoff.tratamiento,
      laboratorio: handoff.laboratorio,
      planes: handoff.planes
    };
  }

  function syncHandoffCellInput(bed, index, key, value) {
    ensureBedHandoff(bed, index)[key] = value;
    if (key === "diagnosticos") {
      bed.result.diagnostico = value;
      if (index === activeBed) {
        areaOf("diagnostico").value = value;
        markCopied("diagnostico", false);
        updateCounter("diagnostico");
        updatePlainText();
        updateChecklist();
        updateEmptyState();
        updateActiveChip();
        scheduleAutosize();
      }
    } else if (key === "planes") {
      var base = window.EvolucionShared.stripPendingBlockFromPlanes(value, handoffPendingBlock(bed));
      bed.handoff.planes = value;
      bed.result.plan = base;
      if (index === activeBed) {
        areaOf("plan").value = base;
        markCopied("plan", false);
        updateCounter("plan");
        updatePlainText();
        updateChecklist();
        updateEmptyState();
        updateActiveChip();
        scheduleAutosize();
      }
    } else if (key === "afiliacion") {
      var nextPatient = window.EvolucionShared.syncPatientWithAfiliacion(bed.patient, value);
      if (nextPatient !== bed.patient) {
        bed.patient = nextPatient;
        if (index === activeBed) {
          patientEl.value = nextPatient;
          renderBeds();
          updateActiveChip();
        }
      }
      bed.handoff.afiliacion = value;
    }
  }

  function splitMockLabGroups(value) {
    var raw = String(value || "").trim();
    if (!raw || /^sin\s+datos$/i.test(raw)) return [];
    return raw.split(/\r?\n/).map(function (line) {
      return line.split(/\s*[·•|;]\s*|\s{2,}/).map(function (item) { return item.trim(); }).filter(Boolean);
    }).filter(function (group) { return group.length > 0; });
  }

  function renderMockLab(container, value) {
    container.innerHTML = "";
    var groups = splitMockLabGroups(value);
    if (!groups.length) {
      var empty = document.createElement("span");
      empty.className = "hm-lab-empty";
      empty.textContent = String(value || "").trim() || "SIN DATOS";
      container.appendChild(empty);
      return;
    }
    groups.forEach(function (group) {
      var groupEl = document.createElement("div");
      groupEl.className = "hm-lab-group";
      group.forEach(function (item) {
        var chip = document.createElement("span");
        chip.className = "hm-lab-chip";
        var match = /^(\S+)\s+(.+)$/.exec(item);
        if (match) {
          var b = document.createElement("b");
          b.textContent = match[1];
          chip.appendChild(b);
          chip.appendChild(document.createTextNode(" " + match[2]));
        } else {
          chip.textContent = item;
        }
        groupEl.appendChild(chip);
      });
      container.appendChild(groupEl);
    });
  }

  function openHandoffMock() {
    if (!handoffMockEl || !handoffMockList) return;
    snapshotActiveBed();
    hmUndoStack = [];
    hmRedoStack = [];
    hmLastValues = {};
    hmUpdateHistoryButtons();
    var costEl = $("handoffMockCost");
    if (costEl) {
      var inputTokens = beds.reduce(function (sum, bed) {
        return sum + Math.ceil(((bed.input || "").length + (bed.patient || "").length) / 4);
      }, 0);
      var handoffCost = window.EvolucionShared.estimateCostUsd("gemini-2.5-flash", inputTokens, beds.length * 600);
      costEl.textContent = handoffCost === null ? "" : TF("Costo est. {cost}", { cost: window.EvolucionShared.formatUsd(handoffCost) });
    }
    handoffMockList.innerHTML = "";
    hmColEls = [];
    var table = document.createElement("table");
    table.className = "hm-table";
    var colgroup = document.createElement("colgroup");
    for (var c = 0; c < 6; c++) {
      var col = document.createElement("col");
      colgroup.appendChild(col);
      hmColEls.push(col);
    }
    table.appendChild(colgroup);
    var thead = document.createElement("thead");
    var head = document.createElement("tr");
    head.className = "hm-head";
    var headCells = [];
    [T("Cama"), T("Datos de afiliación"), T("Diagnósticos"), T("Tratamiento"), T("Laboratorio"), T("Planes")].forEach(function (label) {
      var th = document.createElement("th");
      th.className = "hm-th";
      th.textContent = label;
      head.appendChild(th);
      headCells.push(th);
    });
    for (var i = 0; i < 5; i++) {
      var resizer = document.createElement("div");
      resizer.className = "hm-resizer";
      resizer.setAttribute("data-col", String(i));
      resizer.title = T("Arrastrá para cambiar el ancho de la columna (doble toque: restablecer)");
      resizer.setAttribute("aria-label", T("Cambiar ancho de columna"));
      setupHmResizer(resizer, i);
      headCells[i].appendChild(resizer);
    }
    thead.appendChild(head);
    table.appendChild(thead);
    var tbody = document.createElement("tbody");
    table.appendChild(tbody);
    handoffMockList.appendChild(table);
    beds.forEach(function (bed, index) {
      var cells = computeHandoffCells(bed, index);
      var patient = bed.patient;
      var row = document.createElement("tr");
      row.className = "hm-row";
      row.setAttribute("data-bed-idx", String(index));
      row.setAttribute("data-search", bed.name + " " + patient);
      var bedTd = document.createElement("td");
      bedTd.className = "hm-bed";
      var bedCell = document.createElement("div");
      bedCell.className = "hm-bed-inner";
      var nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.className = "hm-name-input";
      nameInput.value = bed.name;
      nameInput.spellcheck = false;
      nameInput.setAttribute("title", T("Editar nombre de la cama"));
      nameInput.setAttribute("aria-label", TF("Nombre de la cama {name}", { name: bed.name }));
      hmLastValues[hmKey(index, "name")] = nameInput.value;
      nameInput.addEventListener("input", function () {
        var before = hmLastValues[hmKey(index, "name")] || "";
        hmRecordEdit(index, "name", before, nameInput.value);
        hmLastValues[hmKey(index, "name")] = nameInput.value;
        var cleaned = nameInput.value.trim();
        if (!cleaned) return;
        bed.name = cleaned;
        row.setAttribute("data-search", cleaned + " " + patient);
      });
      bedCell.appendChild(nameInput);
      var openRowBtn = document.createElement("button");
      openRowBtn.type = "button";
      openRowBtn.className = "hm-open";
      openRowBtn.textContent = T("Ir →");
      openRowBtn.title = TF("Abrir este paciente en Evolución AI: {name}", { name: bed.name });
      openRowBtn.setAttribute("aria-label", TF("Abrir {name} en Evolución AI", { name: bed.name }));
      openRowBtn.addEventListener("click", function () {
        closeHandoffMock();
        if (activeBed !== index) {
          snapshotActiveBed();
          activeBed = index;
          renderBeds();
          loadBedToDom();
        }
        if (hasColumns(beds[activeBed].result)) {
          setResultTab("evolucion");
          setStage("resultado");
        } else {
          setStage("cargar");
        }
        if (window.scrollTo) window.scrollTo(0, 0);
        showToast("Abriendo " + bedChip(bed) + " en Evolución AI.");
      });
      bedCell.appendChild(openRowBtn);
      bedTd.appendChild(bedCell);
      row.appendChild(bedTd);
      ["afiliacion", "diagnosticos", "tratamiento", "laboratorio", "planes"].forEach(function (key) {
        var field = document.createElement("td");
        field.className = "hm-field";
        field.setAttribute("data-field", key);
        var label = document.createElement("div");
        label.className = "hm-label";
        label.textContent = { afiliacion: T("Datos de afiliación"), diagnosticos: T("Diagnósticos"), tratamiento: T("Tratamiento"), laboratorio: T("Laboratorio"), planes: T("Planes") }[key];
        var area = document.createElement("textarea");
        area.className = "hm-cell";
        area.spellcheck = false;
        area.setAttribute("aria-label", TF("{title} de {bed}", { title: label.textContent, bed: bed.name }));
        area.value = cells[key];
        hmLastValues[hmKey(index, key)] = area.value;
        field.appendChild(label);
        if (key === "laboratorio") {
          area.classList.add("hm-lab-input");
          var lab = document.createElement("div");
          lab.className = "hm-lab";
          renderMockLab(lab, area.value);
          lab.addEventListener("click", function () {
            field.classList.add("is-editing");
            area.focus();
          });
          area.addEventListener("blur", function () {
            field.classList.remove("is-editing");
            renderMockLab(lab, area.value);
          });
          field.appendChild(lab);
        }
        area.addEventListener("input", function () {
          var before = hmLastValues[hmKey(index, key)] || "";
          hmRecordEdit(index, key, before, area.value);
          hmLastValues[hmKey(index, key)] = area.value;
          if (key !== "laboratorio") autoResizeHandoffCell(area);
          syncHandoffCellInput(bed, index, key, area.value);
        });
        field.appendChild(area);
        row.appendChild(field);
      });
      tbody.appendChild(row);
    });
    handoffMockEl.classList.remove("is-collapsed");
    handoffCollapse.reset();
    handoffMockEl.classList.remove("is-rotated");
    var hmScroll = handoffMockEl.querySelector(".handoff-mock-scroll");
    if (hmScroll) hmScroll.scrollTop = 0;
    var fullBtn = $("handoffMockFull");
    if (fullBtn) fullBtn.textContent = T("Ampliar");
    handoffMockEl.hidden = false;
    setMockFont(Number(handoffFontSelect && handoffFontSelect.value) || HANDOFF_FONT_DEFAULT);
    applyHmColumns(hmColWidths);
    refreshHmLayout();
    requestAnimationFrame(refreshHmLayout);
  }

  function closeHandoffMock() {
    if (!handoffMockEl) return;
    handoffMockEl.hidden = true;
    handoffMockEl.classList.remove("is-collapsed");
  }

  var handoffCollapse = makeCollapseController({ collapseAfter: 24, expandAt: 16, hysteresis: 6, cooldownMs: 150, minScrollable: 40 });
  function applyHandoffCollapsed(collapsed) {
    handoffMockEl.classList.toggle("is-collapsed", collapsed);
    if (collapsed) closeHandoffMore();
  }
  var handoffScrollNode = handoffMockEl ? handoffMockEl.querySelector(".handoff-mock-scroll") : null;
  if (handoffScrollNode) {
    handoffScrollNode.addEventListener("scroll", function () {
      var active = document.activeElement;
      var blocked = isEditableElement(active) && handoffScrollNode.contains(active);
      var collapsed = handoffCollapse.handle(
        handoffScrollNode.scrollTop,
        handoffScrollNode.scrollHeight,
        handoffScrollNode.clientHeight,
        Date.now(),
        blocked
      );
      applyHandoffCollapsed(collapsed);
    }, { passive: true });
    handoffScrollNode.addEventListener("focusin", function (event) {
      if (isEditableElement(event.target)) {
        handoffCollapse.reset();
        applyHandoffCollapsed(false);
      }
    });
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", function () {
      if (!handoffMockEl || handoffMockEl.hidden) return;
      handoffCollapse.reset();
      applyHandoffCollapsed(false);
    });
  }
  var handoffRestoreBtn = $("handoffMockRestore");
  if (handoffRestoreBtn) {
    handoffRestoreBtn.addEventListener("click", function () {
      handoffCollapse.reset();
      applyHandoffCollapsed(false);
      if (handoffScrollNode) handoffScrollNode.scrollTop = 0;
    });
  }

  /* ---------- Lightbox y expandir ---------- */

  var plainExpandEl = $("plainExpand");
  var plainExpandTextEl = $("plainExpandText");
  var lightboxEl = $("lightbox");
  var lightboxNameEl = $("lightboxName");
  var lightboxBodyEl = $("lightboxBody");

  function openPlainExpand() {
    plainExpandTextEl.value = buildPlainText();
    plainExpandEl.hidden = false;
  }

  function closePlainExpand() { plainExpandEl.hidden = true; }

  function openLightbox(photoEl) {
    var card = photoEl.closest(".evolucion-thumb");
    var nameEl = card ? card.querySelector(".evolucion-thumb-name") : null;
    lightboxNameEl.textContent = nameEl ? nameEl.textContent : T("Foto del estudio");
    lightboxBodyEl.innerHTML = "";
    var img = photoEl.querySelector("img");
    if (!img) {
      var paper = photoEl.querySelector(".paper");
      if (!paper) return;
      var clone = paper.cloneNode(true);
      clone.classList.add("paper-big");
      clone.addEventListener("click", function () { clone.classList.toggle("is-zoomed"); });
      lightboxBodyEl.appendChild(clone);
      lightboxEl.hidden = false;
      return;
    }
    var cloneImg = document.createElement("img");
    cloneImg.src = img.src;
    cloneImg.alt = img.alt || "";
    cloneImg.className = "lightbox-photo";
    cloneImg.addEventListener("click", function () { cloneImg.classList.toggle("is-zoomed"); });
    lightboxBodyEl.appendChild(cloneImg);
    lightboxEl.hidden = false;
  }

  function closeLightbox() { lightboxEl.hidden = true; }

  /* ---------- Límites de texto ---------- */

  function syncLimitControls() {
    document.querySelectorAll(".evolucion-limit-row").forEach(function (row) {
      var key = row.getAttribute("data-key");
      var input = row.querySelector(".evolucion-limit-input");
      var unit = row.querySelector(".evolucion-limit-unit");
      var disabled = LIMITS[key].enabled === false;
      input.value = LIMITS[key].limit;
      input.disabled = disabled;
      unit.value = LIMITS[key].unit;
      unit.disabled = disabled;
    });
    document.querySelectorAll(".evolucion-col-head .evolucion-limit-toggle").forEach(function (btn) {
      var key = btn.getAttribute("data-limit-key");
      if (!key || !LIMITS[key]) return;
      var on = LIMITS[key].enabled !== false;
      btn.setAttribute("aria-checked", on ? "true" : "false");
      btn.classList.toggle("is-off", !on);
    });
    var master = $("limitsEnabledToggle");
    if (master) {
      var enabledCount = KEYS.filter(function (key) { return LIMITS[key].enabled !== false; }).length;
      var all = enabledCount === KEYS.length;
      var any = enabledCount > 0;
      master.setAttribute("aria-checked", all ? "true" : any ? "mixed" : "false");
    }
  }

  function setLimitsOpen(open) {
    limitsPanel.classList.toggle("is-open", open);
    limitsBtn.classList.toggle("is-active", open);
    limitsBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) setStage("cargar");
  }

  /* ---------- Eventos ---------- */

  document.querySelectorAll(".evolucion-nav-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var nav = btn.getAttribute("data-nav");
      if (nav === "entrada") {
        setStage("cargar");
        return;
      }
      if (nav === "recorrida" || nav === "pendientes") {
        setStage(nav);
        return;
      }
      setResultTab(nav);
      setStage("resultado");
    });
  });

  var inputForChip = $("input");
  var thumbsForChip = $("thumbs");
  var tokenChipEl = $("tokenChip");
  function updateTokenChip() {
    if (!tokenChipEl) return;
    var text = inputForChip ? inputForChip.value : "";
    var images = thumbsForChip ? thumbsForChip.querySelectorAll(".evolucion-thumb").length : 0;
    if (!text.trim() && !images) {
      tokenChipEl.textContent = "";
      return;
    }
    var approx = Math.ceil(text.trim().length / 4) + images * 1000;
    var pct = ((approx / 1048576) * 100).toFixed(1).replace(".", ",");
    var chip = T("≈ ") + fmt(approx) + T(" tokens de entrada (estimado) · ") + pct + T(" % de 1.048.576");
    var outputTokens = 1200;
    var cost = window.EvolucionShared.estimateCostUsd("gemini-2.5-flash", approx, outputTokens);
    if (cost !== null) {
      chip += " · " + TF("costo est. ≈ {cost}", { cost: window.EvolucionShared.formatUsd(cost) });
    }
    tokenChipEl.textContent = chip;
  }
  if (inputForChip) inputForChip.addEventListener("input", updateTokenChip);
  if (inputEl) inputEl.addEventListener("input", function () { autosizeField(inputEl); });
  if (thumbsForChip && window.MutationObserver) new MutationObserver(updateTokenChip).observe(thumbsForChip, { childList: true });
  updateTokenChip();

  menuBtn.addEventListener("click", openMainMenu);
  if (newDayBtn) newDayBtn.addEventListener("click", startNewDay);
  document.addEventListener("click", function (event) {
    if (mockMenu.hidden) return;
    var target = event.target;
    if (mockMenu.contains(target) || target === menuBtn) return;
    closeMenu();
  });

  processBtn.addEventListener("click", processActive);
  processAllBtn.addEventListener("click", function () { void processAll("pending"); });
  shortenBtn.addEventListener("click", shortenOverLimit);
  if (galleryBtn) galleryBtn.addEventListener("click", openGalleryPicker);
  if (galleryInput) {
    galleryInput.addEventListener("change", function () {
      addPickedImages(galleryInput.files);
      galleryInput.value = "";
    });
  }
  exportAllBtn.addEventListener("click", openExportAll);
  exportAllEl.querySelectorAll("[data-close-export]").forEach(function (el) {
    el.addEventListener("click", closeExportAll);
  });
  if (handoffMockEl) {
    handoffMockEl.querySelectorAll("[data-close-handoff]").forEach(function (el) {
      el.addEventListener("click", closeHandoffMock);
    });
  }
  if (hmUndoBtn) hmUndoBtn.addEventListener("click", hmUndo);
  if (hmRedoBtn) hmRedoBtn.addEventListener("click", hmRedo);
  hmUpdateHistoryButtons();
  var handoffGenBtn = $("handoffMockGen");
  if (handoffGenBtn) {
    handoffGenBtn.addEventListener("click", function () {
      showToast(T("Generando con IA…"));
      setTimeout(function () {
        openHandoffMock();
        showToast("Entrega generada (demo): 3 camas.");
      }, 500);
    });
  }
  var handoffRefreshBtn = $("handoffMockRefresh");
  if (handoffRefreshBtn) {
    handoffRefreshBtn.addEventListener("click", function () {
      openHandoffMock();
      showToast("Camas actualizadas.");
    });
  }
  var handoffCopyBtn = $("handoffMockCopy");
  if (handoffCopyBtn) {
    handoffCopyBtn.addEventListener("click", function () {
      var text = buildHandoffMockPlain();
      copyViaClipboard(text, function () {
        handoffCopyBtn.textContent = T("¡Copiado!");
        handoffCopyBtn.classList.add("mod-cta");
        showToast("Entrega copiada al portapapeles (" + text.length + " caracteres).");
        setTimeout(function () {
          handoffCopyBtn.textContent = T("Copiar");
          handoffCopyBtn.classList.remove("mod-cta");
        }, 1500);
      }, function () {
        handoffCopyBtn.textContent = "Sin portapapeles";
        setTimeout(function () { handoffCopyBtn.textContent = T("Copiar"); }, 1800);
      });
    });
  }
  var handoffWaBtn = $("handoffMockWa");
  if (handoffWaBtn) {
    handoffWaBtn.addEventListener("click", function () {
      var rows = collectHandoffMockRows();
      if (!rows.length) { showToast("No hay camas para compartir."); return; }
      var text = whatsAppDashes(buildHandoffMockPlain());
      if (text.length > 1900) {
        if (typeof navigator.share === "function") { shareText(text, T("Entrega de guardia")); return; }
        copyViaClipboard(text, function () {
          showToast(T("El texto supera ~2.000 caracteres: WhatsApp podría cortarlo. Quedó copiado; pegalo en WhatsApp."));
        });
        return;
      }
      window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
      showToast("Abriendo WhatsApp con la entrega (guiones en vez de viñetas)…");
    });
  }
  var handoffNoteBtn = $("handoffMockNote");
  if (handoffNoteBtn) {
    handoffNoteBtn.addEventListener("click", function () {
      try {
        var markdown = buildHandoffMockMarkdown();
        var blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = "26-12-30 Entrega de guardia.md";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        showToast("Nota guardada: Evoluciones/26-12-30 Entrega de guardia.md (descargada en el mockup).");
      } catch (e) {
        showToast("No se pudo descargar la nota en el mockup.");
      }
    });
  }
  var handoffBackBtn = $("handoffMockBack");
  if (handoffBackBtn) handoffBackBtn.addEventListener("click", function () { closeHandoffMock(); });
  var handoffMoreBtn = $("handoffMockMore");
  var handoffActionsEl = document.querySelector(".handoff-mock-actions");
  function closeHandoffMore() {
    if (handoffActionsEl) handoffActionsEl.classList.remove("is-menu-open");
    if (handoffMoreBtn) handoffMoreBtn.setAttribute("aria-expanded", "false");
  }
  if (handoffMoreBtn) {
    handoffMoreBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      if (!handoffActionsEl) return;
      var open = handoffActionsEl.classList.toggle("is-menu-open");
      handoffMoreBtn.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", function (event) {
      if (!handoffActionsEl || !handoffActionsEl.classList.contains("is-menu-open")) return;
      var menu = $("handoffMockMoreMenu");
      if (menu && menu.contains(event.target)) return;
      if (event.target === handoffMoreBtn) return;
      closeHandoffMore();
    });
  }
  ["handoffMockCopy", "handoffMockNote", "handoffMockRegen", "handoffMockUndo", "handoffMockRedo", "handoffMockRefresh", "handoffMockFull"].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener("click", closeHandoffMore);
  });
  var handoffRegenBtn = $("handoffMockRegen");
  if (handoffRegenBtn) {
    handoffRegenBtn.addEventListener("click", function () {
      openHandoffMock();
      showToast("Entrega regenerada (demo): 3 camas.");
    });
  }

  var WORD_FILENAME = "26-12-30 Entrega de guardia.docx";
  var WORD_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  var wordMockEl = $("wordMock");
  var wordMockHtml = "";
  var wordMockDocx = null;
  var wordMockStatus = $("wordMockStatus");
  function setWordStatus(message, isError) {
    if (!wordMockStatus) return;
    wordMockStatus.textContent = message;
    wordMockStatus.classList.toggle("is-error", !!isError);
  }
  function wordBlobUrl(mime) {
    var blob = new Blob(["\uFEFF" + wordMockHtml], { type: mime || "application/msword" });
    return URL.createObjectURL(blob);
  }
  function openWordPreview() {
    try {
      wordMockHtml = buildHandoffMockWordHtml();
      wordMockDocx = buildHandoffMockDocx();
      var frame = $("wordMockPreview");
      if (frame) frame.srcdoc = wordMockHtml;
      setWordStatus("Vista previa aproximada. El archivo .docx es Word estándar (OOXML): se abre en Word, LibreOffice, Google Docs, Pages o WPS. Si tu entorno bloquea la descarga, usá “Abrir en pestaña” o “Copiar HTML”.", false);
      wordMockEl.hidden = false;
    } catch (e) {
      showToast("No se pudo preparar el Word en el mockup.");
    }
  }
  function closeWordPreview() {
    if (wordMockEl) wordMockEl.hidden = true;
  }
  var handoffWordBtn = $("handoffMockWord");
  if (handoffWordBtn) handoffWordBtn.addEventListener("click", openWordPreview);
  if (wordMockEl) {
    wordMockEl.querySelectorAll("[data-close-word]").forEach(function (el) {
      el.addEventListener("click", closeWordPreview);
    });
    $("wordMockDownload").addEventListener("click", function () {
      try {
        var bytes = wordMockDocx || buildHandoffMockDocx();
        var blob = new Blob([bytes], { type: WORD_MIME });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = WORD_FILENAME;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
        setWordStatus("Descarga iniciada: " + WORD_FILENAME + " (.docx estándar, A4 horizontal, márgenes 8 mm, 1 hoja). Si tu navegador no muestra el archivo, usá “Abrir en pestaña”.", false);
        showToast("Word (.docx) exportado: " + WORD_FILENAME + " (A4 horizontal, márgenes 8 mm, 1 hoja).");
      } catch (e) {
        setWordStatus("No se pudo iniciar la descarga en este entorno. Probá “Abrir en pestaña” o “Copiar HTML”.", true);
      }
    });
    $("wordMockOpen").addEventListener("click", function () {
      var url = wordBlobUrl("text/html;charset=utf-8");
      var win = null;
      try { win = window.open(url, "_blank"); } catch (e) { win = null; }
      if (win) {
        setWordStatus("Vista previa HTML abierta en pestaña nueva (el .docx descargado es el archivo Word estándar).", false);
      } else {
        setWordStatus("El navegador bloqueó la pestaña nueva. Usá “Descargar .docx” o “Copiar HTML”.", true);
      }
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    });
    $("wordMockCopyHtml").addEventListener("click", function () {
      copyViaClipboard(wordMockHtml, function () {
        setWordStatus("HTML de la vista previa copiado al portapapeles.", false);
      }, function () {
        setWordStatus("No se pudo copiar automáticamente. Usá “Descargar .docx” o “Abrir en pestaña”.", true);
      });
    });
  }
  initHandoffFontSelect();
  var handoffFullBtn = $("handoffMockFull");
  if (handoffFullBtn) {
    handoffFullBtn.addEventListener("click", function () {
      var rotated = handoffMockEl.classList.toggle("is-rotated");
      handoffFullBtn.textContent = rotated ? T("Normal") : T("Ampliar");
      refreshHmLayout();
      setTimeout(refreshHmLayout, 40);
      setTimeout(refreshHmLayout, 380);
    });
  }
  window.addEventListener("resize", function () {
    if (!handoffMockEl || handoffMockEl.hidden) return;
    if (handoffMockEl.classList.contains("is-rotated") && window.innerWidth > window.innerHeight) {
      handoffMockEl.classList.remove("is-rotated");
      if (handoffFullBtn) handoffFullBtn.textContent = T("Ampliar");
    }
    refreshHmLayout();
  });

  var handoffToolbarBtn = $("handoffBtn");
  if (handoffToolbarBtn) handoffToolbarBtn.addEventListener("click", openHandoffMock);
  $("exportAllCopy").addEventListener("click", function () {
    var btn = $("exportAllCopy");
    copyViaClipboard(exportAllTextEl.value, function () {
      btn.textContent = T("¡Copiado!");
      showToast("Copiado.");
      setTimeout(function () { btn.textContent = T("Copiar todo"); }, 1500);
    });
  });
  $("exportAllWhatsApp").addEventListener("click", function () {
    var text = exportAllTextEl.value.trim();
    if (!text) { showToast(T("No hay evoluciones procesadas para exportar.")); return; }
    var dashed = whatsAppDashes(text);
    if (dashed.length > 1900) {
      if (typeof navigator.share === "function") { shareText(dashed, "Evoluciones"); return; }
      copyViaClipboard(dashed, function () {
        showToast(T("El texto supera ~2.000 caracteres: WhatsApp podría cortarlo. Quedó copiado; pegalo en WhatsApp."));
      });
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(dashed), "_blank");
    showToast("Abriendo WhatsApp con todas las camas (guiones en vez de viñetas)…");
  });
  $("exportAllShare").addEventListener("click", function () {
    shareText(exportAllTextEl.value, "Evoluciones");
  });

  [processBtn, processAllBtn, shortenBtn, exportAllBtn, newDayBtn].forEach(function (btn) {
    btn.disabled = false;
  });

  var copyPlainEl = $("copyPlain");
  copyPlainEl.addEventListener("click", copyPlain);
  sharePlainBtn.addEventListener("click", sharePlain);
  var plainExpandBtn = $("plainExpandBtn");
  if (plainExpandBtn) plainExpandBtn.addEventListener("click", openPlainExpand);
  var plainNoteLinkEl = $("plainNoteLink");
  if (plainNoteLinkEl) plainNoteLinkEl.addEventListener("click", function (event) {
    event.preventDefault();
    if (!plainNoteLinkEl.getAttribute("data-path")) return;
    showToast(T("En Obsidian abriría la nota guardada en una pestaña nueva."));
  });
  plainExpandTextEl.addEventListener("input", function () {
    plainEl.value = plainExpandTextEl.value;
    syncPlainFromText();
    updatePlainText();
  });
  plainExpandEl.querySelectorAll("[data-close-plain]").forEach(function (el) {
    el.addEventListener("click", closePlainExpand);
  });
  $("plainExpandCopy").addEventListener("click", function () {
    var btn = $("plainExpandCopy");
    copyViaClipboard(plainExpandTextEl.value, function () {
      btn.textContent = T("¡Copiado!");
      showToast(T("Texto plano copiado."));
      setTimeout(function () { btn.textContent = T("Copiar todo"); }, 1500);
    });
  });

  document.querySelectorAll(".evolucion-col .evolucion-copy").forEach(function (btn) {
    var key = btn.closest(".evolucion-col").getAttribute("data-column");
    btn.addEventListener("click", function () { copyColumn(key); });
  });
  document.querySelectorAll('[data-column] .evolucion-col-text').forEach(function (area) {
    var key = area.closest(".evolucion-col").getAttribute("data-column");
    area.addEventListener("input", function () {
      markSaveState(true);
      markCopied(key, false);
      updateCounter(key);
      autosizeField(area);
    });
    area.addEventListener("blur", function () {
      commitHistorySnapshot("manual");
    });
    area.addEventListener("scroll", function () {
      var mirror = area.closest(".evolucion-col").querySelector(".evolucion-col-mirror");
      if (mirror && !mirror.hidden) mirror.scrollTop = area.scrollTop;
    });
  });

  function onPatientInput() {
    markSaveState(true);
    updatePlainText();
    updateActiveChip();
  }
  patientEl.addEventListener("input", onPatientInput);
  inputEl.addEventListener("input", function () {
    markSaveState(true);
    updateActiveChip();
  });

  plainEl.addEventListener("input", function () {
    autosizeField(plainEl);
    if (plainEditTimer) clearTimeout(plainEditTimer);
    plainEditTimer = setTimeout(function () {
      plainEditTimer = null;
      syncPlainFromText();
    }, 200);
  });
  plainEl.addEventListener("blur", function () {
    if (plainEditTimer) { clearTimeout(plainEditTimer); plainEditTimer = null; }
    syncPlainFromText();
    plainEditing = false;
    updatePlainText();
  });

  waBtn.addEventListener("click", function () {
    var raw = buildPlainText().trim();
    if (!raw) { showToast(T("No hay texto para enviar todavía.")); return; }
    var text = whatsAppDashes(raw);
    if (text.length > 1900) {
      if (typeof navigator.share === "function") { shareText(text, shareTitle()); return; }
      copyViaClipboard(text, function () {
        showToast(T("El texto supera ~2.000 caracteres: WhatsApp podría cortarlo. Quedó copiado; pegalo en WhatsApp."));
      });
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
    showToast("Abriendo WhatsApp con " + bedChip(beds[activeBed]) + " (guiones en vez de viñetas)…");
  });
  mailBtn.addEventListener("click", function () {
    var raw = buildPlainText().trim();
    if (!raw) { showToast(T("No hay texto para enviar todavía.")); return; }
    window.open("mailto:?subject=" + encodeURIComponent(shareTitle()) + "&body=" + encodeURIComponent(raw), "_blank");
    showToast("Abriendo el correo con asunto " + shareTitle() + "…");
  });

  thumbsEl.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var removeBtn = target.closest("[data-remove-thumb]");
    if (removeBtn) {
      var card = removeBtn.closest(".evolucion-thumb");
      if (card) card.remove();
      updateActiveChip();
      showToast("Imagen quitada.");
      return;
    }
    var photo = target.closest(".thumb-photo");
    if (photo && thumbsEl.contains(photo)) openLightbox(photo);
  });
  var savedLink = $("savedLink");
  savedLink.addEventListener("click", function (event) {
    event.preventDefault();
    showToast("En Obsidian abriría la nota guardada en una pestaña nueva.");
  });

  limitsBtn.addEventListener("click", function () {
    setLimitsOpen(!limitsPanel.classList.contains("is-open"));
  });
  document.querySelectorAll(".evolucion-limit-row").forEach(function (row) {
    var key = row.getAttribute("data-key");
    var input = row.querySelector(".evolucion-limit-input");
    var unit = row.querySelector(".evolucion-limit-unit");
    function apply() {
      var parsed = parseInt(input.value, 10);
      LIMITS[key].limit = isFinite(parsed) && parsed > 0 ? parsed : 0;
      LIMITS[key].unit = unit.value === "words" ? "words" : "chars";
      updateCounter(key);
      syncLimitControls();
    }
    input.addEventListener("input", apply);
    unit.addEventListener("change", apply);
  });
  document.querySelectorAll(".evolucion-col-head .evolucion-limit-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-limit-key");
      if (!key || !LIMITS[key]) return;
      var next = LIMITS[key].enabled === false;
      if (next && LIMITS[key].limit <= 0) {
        LIMITS[key].limit = DEFAULT_LIMITS[key].limit;
        LIMITS[key].unit = DEFAULT_LIMITS[key].unit;
      }
      LIMITS[key].enabled = next;
      updateCounter(key);
      syncLimitControls();
    });
  });
  var limitsEnabledToggle = $("limitsEnabledToggle");
  if (limitsEnabledToggle) {
    limitsEnabledToggle.addEventListener("click", function () {
      var allEnabled = KEYS.every(function (key) { return LIMITS[key].enabled !== false; });
      var next = !allEnabled;
      KEYS.forEach(function (key) {
        if (next && LIMITS[key].limit <= 0) {
          LIMITS[key].limit = DEFAULT_LIMITS[key].limit;
          LIMITS[key].unit = DEFAULT_LIMITS[key].unit;
        }
        LIMITS[key].enabled = next;
        updateCounter(key);
      });
      syncLimitControls();
    });
  }
  limitsReset.addEventListener("click", function () {
    KEYS.forEach(function (key) {
      LIMITS[key].limit = DEFAULT_LIMITS[key].limit;
      LIMITS[key].unit = DEFAULT_LIMITS[key].unit;
      LIMITS[key].enabled = true;
      updateCounter(key);
    });
    syncLimitControls();
    showToast(T("Límites restaurados: 500 / 2.500 / 1.000 caracteres."));
  });
  syncLimitControls();

  stopInline.addEventListener("click", requestStopAll);

  confirmOk.addEventListener("click", function () {
    var cb = confirmCallback;
    closeConfirm();
    if (cb) cb();
  });
  confirmCancel.addEventListener("click", closeConfirm);
  confirmMock.querySelectorAll("[data-close-confirm]").forEach(function (el) { el.addEventListener("click", closeConfirm); });

  renameOk.addEventListener("click", confirmRename);
  renameCancel.addEventListener("click", closeRenameOverlay);
  renameMock.querySelectorAll("[data-close-rename]").forEach(function (el) { el.addEventListener("click", closeRenameOverlay); });
  renameInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") { event.preventDefault(); confirmRename(); }
  });

  keyBtn.addEventListener("click", function () { showToast("En Obsidian abriría Ajustes → Evolución AI."); });
  if (NOKEY_PARAM) keyBanner.classList.remove("evolucion-hidden");

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (!exportAllEl.hidden) closeExportAll();
    if (!plainExpandEl.hidden) closePlainExpand();
    if (!lightboxEl.hidden) closeLightbox();
    if (!confirmMock.hidden) closeConfirm();
    if (!renameMock.hidden) closeRenameOverlay();
    if (wordMockEl && !wordMockEl.hidden) closeWordPreview();
    if (!mockMenu.hidden) closeMenu();
  });

  function openGalleryPicker() {
    if (!galleryInput) return;
    galleryInput.click();
  }

  function appendImageThumb(dataUrl, name) {
    var card = document.createElement("div");
    card.className = "evolucion-thumb";

    var photo = document.createElement("div");
    photo.className = "thumb-photo";
    var img = document.createElement("img");
    img.src = dataUrl;
    img.alt = name;
    photo.appendChild(img);
    card.appendChild(photo);

    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "evolucion-thumb-remove";
    remove.setAttribute("aria-label", T("Quitar imagen"));
    remove.setAttribute("data-remove-thumb", "");
    remove.textContent = "×";
    card.appendChild(remove);

    var nameEl = document.createElement("div");
    nameEl.className = "evolucion-thumb-name";
    nameEl.textContent = name;
    card.appendChild(nameEl);

    var label = document.createElement("div");
    label.className = "evolucion-thumb-label";
    label.textContent = T("Fecha del estudio");
    card.appendChild(label);

    var dateEl = document.createElement("input");
    dateEl.type = "date";
    dateEl.setAttribute("aria-label", T("Fecha de realización del estudio"));
    card.appendChild(dateEl);

    thumbsEl.appendChild(card);
  }

  function addPickedImages(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    var current = thumbsEl.querySelectorAll(".evolucion-thumb").length;
    var remaining = MAX_IMAGES - current;
    if (remaining <= 0) {
      showToast(TF("Máximo {max} imágenes por procesamiento.", { max: MAX_IMAGES }));
      return;
    }
    if (files.length > remaining) {
      showToast(TF("Máximo {max} imágenes por procesamiento.", { max: MAX_IMAGES }));
      files = files.slice(0, remaining);
    }
    files.forEach(function (file) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        showToast(T("El archivo no es una imagen."));
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        if (typeof reader.result !== "string") return;
        appendImageThumb(reader.result, file.name || T("imagen"));
          updateActiveChip();
        updateTokenChip();
        updateEmptyState();
      };
      reader.onerror = function () { showToast(T("No se pudo decodificar la imagen.")); };
      reader.readAsDataURL(file);
    });
  }

  var emptyProcessBtn = $("emptyProcess");
  var emptyDataBtn = $("emptyData");
  if (emptyProcessBtn) emptyProcessBtn.addEventListener("click", processActive);
  if (emptyDataBtn) emptyDataBtn.addEventListener("click", function () { setStage("cargar"); });

  var mainCollapse = makeCollapseController({ collapseAfter: 32, expandAt: 16, hysteresis: 8, cooldownMs: 160, minScrollable: 40 });
  function expandMainBars() {
    mainCollapse.reset();
    shell.classList.remove("is-topbar-collapsed");
  }
  window.addEventListener("scroll", function () {
    var y = window.scrollY || document.documentElement.scrollTop || 0;
    var narrow = window.matchMedia("(max-width: 760px)").matches;
    var blocked = !narrow && isEditableElement(document.activeElement) && shell.contains(document.activeElement);
    var collapsed = mainCollapse.handle(y, document.documentElement.scrollHeight, window.innerHeight, Date.now(), blocked);
    shell.classList.toggle("is-topbar-collapsed", collapsed);
  }, { passive: true });
  function isNarrowViewport() {
    return window.matchMedia("(max-width: 760px)").matches;
  }
  shell.addEventListener("focusin", function (event) {
    if (!isEditableElement(event.target)) return;
    if (isNarrowViewport()) return;
    expandMainBars();
  });
  shell.addEventListener("focusout", function () {
    if (isNarrowViewport()) return;
    mainCollapse.reset();
  });
  window.addEventListener("resize", function () {
    if (!isNarrowViewport()) expandMainBars();
  });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", function () {
    if (!isNarrowViewport()) expandMainBars();
  });

  function flashPrevButton(btn, original) {
    if (!btn) return;
    btn.textContent = T("¡Copiado!");
    if (btn.__flashTimer) clearTimeout(btn.__flashTimer);
    btn.__flashTimer = setTimeout(function () {
      btn.textContent = T(original);
      btn.__flashTimer = null;
    }, 1500);
  }

  async function pasteInputFromClipboard() {
    var text;
    try {
      text = await navigator.clipboard.readText();
    } catch (e) {
      showToast(T("No se pudo leer el portapapeles. Copia el texto y pégalo en el panel de Evolución AI."));
      return;
    }
    if (!text || !text.trim()) {
      showToast(T("El portapapeles está vacío."));
      return;
    }
    var cur = inputEl.value;
    inputEl.value = cur.trim() ? cur.replace(/\s+$/, "") + "\n" + text : text;
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
    inputEl.focus();
    try { inputEl.setSelectionRange(inputEl.value.length, inputEl.value.length); } catch (e) { /* ignore */ }
    inputEl.scrollTop = inputEl.scrollHeight;
    showToast(T("Pegado ✓"));
  }

  async function copyInputText() {
    if (!inputEl.value.trim()) {
      showToast(T("No hay datos para copiar."));
      return;
    }
    var btn = $("inputCopyBtn");
    try {
      await navigator.clipboard.writeText(inputEl.value);
      flashPrevButton(btn, "Copiar");
    } catch (e) {
      showToast(T("No se pudo copiar automáticamente. Selecciona el texto y copialo a mano."));
    }
  }

  function renderPendientes() {
    if (!pendingListEl) return;
    var bed = beds[activeBed];
    var items = bed && Array.isArray(bed.pendientes) ? bed.pendientes : [];
    pendingListEl.innerHTML = "";
    items.forEach(function (item) {
      var tag = document.createElement("li");
      tag.className = "evolucion-pending-tag" + (item.done ? " is-done" : "");
      tag.setAttribute("data-pending-id", item.id);
      var check = document.createElement("button");
      check.type = "button";
      check.className = "evolucion-pending-check";
      check.setAttribute("role", "checkbox");
      check.setAttribute("aria-checked", item.done ? "true" : "false");
      check.setAttribute("aria-label", item.done ? TF("Marcar como no hecho: {text}", { text: item.text }) : TF("Marcar como hecho: {text}", { text: item.text }));
      tag.appendChild(check);
      var span = document.createElement("span");
      span.className = "evolucion-pending-text";
      span.textContent = item.text;
      tag.appendChild(span);
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "evolucion-pending-remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", TF("Quitar pendiente: {text}", { text: item.text }));
      tag.appendChild(remove);
      pendingListEl.appendChild(tag);
    });
    if (pendingEmptyEl) pendingEmptyEl.style.display = items.length ? "none" : "";
    if (pendingCountEl) {
      if (items.length) {
        var done = items.filter(function (item) { return item.done; }).length;
        pendingCountEl.textContent = TF("{done} de {total} hechos", { done: done, total: items.length });
      } else {
        pendingCountEl.textContent = "";
      }
    }
  }

  function addPending() {
    if (!pendingInputEl) return;
    var text = pendingInputEl.value.trim();
    if (!text) {
      showToast(T("Escribí un pendiente para agregarlo."));
      return;
    }
    var bed = beds[activeBed];
    if (!bed) return;
    if (!Array.isArray(bed.pendientes)) bed.pendientes = [];
    bed.pendientes.push({
      id: "p-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
      text: text,
      done: false
    });
    pendingInputEl.value = "";
    renderPendientes();
    updateActiveChip();
    updateStaleBanner();
    showToast(T("Pendiente agregado."));
  }

  function loadDemoIntoActive() {
    if (busy) return;
    var bed = beds[activeBed];
    if (!bed) return;
    if (!bed.demoInput) return;
    inputEl.value = bed.demoInput;
    if (!patientEl.value.trim()) patientEl.value = bed.demoPatient || "";
    snapshotActiveBed();
    updateActiveChip();
    updateTokenChip();
    updatePlainText();
    scheduleAutosize();
    showToast(T("Datos de ejemplo cargados."));
  }
  var introExampleBtn = $("introExampleBtn");
  if (introExampleBtn) introExampleBtn.addEventListener("click", loadDemoIntoActive);
  if (staleUpdateBtn) staleUpdateBtn.addEventListener("click", function () { processActive(); });
  var inputPasteBtn = $("inputPasteBtn");
  if (inputPasteBtn) inputPasteBtn.addEventListener("click", function () { void pasteInputFromClipboard(); });
  var inputCopyBtn = $("inputCopyBtn");
  if (inputCopyBtn) inputCopyBtn.addEventListener("click", function () { void copyInputText(); });
  if (recorridaEl) recorridaEl.addEventListener("input", function () {
    var bed = beds[activeBed];
    if (bed) bed.recorrida = recorridaEl.value;
    markSaveState(true);
    updateActiveChip();
    updateStaleBanner();
  });
  if (recorridaToggle) recorridaToggle.addEventListener("click", function () {
    var bed = beds[activeBed];
    if (!bed) return;
    bed.includeRecorrida = bed.includeRecorrida === false;
    updateExtrasToggles();
    updateActiveChip();
    updateStaleBanner();
  });
  if (pendientesToggle) pendientesToggle.addEventListener("click", function () {
    var bed = beds[activeBed];
    if (!bed) return;
    bed.includePendientes = bed.includePendientes === false;
    updateExtrasToggles();
    updateActiveChip();
    updateStaleBanner();
  });
  var pendingForm = $("pendingForm");
  if (pendingForm) pendingForm.addEventListener("submit", function (event) {
    event.preventDefault();
    addPending();
  });
  if (pendingListEl) pendingListEl.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var tag = target.closest(".evolucion-pending-tag");
    if (!tag) return;
    var id = tag.getAttribute("data-pending-id");
    var bed = beds[activeBed];
    if (!id || !bed || !Array.isArray(bed.pendientes)) return;
    if (target.closest(".evolucion-pending-check")) {
      var item = bed.pendientes.find(function (entry) { return entry.id === id; });
      if (!item) return;
      item.done = !item.done;
      renderPendientes();
      updateActiveChip();
      updateStaleBanner();
    } else if (target.closest(".evolucion-pending-remove")) {
      bed.pendientes = bed.pendientes.filter(function (entry) { return entry.id !== id; });
      renderPendientes();
      updateActiveChip();
      updateStaleBanner();
      showToast(T("Pendiente eliminado."));
    }
  });


  /* ---------- Guardado, atajos y doble toque ---------- */

  function showSavedChip() {
    if (!saveChip) return;
    saveChip.textContent = T("Guardado ✓");
    saveChip.classList.remove("is-dirty");
    saveChip.classList.add("is-saved");
  }

  function markSaveState(dirty) {
    if (!saveChip) return;
    if (saveChipTimer) clearTimeout(saveChipTimer);
    if (dirty) {
      saveChip.textContent = T("Guardando…");
      saveChip.classList.add("is-dirty");
      saveChip.classList.remove("is-saved");
      saveChipTimer = setTimeout(function () {
        saveChipTimer = null;
        showSavedChip();
      }, 450);
    } else {
      showSavedChip();
    }
  }

  /* ---------- Historial, modo revisión y onboarding ---------- */

  function currentColumnsFromDom() {
    return {
      diagnostico: areaOf("diagnostico").value,
      evolucion: areaOf("evolucion").value,
      plan: areaOf("plan").value
    };
  }

  function commitHistorySnapshot(origin) {
    var bed = beds[activeBed];
    if (!bed) return;
    var cols = currentColumnsFromDom();
    if (!KEYS.some(function (key) { return cols[key].trim(); })) return;
    bed.history = window.EvolucionShared.pushHistory(bed.history, cols, origin || "manual");
    renderHistoryTools();
  }

  function historyOriginLabel(origin) {
    if (origin === "ia") return T("Generado por IA");
    if (origin === "dia") return T("Nuevo día (base)");
    if (origin === "restore") return T("Restaurado");
    return T("Cambio manual");
  }

  function formatHistoryTime(at) {
    try {
      return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return "";
    }
  }

  function renderHistoryTools() {
    var bed = beds[activeBed];
    var count = bed && Array.isArray(bed.history) ? bed.history.length : 0;
    if (undoBtn) undoBtn.disabled = count < 2;
    if (historyBtn) {
      historyBtn.textContent = T("Historial") + (count ? " (" + count + ")" : "");
      historyBtn.setAttribute("aria-expanded", historyOpen ? "true" : "false");
    }
    if (historyOpen) renderHistoryPanel();
  }

  function renderHistoryPanel() {
    if (!historyPanel) return;
    historyPanel.innerHTML = "";
    var bed = beds[activeBed];
    var history = bed && Array.isArray(bed.history) ? bed.history : [];
    var head = document.createElement("div");
    head.className = "evolucion-history-head";
    var title = document.createElement("div");
    title.className = "evolucion-history-title";
    title.textContent = T("Historial de versiones");
    head.appendChild(title);
    historyPanel.appendChild(head);
    if (!history.length) {
      var empty = document.createElement("div");
      empty.className = "evolucion-history-empty";
      empty.textContent = T("Todavía no hay versiones.");
      historyPanel.appendChild(empty);
      return;
    }
    for (var i = history.length - 1; i >= 0; i--) {
      (function (index) {
        var version = history[index];
        var prev = index > 0 ? history[index - 1].columns : { diagnostico: "", evolucion: "", plan: "" };
        var item = document.createElement("div");
        item.className = "evolucion-history-item";
        item.setAttribute("data-version", String(index));
        var meta = document.createElement("div");
        meta.className = "evolucion-history-meta";
        var left = document.createElement("div");
        left.style.display = "flex";
        left.style.alignItems = "center";
        left.style.gap = "6px";
        var time = document.createElement("span");
        time.textContent = formatHistoryTime(version.at);
        left.appendChild(time);
        var badge = document.createElement("span");
        badge.className = "evolucion-history-badge" + (version.origin === "ia" ? "" : " is-manual");
        badge.textContent = historyOriginLabel(version.origin);
        left.appendChild(badge);
        meta.appendChild(left);
        var restore = document.createElement("button");
        restore.type = "button";
        restore.className = "evolucion-history-restore";
        restore.textContent = T("Restaurar");
        restore.setAttribute("data-restore-version", String(index));
        meta.appendChild(restore);
        item.appendChild(meta);
        var diff = window.EvolucionShared.diffColumns(prev, version.columns);
        KEYS.forEach(function (key) {
          if (!window.EvolucionShared.hasChanges(diff[key])) return;
          var colTitle = document.createElement("div");
          colTitle.className = "evolucion-diff-col";
          colTitle.textContent = TITLES[key].toUpperCase();
          item.appendChild(colTitle);
          var box = document.createElement("div");
          box.className = "evolucion-diff";
          diff[key].forEach(function (line) {
            if (line.type === "same") return;
            var row = document.createElement("span");
            row.className = "diff-line " + (line.type === "del" ? "is-del" : "is-add" + (version.origin === "ia" ? " is-ai" : ""));
            row.textContent = (line.type === "del" ? "− " : "+ ") + line.text;
            box.appendChild(row);
          });
          item.appendChild(box);
        });
        historyPanel.appendChild(item);
      })(i);
    }
  }

  function applyVersionColumns(cols) {
    KEYS.forEach(function (key) {
      setColumn(key, cols[key] || "");
      markCopied(key, false);
    });
    var bed = beds[activeBed];
    if (bed) bed.result = { diagnostico: cols.diagnostico || "", evolucion: cols.evolucion || "", plan: cols.plan || "" };
    updatePlainText();
    updateChecklist();
    updateColumnReviews();
    renderHistoryTools();
  }

  function restoreHistory(index) {
    var bed = beds[activeBed];
    if (!bed || !Array.isArray(bed.history)) return;
    var target = bed.history[index];
    if (!target) return;
    applyVersionColumns(target.columns);
    bed.history = bed.history.slice(0, index + 1);
    renderHistoryTools();
    showToast(T("Versión restaurada."));
  }

  function undoHistory() {
    var bed = beds[activeBed];
    if (!bed || !Array.isArray(bed.history) || bed.history.length < 2) {
      showToast(T("No hay versiones para deshacer."));
      return;
    }
    var previous = bed.history[bed.history.length - 2];
    if (!previous) return;
    applyVersionColumns(previous.columns);
    bed.history = bed.history.slice(0, bed.history.length - 1);
    renderHistoryTools();
    showToast(T("Versión restaurada."));
  }

  function computeReviewViolations() {
    var source = inputEl ? inputEl.value : "";
    var hasImages = thumbsEl ? thumbsEl.querySelectorAll(".evolucion-thumb").length > 0 : false;
    return window.EvolucionShared.groundingViolations(currentColumnsFromDom(), source, hasImages);
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function buildReviewMirror(mirrorEl, text, violations) {
    mirrorEl.innerHTML = "";
    var tokens = [];
    violations.forEach(function (v) {
      if (v.token && tokens.indexOf(v.token) === -1) tokens.push(v.token);
    });
    tokens.sort(function (a, b) { return b.length - a.length; });
    if (!tokens.length) {
      mirrorEl.textContent = text;
      return;
    }
    var matcher = new RegExp("(" + tokens.map(escapeRegExp).join("|") + ")", "gi");
    var lookup = {};
    tokens.forEach(function (token) { lookup[token.toUpperCase()] = true; });
    var parts = text.split(matcher);
    parts.forEach(function (part) {
      if (!part) return;
      if (lookup[part.toUpperCase()]) {
        var mark = document.createElement("mark");
        mark.className = "evolucion-review-hit";
        mark.textContent = part;
        mirrorEl.appendChild(mark);
      } else {
        mirrorEl.appendChild(document.createTextNode(part));
      }
    });
    if (text.slice(-1) === "\n") mirrorEl.appendChild(document.createTextNode(" "));
  }

  function setReviewMode(enabled) {
    reviewMode = Boolean(enabled);
    if (reviewModeBtn) reviewModeBtn.setAttribute("aria-pressed", reviewMode ? "true" : "false");
    updateColumnReviews();
  }

  function updateColumnReviews() {
    var violations = reviewMode ? computeReviewViolations() : [];
    KEYS.forEach(function (key) {
      var colEl = col(key);
      var box = colEl.querySelector(".evolucion-col-review");
      var mirror = colEl.querySelector(".evolucion-col-mirror");
      var area = areaOf(key);
      var mine = violations.filter(function (v) { return v.column === key; });
      colEl.classList.toggle("has-ungrounded", reviewMode && mine.length > 0);
      colEl.classList.toggle("is-reviewing", reviewMode && mine.length > 0);
      if (box) {
        box.innerHTML = "";
        box.hidden = true;
      }
      if (!mirror) return;
      if (!reviewMode || !mine.length) {
        mirror.hidden = true;
        mirror.innerHTML = "";
        return;
      }
      mirror.hidden = false;
      buildReviewMirror(mirror, area ? area.value : "", mine);
      mirror.scrollTop = area ? area.scrollTop : 0;
    });
  }

  function confirmIfUngrounded(actionLabel, proceed) {
    var violations = computeReviewViolations();
    if (!violations.length) {
      proceed();
      return;
    }
    setReviewMode(true);
    var shown = violations.slice(0, 4).map(function (v) { return v.token; }).join(", ");
    var more = violations.length > 4 ? " (+" + (violations.length - 4) + ")" : "";
    openConfirm(
      T("Datos sin respaldo en el texto"),
      TF("{shown} ¿Querés {action} igual?", { shown: shown + more, action: T(actionLabel) }),
      T("Sí, continuar"),
      proceed
    );
  }

  if (reviewModeBtn) reviewModeBtn.addEventListener("click", function () {
    setReviewMode(!reviewMode);
  });
  if (historyBtn) historyBtn.addEventListener("click", function () {
    historyOpen = !historyOpen;
    historyPanel.classList.toggle("evolucion-hidden", !historyOpen);
    historyBtn.setAttribute("aria-expanded", historyOpen ? "true" : "false");
    if (historyOpen) renderHistoryPanel();
  });
  if (undoBtn) undoBtn.addEventListener("click", undoHistory);
  if (historyPanel) historyPanel.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var restore = target.closest("[data-restore-version]");
    if (!restore) return;
    restoreHistory(parseInt(restore.getAttribute("data-restore-version"), 10));
  });

  var ONB_KEY = "evolucion-onboarding-v1";
  function onboardingState() {
    try {
      var raw = localStorage.getItem(ONB_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") return parsed;
    } catch (e) { /* ignore */ }
    return { connect: false, example: false, panel: false, seen: false };
  }
  function saveOnboarding(state) {
    try { localStorage.setItem(ONB_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function updateOnboardingUI() {
    var state = onboardingState();
    var labels = { connect: "Conexión OK.", example: "Ejemplo cargado.", panel: "Panel abierto." };
    var steps = onboardingMock ? onboardingMock.querySelectorAll(".onboarding-step") : [];
    Array.prototype.forEach.call(steps, function (el) {
      var step = el.getAttribute("data-step");
      var key = step === "1" ? "connect" : step === "2" ? "example" : "panel";
      el.classList.toggle("is-done", Boolean(state[key]));
      var status = el.querySelector(".onboarding-step-status");
      if (status) status.textContent = state[key] ? "✓ " + T(labels[key]) : "";
    });
    var done = ["connect", "example", "panel"].filter(function (k) { return state[k]; }).length;
    var progress = $("onbProgress");
    if (progress) progress.textContent = TF("{done} de 3 pasos completados", { done: done });
  }
  function openOnboarding() {
    if (!onboardingMock) return;
    var state = onboardingState();
    if (!state.seen) {
      state.seen = true;
      saveOnboarding(state);
    }
    onboardingMock.hidden = false;
    updateOnboardingUI();
  }
  function closeOnboarding() {
    if (!onboardingMock) return;
    var active = document.activeElement;
    onboardingMock.hidden = true;
    if (active && onboardingMock.contains(active) && typeof active.blur === "function") active.blur();
  }
  if (onboardingMock) {
    onboardingMock.querySelectorAll("[data-close-onboarding]").forEach(function (el) {
      el.addEventListener("click", closeOnboarding);
    });
    $("onbClose").addEventListener("click", closeOnboarding);
    $("onbConnect").addEventListener("click", function () {
      var state = onboardingState();
      state.connect = true;
      saveOnboarding(state);
      updateOnboardingUI();
      showToast(T("Conexión OK (simulada)."));
    });
    $("onbExample").addEventListener("click", function () {
      loadDemoIntoActive();
      var state = onboardingState();
      state.example = true;
      saveOnboarding(state);
      updateOnboardingUI();
    });
    $("onbOpen").addEventListener("click", function () {
      var state = onboardingState();
      state.panel = true;
      saveOnboarding(state);
      updateOnboardingUI();
      closeOnboarding();
      setStage("cargar");
    });
  }

  /* ---------- Inicio ---------- */

  try { advancedMode = localStorage.getItem("evolucion-advanced-mode") === "1"; } catch (e) { advancedMode = false; }
  shell.classList.toggle("is-advanced", advancedMode);
  applyShareVisibility();
  syncLimitControls();
  renderBeds();
  loadBedToDom();
  setStage("cargar");
  setResultTab("evolucion");
  setQueueVisible(false);
  renderHistoryTools();
  updateColumnReviews();
  scheduleAutosize();
  document.addEventListener("keydown", function (event) {
    if (event.defaultPrevented) return;
    if (onboardingMock && !onboardingMock.hidden) return;
    var mod = event.metaKey || event.ctrlKey;
    if (mod && event.key === "Enter") {
      event.preventDefault();
      processActive();
      return;
    }
    if (!event.altKey || mod) return;
    if (isEditableElement(document.activeElement)) return;
    var key = (event.key || "").toLowerCase();
    if (key === "n") { event.preventDefault(); startNewDay(); }
    else if (key === "e") { event.preventDefault(); openHandoffMock(); }
    else if (key === "r") { event.preventDefault(); setReviewMode(!reviewMode); }
    else if (key === "z") { event.preventDefault(); undoHistory(); }
  });
  if (/[?&]onboarding=1/.test(location.search) || !onboardingState().seen) openOnboarding();
})();
