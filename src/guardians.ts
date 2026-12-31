import { tr, tf } from "./i18n";
import type { ColumnKey, Columns } from "./core";
import { CLINICAL_SYSTEMS, COLUMN_KEYS, normalizeColumn, stripAccents } from "./core";
import type { ClinicalTemplate } from "./templates";
import { DEFAULT_STUDY_RULES, templateStudyRules } from "./templates";

/**
 * Deterministic "guardianes": pure functions that run after the AI and
 * (1) recompute the clinical-day header from dates in the text + today,
 * (2) route study sub-items to the right system,
 * (3) fix drug spelling against the source text,
 * (4) flag/filter data that is not backed by the pasted text.
 *
 * Same input -> same output. No AI involved here.
 */

export type GuardianViolationKind = "number" | "date" | "diagnosis" | "medication" | "plan-past";

export interface GuardianViolation {
  kind: GuardianViolationKind;
  column: ColumnKey;
  token: string;
  context: string;
}

export interface GuardianReport {
  violations: GuardianViolation[];
  removed: string[];
  corrected: string[];
}

export interface SanitizeOptions {
  columns: Columns;
  source: string;
  today?: Date;
  showClinicalDays?: boolean;
  hasImages?: boolean;
  template?: ClinicalTemplate | null;
}

export interface SanitizeResult extends GuardianReport {
  columns: Columns;
}

export type SanitizeContext = Omit<SanitizeOptions, "columns">;

const COLUMN_TITLES: Record<ColumnKey, string> = {
  diagnostico: "DIAGNÓSTICO",
  evolucion: "EVOLUCIÓN",
  plan: "PLAN",
};

const STOPWORDS = new Set(
  "CON,DEL,ENTRE,SOBRE,PARA,SIN,POR,LOS,LAS,UNA,UNO,QUE,COMO,SUS,ESA,ESE,EN,LA,EL,DE,Y,E,O,A,AL,SE,SU,UN".split(
    ",",
  ),
);

function norm(text: string): string {
  return stripAccents(text.toUpperCase()).replace(/\s+/g, " ").trim();
}

function wordsOf(normalized: string): string[] {
  return normalized.split(/[^A-Z0-9]+/).filter(Boolean);
}

/* ============================================================
 * Días clínicos deterministas
 * ============================================================ */

export interface DateToken {
  raw: string;
  day: number;
  month: number;
  year?: number;
  index: number;
}

function validYmd(day: number, month: number, year?: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (year === undefined) return true;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Finds DD/MM or DD/MM/YYYY dates, skipping things like 120/70 or 15/15 (invalid month). */
export function extractDates(text: string): DateToken[] {
  const results: DateToken[] = [];
  const re = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const start = match.index;
    const before = start > 0 ? text[start - 1] : "";
    const end = start + match[0].length;
    const after = end < text.length ? text[end] : "";
    if (/[\d/]/.test(before) || /[\d/]/.test(after)) continue;
    const day = Number.parseInt(match[1], 10);
    const month = Number.parseInt(match[2], 10);
    let year: number | undefined;
    if (match[3]) {
      const parsed = Number.parseInt(match[3], 10);
      year = match[3].length === 2 ? 2000 + parsed : parsed;
    }
    if (!validYmd(day, month, year)) continue;
    results.push({ raw: match[0], day, month, year, index: start });
  }
  return results;
}

function resolveDateYear(token: { day: number; month: number; year?: number }, today: Date): number {
  if (token.year !== undefined) return token.year;
  const y = today.getFullYear();
  const candidate = new Date(y, token.month - 1, token.day);
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return candidate.getTime() > todayStart.getTime() ? y - 1 : y;
}

function dayNumber(token: { day: number; month: number; year?: number }, today: Date): number {
  const year = resolveDateYear(token, today);
  const from = Date.UTC(year, token.month - 1, token.day);
  const to = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((to - from) / 86_400_000) + 1;
}

const ADMISSION_RE = /\b(INGRESO|INGRESA|INTERNA|INTERNACION|INTERNADO|INTERNADA|ADMISION|ADMITIDO|ADMITIDA)\b/;
const START_RE = /\b(INICIA|INICIO|COMIENZA|COMENZO|COMIENZO|PRIMERA DOSIS|SE INICIA|SE COMENZO|INICIADO|INICIADA|CARGA)\b/;

