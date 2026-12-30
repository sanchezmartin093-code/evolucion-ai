export interface TemplateSystem {
  name: string;
  guide: string;
}

export interface TemplateStudyRule {
  system: string;
  pattern: string;
}

export interface ClinicalTemplate {
  id: string;
  name: string;
  specialty: string;
  description: string;
  systems: TemplateSystem[];
  omitEmpty: boolean;
  uppercase: boolean;
  leadWithChanges?: boolean;
  showClinicalDays?: boolean;
  instructions: string[];
  /** undefined = reglas por defecto; [] = sin reubicación de estudios. */
  studyRules?: TemplateStudyRule[];
  builtin: boolean;
  source: "builtin" | "vault";
  path?: string;
}

export const DEFAULT_TEMPLATE_ID = "martin";

export const DEFAULT_STUDY_RULES: TemplateStudyRule[] = [
  {
    system: "INFECCIOSO",
    pattern:
      "\\b(CULTIVO|UROCULTIVO|HEMOCULTIVO|PCR|PROCALCITONINA|SEROLOGIA|ANTIGENURIA|ANTIBIOGRAMA|HISOPADO|TEST RAPIDO)\\b",
  },
  {
    system: "HEMATOLÓGICO",
    pattern:
      "\\b(HEMOGRAMA|COAGULACION|TP|KPTT|INR|FERRITINA|HEMOGLOBINA|PLAQUETAS|LEUCOCITOS|HEMATOCRITO|FROTIS|RETICULOCITOS)\\b",
  },
  {
    system: "METABÓLICO",
    pattern:
      "\\b(GLUCEMIA|GLICEMIA|HBA1C|HEMOGLOBINA GLICOSILADA|PERFIL LIPIDICO|COLESTEROL|LDL|HDL|TRIGLICERIDOS|TSH|T4|T3|TIROIDEA|TIROIDES)\\b",
  },
  {
    system: "RENAL",
    pattern:
      "\\b(CREATININA|UREA|IONOGRAMA|SODIO|POTASIO|CLORO|SEDIMENTO URINARIO|CLEARANCE|FILTRADO GLOMERULAR|EGF)\\b",
  },
  {
    system: "ABDOMEN",
    pattern:
      "\\b(HEPATOGRAMA|GOT|GPT|TGO|TGP|BILIRRUBINA|FOSFATASA ALCALINA|ECOGRAFIA ABDOMINAL|ECO ABDOMINAL|TAC (DE )?ABDOMEN|RX (DE )?ABDOMEN|RADIOLOGIA (DE )?ABDOMEN|FUNCION HEPATICA|PERFIL HEPATICO)\\b",
  },
  {
    system: "HEMODINÁMICO",
    pattern:
      "\\b(TROPONINA|ECG|ELECTROCARDIOGRAMA|ECOCARDIOGRAMA|ECO CARDIOGRAMA|CATETERISMO|HEMODINAMIA|CORONARIOGRAFIA|CINECORONARIOGRAFIA|STENT|BNP|NT-PROBNP|HOLTER|ERGOMETRIA|ECO DOPPLER)\\b",
  },
  {
    system: "RESPIRATORIO",
    pattern:
      "\\b(GASOMETRIA|SATURACION|SAT O2|RX (DE )?TORAX|RADIOLOGIA (DE )?TORAX|TAC (DE )?TORAX|TAC TORACICO|ESPIROMETRIA|TORAX|PLEUROCENTESIS)\\b",
  },
  {
    system: "NEUROLÓGICO",
    pattern:
      "\\b(TAC (DE )?(CEREBRO|ENCEFALO|ENCEFALICA|CRANEO)|RMN|RESONANCIA|EEG|ELECTROENCEFALOGRAMA|PUNCION LUMBAR|LIQUIDO CEFALORRAQUIDEO)\\b",
  },
  {
    system: "QUIRÚRGICO",
    pattern: "\\b(ANATOMIA PATOLOGICA|BIOPSIA|CURACION|DRENAJE)\\b",
  },
];