const ANTIBIOTIC_TERMS = (
  "ANTIBIOTICO,ATB,CEFALOSPORINA,CEFTRIAXONA,CEFOTAXIMA,CEFTAZIDIMA,CEFEPIMA,CEFUROXIMA," +
  "CEFAZOLINA,CEFADROXILO,CEFIXIMA,CEFPODOXIMA,AMOXICILINA,AMPICILINA,PIPERACILINA,TAZOBACTAM," +
  "PENICILINA,BENCILPENICILINA,BENZATINA,MEROPENEM,IMIPENEM,ERTAPENEM,AZTREONAM,VANCOMICINA," +
  "TEICOPLANINA,LINEZOLID,DAPTOMICINA,AZITROMICINA,CLARITROMICINA,ERITROMICINA,ESPIRAMICINA," +
  "MACROLIDO,LEVOFLOXACINA,CIPROFLOXACINA,MOXIFLOXACINO,NORFLOXACINA,METRONIDAZOL,ORNIDAZOL," +
  "CLINDAMICINA,GENTAMICINA,AMIKACINA,TOBRAMICINA,TRIMETOPRIMA,SULFAMETOXAZOL,COTRIMOXAZOL," +
  "NITROFURANTOINA,FOSFOMICINA,COLISTIN,COLISTINA,TIGECICLINA,DOXICICLINA,MINOCICLINA," +
  "TETRACICLINA,RIFAMPICINA,ISONIAZIDA,ETAMBUTOL,PIRAZINAMIDA,CLORANFENICOL,SULFASALAZINA,DAPSONA"
).split(",");

const ANTIBIOTIC_PATTERNS = ANTIBIOTIC_TERMS.map((term) => new RegExp(`\\b${term}\\b`));

export interface ClinicalDays {
  internacion?: number;
  antibiotico?: number;
}

/**
 * Computes DÍA N DE INTERNACIÓN and DÍA M DE ANTIBIÓTICO from dates that appear
 * in the pasted text together with today's date. Never invents: without a
 * documented date the corresponding day is absent.
 */
export function computeClinicalDays(source: string, today: Date): ClinicalDays {
  const admissionDates: Array<{ day: number; month: number; year?: number }> = [];
  const antibioticDates: Array<{ day: number; month: number; year?: number }> = [];

  for (const line of source.split(/\r?\n/)) {
    const normalized = norm(line);
    if (!normalized) continue;
    const dates = extractDates(line);
    if (!dates.length) continue;
    if (ADMISSION_RE.test(normalized)) admissionDates.push(...dates);
    const hasAntibiotic = ANTIBIOTIC_PATTERNS.some((pattern) => pattern.test(normalized));
    if (hasAntibiotic && START_RE.test(normalized)) antibioticDates.push(...dates);
  }

  const earliest = (
    list: Array<{ day: number; month: number; year?: number }>,
  ): number | undefined => {
    let best: { ts: number; value: number } | undefined;
    for (const item of list) {
      const year = resolveDateYear(item, today);
      const ts = Date.UTC(year, item.month - 1, item.day);
      const value = dayNumber(item, today);
      if (value < 1) continue;
      if (!best || ts < best.ts) best = { ts, value };
    }
    return best?.value;
  };

  const result: ClinicalDays = {};
  const internacion = earliest(admissionDates);
  const antibiotico = earliest(antibioticDates);
  if (internacion !== undefined) result.internacion = internacion;
  if (antibiotico !== undefined) result.antibiotico = antibiotico;
  return result;
}

const DAY_LINE_RE = /^-\s*D[IÍ]A\s+\d+/i;

/**
 * Replaces (or removes) the model's "- DÍA ..." header line with the values
 * computed from the text. When showClinicalDays is false the header is removed.
 */
export function applyClinicalDays(
  evolucion: string,
  days: ClinicalDays,
  showClinicalDays: boolean,
): string {
  const lines = evolucion.split(/\r?\n/);
  let firstContent = 0;
  while (firstContent < lines.length && !lines[firstContent].trim()) firstContent++;
  let start = firstContent;
  while (start < lines.length && DAY_LINE_RE.test(lines[start].trim())) start++;
  const body = lines.slice(start).join("\n").replace(/^\s+/, "");
  if (!showClinicalDays) return body;
  const parts: string[] = [];
  if (days.internacion !== undefined) parts.push(`DÍA ${days.internacion} DE INTERNACIÓN`);
  if (days.antibiotico !== undefined) parts.push(`DÍA ${days.antibiotico} DE ANTIBIÓTICO`);
  if (!parts.length) return body;
  return `- ${parts.join(" / ")}.\n${body}`;
}

/* ============================================================
 * Reubicación determinista de estudios
 * ============================================================ */

type SystemName = string;

export interface CompiledStudyRule {
  system: SystemName;
  pattern: RegExp;
}

function compileStudyRules(rules: Array<{ system: string; pattern: string }>): CompiledStudyRule[] {
  const compiled: CompiledStudyRule[] = [];
  for (const rule of rules) {
    try {
      compiled.push({ system: rule.system, pattern: new RegExp(rule.pattern) });
    } catch {
      // Una regla inválida en una plantilla del vault se ignora.
    }
  }
  return compiled;
}

const DEFAULT_COMPILED_RULES = compileStudyRules(DEFAULT_STUDY_RULES);

function systemOrderFor(template?: ClinicalTemplate | null): SystemName[] {
  if (template && template.systems.length) return template.systems.map((system) => system.name);
  return [...CLINICAL_SYSTEMS];
}

/** Deterministically classifies a study sub-item into its clinical system. */
export function classifyStudy(
  text: string,
  rules: CompiledStudyRule[] = DEFAULT_COMPILED_RULES,
): SystemName | undefined {
  const normalized = norm(text);
  for (const rule of rules) {
    if (rule.pattern.test(normalized)) return rule.system;
  }
  return undefined;
}

function matchSystemLine(
  line: string,
  order: SystemName[],
): { system: SystemName; rest: string } | undefined {
  const trimmed = line.trim();
  if (!trimmed.startsWith("-")) return undefined;
  const content = trimmed.slice(1).trim();
  const normalized = norm(content);
  const prefixes = order.map((system) => ({ system, normalized: norm(system) }));
  for (const item of prefixes) {
    if (
      normalized === item.normalized ||
      normalized.startsWith(`${item.normalized}:`) ||
      normalized.startsWith(`${item.normalized} `)
    ) {
      const colon = content.indexOf(":");
      let rest: string;
      if (colon >= 0) {
        rest = content.slice(colon + 1).trim();
      } else {
        const upper = content.toUpperCase();
        const idx = upper.indexOf(item.system);
        rest = idx >= 0 ? content.slice(idx + item.system.length).trim() : "";
      }
      return { system: item.system, rest };
    }
  }
  return undefined;
}

interface SystemBlock {
  system: SystemName;
  main: string;
  studies: string[];
}

/**
 * Deterministically places every "*" study line under its matching system,
 * splits inline studies ("- SISTEMA: * ESTUDIO...") and orders systems
 * canonically. Non-system lines are preserved at the top.
 */
export function routeStudies(
  evolucion: string,
  template?: ClinicalTemplate | null,
): string {
  if (!evolucion.trim()) return evolucion;
  const order = systemOrderFor(template);
  const rules = compileStudyRules(templateStudyRules(template));
  const lines = evolucion.split(/\r?\n/);
  const preamble: string[] = [];
  const blocks: SystemBlock[] = [];
  const rawLines: string[] = [];
  let current: SystemBlock | undefined;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("*")) {
      const study = trimmed.replace(/^\*+\s*/, "").trim();
      if (!study) continue;
      if (current) current.studies.push(study);
      else rawLines.push(trimmed);
      continue;
    }

    const sys = matchSystemLine(trimmed, order);
    if (sys) {
      let mainText = "";
      const inlineStudies: string[] = [];
      const rest = sys.rest;
      if (/^\*+\s*/.test(rest)) {
        for (const item of rest.split(/\s+\*(?=\s|[A-ZÁÉÍÓÚÑ])/)) {
          inlineStudies.push(item.replace(/^\*+\s*/, "").trim());
        }
      } else {
        const [mainPart, ...others] = rest.split(/\s+\*(?=\s|[A-ZÁÉÍÓÚÑ])/);
        mainText = (mainPart ?? "").trim();
        for (const item of others) inlineStudies.push(item.replace(/^\*+\s*/, "").trim());
      }
      const block: SystemBlock = {
        system: sys.system,
        main: mainText,
        studies: inlineStudies.filter(Boolean),
      };
      blocks.push(block);
      current = block;
      continue;
    }

    if (DAY_LINE_RE.test(trimmed) && blocks.length === 0) {
      preamble.push(trimmed);
      continue;
    }
    rawLines.push(trimmed);
    current = undefined;
  }

  if (!blocks.length) return evolucion;

  const bySystem = new Map<SystemName, SystemBlock>();
  for (const block of blocks) bySystem.set(block.system, block);
  const pending: Array<{ study: string; target: SystemName }> = [];
  for (const block of blocks) {
    block.studies = block.studies.filter((study) => {
      const classified = classifyStudy(study, rules);
      const target =
        classified && order.includes(classified) ? classified : block.system;
      if (target === block.system) return true;
      pending.push({ study, target });
      return false;
    });
  }
  for (const item of pending) {
    let targetBlock = bySystem.get(item.target);
    if (!targetBlock) {
      targetBlock = { system: item.target, main: "", studies: [] };
      bySystem.set(item.target, targetBlock);
      blocks.push(targetBlock);
    }
    targetBlock.studies.push(item.study);
  }

  blocks.sort((a, b) => {
    const oa = order.indexOf(a.system);
    const ob = order.indexOf(b.system);
    return (oa < 0 ? 99 : oa) - (ob < 0 ? 99 : ob);
  });

  const output: string[] = [];
  for (const line of preamble) output.push(line);
  for (const line of rawLines) output.push(line);
  for (const block of blocks) {
    output.push(block.main ? `- ${block.system}: ${block.main}` : `- ${block.system}:`);
    for (const study of block.studies) output.push(`* ${study}`);
  }
  return output.join("\n");
}