const MARTIN_STUDY_RULES: TemplateStudyRule[] = [
  {
    system: "INFECCIOSO",
    pattern:
      "\\b(CULTIVO|UROCULTIVO|HEMOCULTIVO|PCR|PROCALCITONINA|SEROLOGIA|ANTIGENURIA|ANTIBIOGRAMA|HISOPADO|TEST RAPIDO|LEUCOCITOS|NEUTROFILOS|LINFOCITOS)\\b",
  },
  {
    system: "HEMATOLÓGICO",
    pattern:
      "\\b(HEMOGRAMA|COAGULACION|TP|KPTT|INR|FERRITINA|HEMOGLOBINA|PLAQUETAS|HEMATOCRITO|FROTIS|RETICULOCITOS)\\b",
  },
  ...DEFAULT_STUDY_RULES.filter(
    (rule) => !["INFECCIOSO", "HEMATOLÓGICO"].includes(rule.system),
  ),
];

const MARTIN_TEMPLATE: ClinicalTemplate = {
  id: "martin",
  name: "Clínica Médica — Formato Martín",
  specialty: "Clínica Médica",
  description:
    "Internación con los 9 sistemas detallados: hemodinámico con ecocardiograma, infeccioso con fórmula y cultivos cronológicos, metabólico con glicada, etc.",
  builtin: true,
  source: "builtin",
  omitEmpty: false,
  uppercase: true,
  studyRules: MARTIN_STUDY_RULES,
  systems: [
    {
      name: "NEUROLÓGICO",
      guide:
        "Estado de conciencia, orientación, lenguaje, fuerza y sensibilidad, reflejos, marcha; Glasgow si figura. Estudios (TAC, RMN, EEG) como sub-ítems.",
    },
    {
      name: "HEMODINÁMICO",
      guide:
        "Estable o inestable; usa o no vasoactivos (NORADRENALINA, ADRENALINA, DOBUTAMINA, LABETALOL) con dosis; hipo, hiper o normotenso; medicación con dosis y horario (EJ.: EN TRATAMIENTO CON TELMISARTÁN 80 MG/DÍA); ritmo sinusal o fibrilación auricular y FC. Sub-ítems: * ECOCARDIOGRAMA FECHA: AI, FE (%), TAPSE, SEPTUM (MM), MOTILIDAD, VÁLVULAS, PERICARDIO; * TROPONINAS.",
    },
    {
      name: "RESPIRATORIO",
      guide:
        "Eupneico o no; usa o no O2 (litros, FiO2 estimada); gasometría; intubado o no y parámetros; estudios (Rx o TAC de tórax, gasometría) como sub-ítems.",
    },
    {
      name: "INFECCIOSO",
      guide:
        "Temperatura; leucocitos y su tendencia, N%, L%; antibiótico como EN COBERTURA DE FOCO <XX> CON <ATB> D(<N>) (día de antibiótico si el texto lo permite); PCR y procalcitonina. Sub-ítems: * CULTIVOS en orden cronológico del más reciente al más antiguo; serologías y paneles.",
    },
    {
      name: "RENAL",
      guide:
        "Ritmo diurético; perfil renal normal o alterado y por qué (valores); electrolitos en rango o alterados; furosemida u otros diuréticos.",
    },
    {
      name: "HEMATOLÓGICO",
      guide:
        "Hb, Hto, crasis y heparina/anticoagulación; transfusiones con fecha. Sub-ítems: * HEMOGRAMA FECHA (Hb, Hto, plaquetas), * COAGULACIÓN FECHA.",
    },
    {
      name: "ABDOMEN",
      guide:
        "Blando o duro; hepatograma reciente; imágenes abdominales como sub-ítems.",
    },
    {
      name: "QUIRÚRGICO",
      guide:
        "Cuándo, quién y qué procedimiento se realizó; seguimiento de la misma.",
    },
    {
      name: "METABÓLICO",
      guide:
        "Disglicemias sí o no; unidades de insulina en 24 horas; perfil tiroideo; glicada (HbA1c).",
    },
  ],
  instructions: [
    "Ubicá leucocitos, fórmula (N%, L%) y cultivos en INFECCIOSO; Hb, Hto y plaquetas en HEMATOLÓGICO aunque vengan en el mismo hemograma.",
    "Los cultivos van en orden cronológico del más reciente al más antiguo.",
    "El día de antibiótico se escribe como D(<N>) en INFECCIOSO; si el texto no permite calcularlo, no lo inventes.",
  ],
};