/* ============================================================
 * Fármacos: corrección de grafía contra el texto y detección
 * ============================================================ */

const DRUG_TERMS = (
  "ENOXAPARINA,HEPARINA,CLOPIDOGREL,ATORVASTATINA,ROSUVASTATINA,SIMVASTATINA,ASPIRINA," +
  "ACETILSALICILICO,CEFALOSPORINA,CEFTRIAXONA,CEFOTAXIMA,CEFTAZIDIMA,CEFEPIMA,CEFUROXIMA," +
  "CEFAZOLINA,CEFIXIMA,AMOXICILINA,AMPICILINA,PIPERACILINA,TAZOBACTAM,PENICILINA," +
  "BENCILPENICILINA,MEROPENEM,IMIPENEM,ERTAPENEM,VANCOMICINA,TEICOPLANINA,LINEZOLID," +
  "DAPTOMICINA,AZITROMICINA,CLARITROMICINA,ERITROMICINA,MACROLIDO,LEVOFLOXACINA," +
  "CIPROFLOXACINA,MOXIFLOXACINO,NORFLOXACINA,METRONIDAZOL,ORNIDAZOL,CLINDAMICINA,GENTAMICINA," +
  "AMIKACINA,TOBRAMICINA,TRIMETOPRIMA,SULFAMETOXAZOL,COTRIMOXAZOL,NITROFURANTOINA," +
  "FOSFOMICINA,COLISTIN,TIGECICLINA,DOXICICLINA,MINOCICLINA,TETRACICLINA,RIFAMPICINA," +
  "ISONIAZIDA,ETAMBUTOL,PIRAZINAMIDA,PREDNISONA,METILPREDNISOLONA,DEXAMETASONA," +
  "HIDROCORTISONA,SALBUTAMOL,IPRATROPIO,BUDESONIDA,FUROSEMIDA,ESPIRONOLACTONA," +
  "HIDROCLOROTIAZIDA,ENALAPRIL,LOSARTAN,AMLODIPINA,BISOPROLOL,CARVEDILOL,METOPROLOL,ATENOLOL," +
  "PROPRANOLOL,DIGOXINA,AMIODARONA,INSULINA,METFORMINA,OMEPRAZOL,PANTOPRAZOL,WARFARINA," +
  "RIVAROXABAN,APIXABAN,DABIGATRAN,PARACETAMOL,IBUPROFENO,DIPIRONA,MORFINA,TRAMADOL," +
  "ONDANSETRON,MIDAZOLAM,FENTANILO,PROPOFOL,NORADRENALINA,ADRENALINA,DOPAMINA,DOBUTAMINA," +
  "VASOPRESINA,MANITOL,LEVOTIROXINA,ALOPURINOL,COLCHICINA,METOTREXATO"
).split(",");

const DRUG_SET = new Set(DRUG_TERMS);

function levenshtein(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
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

function nearestDrug(word: string): string | undefined {
  if (DRUG_SET.has(word)) return word;
  if (word.length < 6) return undefined;
  let best: { term: string; dist: number } | undefined;
  for (const term of DRUG_SET) {
    if (Math.abs(term.length - word.length) > 2) continue;
    const dist = levenshtein(word, term, 2);
    if (dist <= 2 && (!best || dist < best.dist)) best = { term, dist };
  }
  return best?.term;
}

/**
 * Fixes misspelled drug names using the spelling that appears in the source
 * text (e.g. ENTOXAPARINA -> ENOXAPARINA when the text says enoxaparina).
 */
export function correctMedicationSpelling(
  columns: Columns,
  source: string,
): { columns: Columns; corrected: string[] } {
  const sourceWords = Array.from(new Set(wordsOf(norm(source))));
  const corrected: string[] = [];
  const fixText = (text: string): string =>
    text.replace(/[A-ZÁÉÍÓÚÜÑa-záéíóúüñ]{5,}/g, (word) => {
      const wn = stripAccents(word.toUpperCase());
      if (sourceWords.includes(wn)) return word;
      const drug = nearestDrug(wn);
      if (!drug) return word;
      let match: { word: string; dist: number } | undefined;
      for (const sw of sourceWords) {
        if (Math.abs(sw.length - wn.length) > 3) continue;
        const dist = Math.min(levenshtein(wn, sw, 3), levenshtein(drug, sw, 3));
        if (dist <= 2 && (!match || dist < match.dist)) match = { word: sw, dist };
      }
      if (!match) return word;
      const replacement = match.word.toUpperCase();
      if (replacement !== word) {
        const note = `${word} → ${replacement}`;
        if (!corrected.includes(note)) corrected.push(note);
      }
      return replacement;
    });
  const next: Columns = {
    diagnostico: fixText(columns.diagnostico),
    evolucion: fixText(columns.evolucion),
    plan: fixText(columns.plan),
  };
  return { columns: next, corrected };
}

/* ============================================================
 * Guardián de PLAN: solo indicaciones a futuro
 * ============================================================ */

const PLAN_RETRO_PATTERNS: RegExp[] = [
  /\bMEJOR[IÍ]A\b/,
  /\bMEJOR[OÓ]\b/,
  /\bEMPEOR\w*\b/,
  /\bSIN CAMBIOS\b/,
  /\bSIN HALLAZGOS\b/,
  /\bCON HALLAZGOS\b/,
  /\bRESULTADOS?\b/,
  /\bINFORME\b/,
  /\bAFEBRIL\b/,
  /\bNORMAL(?:ES)?\b/,
  /\bNEGATIV[OA]S?\b/,
  /\bPOSITIV[OA]S?\b/,
  /\bTOLERA\b/,
  /\bTOLER[OÓ]\b/,
  /\bDESCENSO\b/,
  /\bASCENSO\b/,
  /\bSE OBSERVA\b/,
  /\bSE EVIDENCIA\b/,
  /\bSE CONSTAT[OÓ]\b/,
  /\bYA REALIZAD[OA]S?\b/,
  /\bREALIZAD[OA]S?\b/,
  /\bCOMPLETAD[OA]S?\b/,
  /\bSUSPENDID[OA]S?\b/,
  /\bSE SUSPENDI[OÓ]\b/,
  /\bRETIRAD[OA]S?\b/,
  /\bSE RETIR[OÓ]\b/,
  /\bSE INICI[OÓ]\b/,
  /\bSE COMENZ[OÓ]\b/,
  /\bSE ADMINISTR[OÓ]\b/,
  /\bSE CARG[OÓ]\b/,
  /\bCAMBIO A\b/,
];

const PLAN_PROCEDURE_RE =
  /\b(STENT|CATETERISMO|HEMODINAMIA|CIRUG[IÍ]A|PROCEDIMIENTO|BIOPSIA|ENDOSCOPIA)\b/;
const PLAN_DATE_RE = /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/;

/** True when a PLAN clause describes something already done or a past result. */
export function isRetrospectivePlanClause(clause: string): boolean {
  const normalized = norm(clause);
  if (!normalized) return false;
  if (PLAN_RETRO_PATTERNS.some((pattern) => pattern.test(normalized))) return true;
  return PLAN_PROCEDURE_RE.test(normalized) && PLAN_DATE_RE.test(normalized);
}

function planClausesOf(line: string): { label: string; clauses: string[] } {
  const body = line.trim().replace(/^[-*]\s*/, "");
  const colon = body.indexOf(":");
  const hasLabel = colon > 0;
  const label = hasLabel ? body.slice(0, colon).trim() : "";
  const content = hasLabel ? body.slice(colon + 1).trim() : body;
  return {
    label,
    clauses: content
      .split(";")
      .map((clause) => clause.trim())
      .filter(Boolean),
  };
}

/** Lists PLAN clauses that describe past facts instead of future actions. */
export function planOrientationViolations(plan: string): GuardianViolation[] {
  const violations: GuardianViolation[] = [];
  const seen = new Set<string>();
  for (const rawLine of plan.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const { clauses } = planClausesOf(line);
    for (const clause of clauses) {
      if (!isRetrospectivePlanClause(clause)) continue;
      const key = clause.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      violations.push({ kind: "plan-past", column: "plan", token: clause, context: line });
    }
  }
  return violations;
}

/**
 * Deterministic guardian: removes from PLAN every clause that is already done
 * or describes past findings, keeping only future indications.
 */
export function cleanRetrospectivePlan(plan: string): { plan: string; removed: string[] } {
  const removed: string[] = [];
  if (!plan.trim()) return { plan, removed };
  const keptLines: string[] = [];
  for (const rawLine of plan.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const cleanLine = line.replace(/^[-*]\s*/, "");
    const colon = cleanLine.indexOf(":");
    const hasLabel = colon > 0;
    const label = hasLabel ? cleanLine.slice(0, colon).trim() : "";
    const { clauses } = planClausesOf(line);
    if (!clauses.length) {
      keptLines.push(line);
      continue;
    }
    const kept: string[] = [];
    for (const clause of clauses) {
      if (isRetrospectivePlanClause(clause)) {
        removed.push(tf("Ítem de PLAN ya realizado o pasado: {item}", { item: clause }));
      } else {
        kept.push(clause);
      }
    }
    if (kept.length === clauses.length) {
      keptLines.push(line);
      continue;
    }
    const joined = kept.join("; ");
    const withPeriod = /\.\s*$/.test(line) && joined && !joined.endsWith(".") ? `${joined}.` : joined;
    if (hasLabel) {
      keptLines.push(
        `- ${label}: ${kept.length ? withPeriod : "SIN INDICACIONES REGISTRADAS"}`,
      );
    } else if (kept.length) {
      keptLines.push(`- ${withPeriod}`);
    }
  }
  const next = keptLines.join("\n").trim() || "- SIN INDICACIONES REGISTRADAS";
  return { plan: next, removed };
}

/**
 * Deterministic PLAN condensation: removes diagnosis labels and turns every
 * indication into a short bullet (one action per line).
 */
export function condensePlan(plan: string): string {
  if (!plan.trim()) return plan;
  const items: string[] = [];
  for (const rawLine of plan.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const body = line.replace(/^[-*]\s*/, "").trim();
    if (!body) continue;
    if (/^SIN (?:INDICACIONES|DATOS|SISTEMA)/i.test(body)) {
      const item = body.toUpperCase().replace(/[.]+$/, "");
      if (!items.includes(item)) items.push(item);
      continue;
    }
    const colon = body.indexOf(":");
    const content = colon > 0 ? body.slice(colon + 1).trim() : body;
    if (!content) continue;
    for (const part of content.split(";")) {
      const clause = part
        .trim()
        .replace(/^[-*]\s*/, "")
        .replace(/[.]+$/, "")
        .trim()
        .toUpperCase();
      if (!clause) continue;
      if (!items.includes(clause)) items.push(clause);
    }
  }
  if (!items.length) return "- SIN INDICACIONES REGISTRADAS";
  return items.map((item) => `- ${item}`).join("\n");
}

/* ============================================================
 * Verificación de respaldo en el texto (grounding)
 * ============================================================ */

function canonicalNumber(token: string): string {
  return token.replace(/[.,]/g, "");
}

function stripDates(text: string): string {
  return text.replace(
    /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g,
    (whole: string, d: string, m: string, y?: string) => {
      const day = Number.parseInt(d, 10);
      const month = Number.parseInt(m, 10);
      const year = y ? Number.parseInt(y, 10) : undefined;
      return validYmd(day, month, year) ? " " : whole;
    },
  );
}

function extractNumbers(text: string): Array<{ token: string; canonical: string }> {
  const cleaned = stripDates(text);
  const re = /\d+(?:[.,]\d+)*/g;
  const out: Array<{ token: string; canonical: string }> = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(cleaned)) !== null) {
    out.push({ token: match[0], canonical: canonicalNumber(match[0]) });
  }
  return out;
}