const CLASICA_TEMPLATE: ClinicalTemplate = {
  id: "clasica",
  name: "Clínica Médica — Clásica",
  specialty: "Clínica Médica",
  description: "Los 9 sistemas originales del plugin, con el enrutamiento de estudios estándar.",
  builtin: true,
  source: "builtin",
  omitEmpty: false,
  uppercase: true,
  systems: [
    "NEUROLÓGICO",
    "HEMODINÁMICO",
    "RESPIRATORIO",
    "INFECCIOSO",
    "RENAL",
    "HEMATOLÓGICO",
    "METABÓLICO",
    "ABDOMEN",
    "QUIRÚRGICO",
  ].map((name) => ({ name, guide: "" })),
  instructions: [],
};

const UTI_TEMPLATE: ClinicalTemplate = {
  id: "uti",
  name: "Terapia Intensiva (UTI)",
  specialty: "Terapia Intensiva",
  description:
    "Soporte hemodinámico, ARM, sedoanalgesia, balance hídrico, nutrición y profilaxis.",
  builtin: true,
  source: "builtin",
  omitEmpty: false,
  uppercase: true,
  systems: [
    {
      name: "NEUROLÓGICO",
      guide: "Sedación y analgesia (RASS, CAM-ICU si figura), pupilas, Glasgow, delirio.",
    },
    {
      name: "HEMODINÁMICO",
      guide:
        "PAM, FC y ritmo; vasopresores e inotrópicos con dosis en MCG/KG/MIN; balance hídrico; perfusión.",
    },
    {
      name: "RESPIRATORIO",
      guide:
        "ARM: modo, VT, PEEP, FiO2, FR, PaFi; destete o extubación; intubado o no; gasometría.",
    },
    {
      name: "INFECCIOSO",
      guide: "Foco, días de antibiótico, cultivos, PCR, procalcitonina, temperatura.",
    },
    {
      name: "RENAL",
      guide: "Diuresis, balance hídrico, creatinina, electrolitos, TRRC o diuréticos.",
    },
    {
      name: "HEMATOLÓGICO",
      guide: "Hb, plaquetas, coagulación, transfusiones, profilaxis trombótica.",
    },
    {
      name: "METABÓLICO",
      guide: "Glucemia, insulina, electrolitos, perfil hepático y tiroideo si figura.",
    },
    {
      name: "NUTRICIÓN",
      guide: "Vía de alimentación, aporte calórico y proteico, tolerancia.",
    },
    {
      name: "QUIRÚRGICO",
      guide: "Procedimientos, herida, drenajes, día postoperatorio.",
    },
    {
      name: "PROFILAXIS",
      guide: "Profilaxis FAST-HUG: úlcera de estrés, trombosis, movilización, higiene.",
    },
  ],
  instructions: ["Usá dosis en MCG/KG/MIN para vasopresores e inotrópicos cuando figuren."],
};

const CIRUGIA_TEMPLATE: ClinicalTemplate = {
  id: "cirugia",
  name: "Cirugía General — Postoperatorio",
  specialty: "Cirugía General",
  description: "Día postoperatorio, herida quirúrgica, drenajes, tránsito intestinal, dieta y analgesia.",
  builtin: true,
  source: "builtin",
  omitEmpty: false,
  uppercase: true,
  systems: [
    {
      name: "QUIRÚRGICO",
      guide:
        "Día postoperatorio (DPO) y fecha de cirugía, procedimiento, herida quirúrgica, drenajes (débito y características), tránsito intestinal, dieta y analgesia.",
    },
    { name: "HEMODINÁMICO", guide: "Estable o inestable; tensión, FC, vasoactivos si los usa." },
    { name: "RESPIRATORIO", guide: "Eupneico o no, O2, saturación, Fisioterapia respiratoria." },
    { name: "INFECCIOSO", guide: "Temperatura, leucocitos, antibiótico y día, cultivos, PCR." },
    { name: "RENAL", guide: "Diuresis, creatinina, electrolitos, balance hídrico." },
    { name: "HEMATOLÓGICO", guide: "Hb, Hto, plaquetas, coagulación, transfusiones con fecha." },
    { name: "METABÓLICO", guide: "Glucemia e insulina, electrolitos, perfil hepático." },
    { name: "ABDOMEN", guide: "Blando o duro, dolor, hepatograma, imágenes." },
    { name: "NEUROLÓGICO", guide: "Conciencia, orientación, hallazgos neurológicos." },
  ],
  instructions: ["Indicá siempre el DPO si hay fecha de cirugía en el texto."],
};

const GUARDIA_TEMPLATE: ClinicalTemplate = {
  id: "guardia",
  name: "Guardia — SOAP conciso",
  specialty: "Emergencias",
  description: "Motivo de consulta, enfermedad actual, examen físico, estudios y conducta.",
  builtin: true,
  source: "builtin",
  omitEmpty: false,
  uppercase: true,
  studyRules: [],
  systems: [
    { name: "MOTIVO DE CONSULTA", guide: "Motivo principal y tiempo de evolución." },
    { name: "ENFERMEDAD ACTUAL", guide: "Relato cronológico y hallazgos positivos." },
    { name: "EXAMEN FÍSICO", guide: "Signos vitales y examen por aparatos relevante." },
    { name: "ESTUDIOS", guide: "Estudios de guardia con fecha y hallazgos (sub-ítems con *)." },
    { name: "DIAGNÓSTICOS", guide: "Diagnósticos de presunción o confirmados." },
    { name: "CONDUCTA", guide: "Tratamiento, estudios pendientes, interconsulta, alta o internación." },
  ],
  instructions: ["Usá sub-ítems con * dentro de ESTUDIOS; no los repartas por sistemas."],
};

const BUILTIN_TEMPLATES: ClinicalTemplate[] = [
  MARTIN_TEMPLATE,
  CLASICA_TEMPLATE,
  UTI_TEMPLATE,
  CIRUGIA_TEMPLATE,
  GUARDIA_TEMPLATE,
];

export function builtinTemplates(): ClinicalTemplate[] {
  return BUILTIN_TEMPLATES.map((template) => ({
    ...template,
    systems: template.systems.map((system) => ({ ...system })),
    instructions: [...template.instructions],
    studyRules: template.studyRules?.map((rule) => ({ ...rule })),
  }));
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function findTemplate(
  templates: ClinicalTemplate[],
  id: string | undefined | null,
): ClinicalTemplate {
  const wanted = (id ?? "").trim();
  return (
    templates.find((template) => template.id === wanted) ??
    templates.find((template) => template.id === DEFAULT_TEMPLATE_ID) ??
    templates[0]
  );
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/''/g, "'");
  }
  return trimmed;
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  const normalized = unquote(value).toLowerCase();
  if (["true", "si", "sí", "1", "yes"].includes(normalized)) return true;
  if (["false", "no", "0"].includes(normalized)) return false;
  return fallback;
}