function stripDayHeader(text: string): string {
  const lines = text.split(/\r?\n/);
  let index = 0;
  while (index < lines.length && (!lines[index].trim() || DAY_LINE_RE.test(lines[index].trim()))) {
    index++;
  }
  return lines.slice(index).join("\n");
}

function dateKey(d: { day: number; month: number }): string {
  return `${d.day}/${d.month}`;
}

function lineAt(text: string, index: number): string {
  const start = text.lastIndexOf("\n", index) + 1;
  const endIdx = text.indexOf("\n", index);
  const line = text.slice(start, endIdx === -1 ? text.length : endIdx).trim();
  return line.length > 120 ? `${line.slice(0, 117)}…` : line;
}

function significantWords(text: string): string[] {
  return wordsOf(norm(text)).filter((word) => word.length > 2 && !STOPWORDS.has(word));
}

function isWordGrounded(word: string, sourceWords: Set<string>, sourceNormalized: string): boolean {
  if (sourceWords.has(word)) return true;
  if (word.length >= 5) {
    const head = word.slice(0, 5);
    if (sourceNormalized.includes(head) || sourceNormalized.includes(word)) return true;
  }
  return false;
}

/** True when a diagnosis item is backed by the source text (>= half of its significant words, or its acronym). */
export function isDiagnosisGrounded(item: string, source: string): boolean {
  const sourceNormalized = norm(source);
  const sourceWords = new Set(wordsOf(sourceNormalized));
  const significant = significantWords(item);
  if (!significant.length) return true;
  const acronym = significant.map((word) => word[0]).join("");
  if (acronym.length >= 3 && sourceWords.has(acronym)) return true;
  const grounded = significant.filter((word) =>
    isWordGrounded(word, sourceWords, sourceNormalized),
  ).length;
  return grounded >= Math.max(1, Math.ceil(significant.length * 0.5));
}

function wordGroundedInSource(word: string, sourceWords: string[]): boolean {
  if (sourceWords.includes(word)) return true;
  if (word.length < 5) return false;
  for (const sw of sourceWords) {
    if (Math.abs(sw.length - word.length) > 3) continue;
    if (levenshtein(word, sw, 2) <= 2) return true;
  }
  return false;
}

/**
 * Lists data in the columns that cannot be found in the pasted text.
 * Deterministic; when there are images this returns [] because values read
 * from a photo cannot be verified against the text.
 */