/** Parses a vault template note (.md) with simple YAML frontmatter and Markdown sections. */
export function parseTemplateMarkdown(
  markdown: string,
  path = "",
  fallbackName = "Plantilla",
): ClinicalTemplate | null {
  const text = markdown.replace(/\r\n?/g, "\n");
  const meta: Record<string, string> = {};
  let body = text;
  if (text.startsWith("---\n")) {
    const end = text.indexOf("\n---", 4);
    if (end !== -1) {
      const header = text.slice(4, end);
      for (const rawLine of header.split("\n")) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const colon = line.indexOf(":");
        if (colon <= 0) continue;
        meta[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
      }
      const after = text.indexOf("\n", end + 4);
      body = after === -1 ? "" : text.slice(after + 1);
    }
  }

  const systems: TemplateSystem[] = [];
  const instructions: string[] = [];
  const studyRules: TemplateStudyRule[] = [];
  let hasStudyRules = false;
  let section = "sistemas";

  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("## ")) {
      const heading = line.slice(3).toLowerCase();
      if (heading.includes("instruc") || heading.includes("regla")) {
        section = heading.includes("regla") ? "reglas" : "instrucciones";
      } else {
        section = "sistemas";
      }
      continue;
    }
    if (line.startsWith("#")) continue;

    if (section === "instrucciones") {
      const content = line.replace(/^[-*]\s+/, "").trim();
      if (content) instructions.push(content);
      continue;
    }
    if (section === "reglas") {
      if (line.startsWith("-")) continue;
      const colon = line.indexOf(":");
      if (colon <= 0) continue;
      const system = line.slice(0, colon).trim().toUpperCase();
      const pattern = line.slice(colon + 1).trim();
      if (system && pattern) {
        studyRules.push({ system, pattern });
        hasStudyRules = true;
      }
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const content = line.replace(/^[-*]\s+/, "").trim();
      if (line.startsWith("*") && systems.length && !line.includes(":")) {
        const last = systems[systems.length - 1];
        last.guide = last.guide ? `${last.guide} ${content}` : content;
        continue;
      }
      const colon = content.indexOf(":");
      const name = (colon >= 0 ? content.slice(0, colon) : content).trim().toUpperCase();
      const guide = colon >= 0 ? content.slice(colon + 1).trim() : "";
      if (name) systems.push({ name, guide });
    }
  }

  if (!systems.length) return null;

  const name = unquote(meta.name ?? "") || fallbackName;
  const idPart = slugify(name);
  const fileId = slugify((path.split("/").pop() ?? "").replace(/\.md$/i, ""));
  const id = `vault-${idPart || fileId || "plantilla"}`;
  return {
    id,
    name,
    specialty: unquote(meta.specialty ?? "") || "Personalizada",
    description: unquote(meta.description ?? "") || "Plantilla guardada en el vault.",
    systems,
    omitEmpty: parseBool(meta.omitempty, false),
    uppercase: parseBool(meta.uppercase, true),
    leadWithChanges: meta.leadwithchanges === undefined ? undefined : parseBool(meta.leadwithchanges, true),
    showClinicalDays: meta.showclinicaldays === undefined ? undefined : parseBool(meta.showclinicaldays, true),
    instructions,
    studyRules: hasStudyRules ? studyRules : undefined,
    builtin: false,
    source: "vault",
    path: path || undefined,
  };
}

export function serializeTemplate(template: ClinicalTemplate): string {
  const lines: string[] = [
    "---",
    `name: ${JSON.stringify(template.name)}`,
    `specialty: ${JSON.stringify(template.specialty)}`,
    `description: ${JSON.stringify(template.description)}`,
    `omitEmpty: ${template.omitEmpty}`,
    `uppercase: ${template.uppercase}`,
  ];
  if (template.leadWithChanges !== undefined) {
    lines.push(`leadWithChanges: ${template.leadWithChanges}`);
  }
  if (template.showClinicalDays !== undefined) {
    lines.push(`showClinicalDays: ${template.showClinicalDays}`);
  }
  lines.push("---", "", "# Sistemas", "");
  for (const system of template.systems) {
    lines.push(system.guide ? `- ${system.name}: ${system.guide}` : `- ${system.name}`);
  }
  if (template.instructions.length) {
    lines.push("", "## Instrucciones", "");
    for (const instruction of template.instructions) lines.push(`- ${instruction}`);
  }
  if (template.studyRules && template.studyRules.length) {
    lines.push("", "## Reglas de estudios", "");
    for (const rule of template.studyRules) lines.push(`${rule.system}: ${rule.pattern}`);
  }
  return `${lines.join("\n")}\n`;
}

export function templateSystemNames(template: ClinicalTemplate | undefined | null): string[] {
  if (!template) return [];
  return template.systems.map((system) => system.name);
}

/** Rules to compile for study routing: default when undefined, none when empty. */
export function templateStudyRules(template: ClinicalTemplate | undefined | null): TemplateStudyRule[] {
  if (!template) return DEFAULT_STUDY_RULES;
  return template.studyRules ?? DEFAULT_STUDY_RULES;
}

export function buildSystemPromptLines(template: ClinicalTemplate | undefined | null): string[] {
  if (!template) return [];
  const names = template.systems.map((system) => system.name).join(", ");
  const lines: string[] = [];
  lines.push(
    template.omitEmpty
      ? "- Redactar por sistemas, siempre en este orden (si un sistema no tiene datos, omití su línea): " +
          names +
          "."
      : "- Redactar por sistemas, siempre en este orden: " + names + ".",
  );
  for (const system of template.systems) {
    if (system.guide) lines.push(`- ${system.name}: ${system.guide}`);
  }
  for (const instruction of template.instructions) lines.push(`- ${instruction}`);
  return lines;
}