export function groundingViolations(
  columns: Columns,
  source: string,
  hasImages = false,
): GuardianViolation[] {
  const planViolations = planOrientationViolations(columns.plan);
  if (hasImages) return planViolations;
  const violations: GuardianViolation[] = [];
  const seen = new Set<string>();
  const push = (item: GuardianViolation): void => {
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
    // The clinical-day header is computed by the deterministic guardian from
    // the text, so its numbers ("DÍA 20") are not hallucinations to flag.
    const text = key === "evolucion" ? stripDayHeader(columns[key]) : columns[key];

    for (const num of extractNumbers(text)) {
      if (!sourceNumbers.has(num.canonical)) {
        const idx = text.indexOf(num.token);
        push({
          kind: "number",
          column: key,
          token: num.token,
          context: lineAt(text, idx < 0 ? 0 : idx),
        });
      }
    }

    for (const date of extractDates(text)) {
      if (!sourceDates.has(dateKey(date))) {
        push({
          kind: "date",
          column: key,
          token: date.raw,
          context: lineAt(text, date.index),
        });
      }
    }

    const words = text.match(/[A-ZÁÉÍÓÚÜÑa-záéíóúüñ]{6,}/g) ?? [];
    for (const rawWord of words) {
      const word = stripAccents(rawWord.toUpperCase());
      if (!nearestDrug(word)) continue;
      if (wordGroundedInSource(word, sourceWordList)) continue;
      push({
        kind: "medication",
        column: key,
        token: word,
        context: lineAt(text, Math.max(0, text.indexOf(rawWord))),
      });
    }
  }

  const dx = columns.diagnostico.toUpperCase();
  for (const line of dx.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("- ")) continue;
    const item = trimmed.slice(2).trim();
    if (!item || item.includes("SIN DIAGNÓSTICOS REGISTRADOS")) continue;
    if (!isDiagnosisGrounded(item, source)) {
      push({ kind: "diagnosis", column: "diagnostico", token: item, context: trimmed });
    }
  }

  violations.push(...planViolations);
  return violations;
}

/** Human-readable warnings for the checklist / confirmation dialogs. */
export function guardianWarnings(violations: GuardianViolation[]): string[] {
  const lines: string[] = [];
  const seen = new Set<string>();
  for (const violation of violations) {
    let text: string;
    const title = COLUMN_TITLES[violation.column];
    switch (violation.kind) {
      case "diagnosis":
        text = tf("Diagnóstico sin respaldo en el texto: {token}.", { token: violation.token });
        break;
      case "medication":
        text = tf("Fármaco sin respaldo en el texto ({title}): {token}.", { title, token: violation.token });
        break;
      case "date":
        text = tf("Fecha sin respaldo en el texto ({title}): {token}.", { title, token: violation.token });
        break;
      case "plan-past":
        text = tf("PLAN debe ser a futuro; ítem ya realizado o pasado: {token}.", { token: violation.token });
        break;
      case "number":
      default:
        text = tf("Dato numérico sin respaldo en el texto ({title}): {token}.", { title, token: violation.token });
        break;
    }
    if (!seen.has(text)) {
      seen.add(text);
      lines.push(text);
    }
  }
  return lines;
}

/* ============================================================
 * Limpieza determinista de datos ajenos + sanitize
 * ============================================================ */

function planLineMatchesDx(planLine: string, dx: string): boolean {
  const trimmed = planLine.trim();
  if (!trimmed.startsWith("- ")) return false;
  const body = trimmed.slice(2);
  const colon = body.indexOf(":");
  const label = norm(colon >= 0 ? body.slice(0, colon) : body);
  const target = norm(dx);
  if (!label) return false;
  if (label === target || label.startsWith(target) || target.startsWith(label)) return true;
  const labelWords = significantWords(label);
  const targetWords = significantWords(target);
  if (!labelWords.length || !targetWords.length) return false;
  const labelAcronym = labelWords.map((w) => w[0]).join("");
  const targetAcronym = targetWords.map((w) => w[0]).join("");
  if (labelAcronym.length >= 3 && labelAcronym === targetAcronym) return true;
  const shared = labelWords.filter((w) => targetWords.includes(w)).length;
  return shared >= Math.max(1, Math.ceil(Math.min(labelWords.length, targetWords.length) * 0.5));
}

function cleanUngrounded(
  columns: Columns,
  violations: GuardianViolation[],
): { columns: Columns; removed: string[] } {
  const removed: string[] = [];
  const dxLinesToRemove = new Set(
    violations
      .filter((v) => v.kind === "diagnosis" && v.column === "diagnostico")
      .map((v) => v.context),
  );
  const studyLinesToRemove = new Set(
    violations
      .filter(
        (v) =>
          (v.kind === "number" || v.kind === "date") &&
          v.column === "evolucion" &&
          v.context.trim().startsWith("*"),
      )
      .map((v) => v.context.trim()),
  );

  let diagnostico = columns.diagnostico;
  let evolucion = columns.evolucion;
  let plan = columns.plan;

  if (dxLinesToRemove.size) {
    const keptDx: string[] = [];
    const removedDx: string[] = [];
    for (const line of diagnostico.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (dxLinesToRemove.has(trimmed)) {
        removedDx.push(trimmed.replace(/^-\s*/, ""));
        continue;
      }
      keptDx.push(line);
    }
    diagnostico = keptDx.join("\n");
    if (!keptDx.some((line) => line.trim().startsWith("- "))) {
      diagnostico = "- SIN DIAGNÓSTICOS REGISTRADOS";
    }
    for (const dx of removedDx) {
      removed.push(tf("Diagnóstico sin respaldo: {dx}", { dx }));
      const keptPlan: string[] = [];
      for (const line of plan.split(/\r?\n/)) {
        if (line.trim().startsWith("- ") && planLineMatchesDx(line, dx)) {
          removed.push(tf("Ítem de plan sin respaldo: {item}", { item: line.trim().replace(/^-\s*/, "") }));
          continue;
        }
        keptPlan.push(line);
      }
      plan = keptPlan.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }
    if (!plan.split(/\r?\n/).some((line) => line.trim().startsWith("- "))) {
      plan = "- SIN INDICACIONES REGISTRADAS";
    }
  }

  if (studyLinesToRemove.size) {
    const kept: string[] = [];
    for (const line of evolucion.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith("*") && studyLinesToRemove.has(trimmed)) {
        removed.push(tf("Estudio sin respaldo: {study}", { study: trimmed.replace(/^\*+\s*/, "") }));
        continue;
      }
      kept.push(line);
    }
    evolucion = kept.join("\n");
  }

  return { columns: { diagnostico, evolucion, plan }, removed };
}

/**
 * Runs every deterministic guardian on the model output.
 * - Always: medication spelling fix, study routing, clinical-day header.
 * - Without images: grounding checks + removal of ungrounded diagnoses,
 *   their plan items and ungrounded "*" study lines.
 */
export function sanitizeColumns(opts: SanitizeOptions): SanitizeResult {
  const today = opts.today ?? new Date();
  const showDays = opts.showClinicalDays !== false;
  const hasImages = Boolean(opts.hasImages);

  let columns: Columns = {
    diagnostico: normalizeColumn(opts.columns.diagnostico),
    evolucion: normalizeColumn(opts.columns.evolucion),
    plan: normalizeColumn(opts.columns.plan),
  };
  const corrected: string[] = [];
  const removed: string[] = [];

  const med = correctMedicationSpelling(columns, opts.source);
  if (med.corrected.length) {
    columns = med.columns;
    corrected.push(...med.corrected);
  }

  const routed = routeStudies(columns.evolucion, opts.template ?? null);
  if (routed !== columns.evolucion) {
    columns = { ...columns, evolucion: routed };
    corrected.push(tr("Estudios reubicados en su sistema"));
  }

  const days = computeClinicalDays(opts.source, today);
  const withDays = applyClinicalDays(columns.evolucion, days, showDays);
  if (withDays !== columns.evolucion) {
    columns = { ...columns, evolucion: withDays };
    const parts: string[] = [];
    if (showDays) {
      if (days.internacion !== undefined) parts.push(`DÍA ${days.internacion} DE INTERNACIÓN`);
      if (days.antibiotico !== undefined) parts.push(`DÍA ${days.antibiotico} DE ANTIBIÓTICO`);
    }
    corrected.push(
      parts.length
        ? `Días clínicos recalculados desde el texto: ${parts.join(" / ")}`
        : "Línea de días clínicos recalculada desde el texto",
    );
  }

  const planGuard = cleanRetrospectivePlan(columns.plan);
  if (planGuard.removed.length) {
    columns = { ...columns, plan: planGuard.plan };
    removed.push(...planGuard.removed);
  }

  if (hasImages) {
    const condensedPlan = condensePlan(columns.plan);
    if (condensedPlan !== columns.plan) {
      columns = { ...columns, plan: condensedPlan };
    }
    return { columns, violations: [], removed, corrected };
  }

  let violations = groundingViolations(columns, opts.source);
  if (violations.length) {
    const cleaned = cleanUngrounded(columns, violations);
    if (cleaned.removed.length) {
      columns = cleaned.columns;
      removed.push(...cleaned.removed);
      violations = groundingViolations(columns, opts.source);
    }
  }

  const condensedPlan = condensePlan(columns.plan);
  if (condensedPlan !== columns.plan) {
    columns = { ...columns, plan: condensedPlan };
  }

  return { columns, violations, removed, corrected };
}

