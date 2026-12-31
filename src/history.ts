import type { ColumnKey, Columns } from "./core";
import { COLUMN_KEYS } from "./core";

export type HistoryOrigin = "ia" | "manual" | "dia" | "restore";

export interface HistoryVersion {
  id: string;
  at: number;
  origin: HistoryOrigin;
  columns: Columns;
}

export interface DiffLine {
  type: "same" | "add" | "del";
  text: string;
}

export const MAX_HISTORY = 20;

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

export function columnsEqual(a: Columns, b: Columns): boolean {
  return COLUMN_KEYS.every((key) => (a[key] ?? "") === (b[key] ?? ""));
}

export function createHistoryVersion(
  columns: Columns,
  origin: HistoryOrigin,
  at: number = Date.now(),
): HistoryVersion {
  return {
    id: `v-${at.toString(36)}-${randomSuffix()}`,
    at,
    origin,
    columns: {
      diagnostico: columns.diagnostico ?? "",
      evolucion: columns.evolucion ?? "",
      plan: columns.plan ?? "",
    },
  };
}

/** Appends a version unless it duplicates the latest one, keeping the newest `max` entries. */
export function pushHistory(
  history: HistoryVersion[] | undefined,
  columns: Columns,
  origin: HistoryOrigin,
  max: number = MAX_HISTORY,
  at: number = Date.now(),
): HistoryVersion[] {
  const list = Array.isArray(history) ? history.slice() : [];
  const last = list[list.length - 1];
  if (last && columnsEqual(last.columns, columns)) return list;
  list.push(createHistoryVersion(columns, origin, at));
  if (list.length > max) list.splice(0, list.length - max);
  return list;
}

function splitLines(text: string): string[] {
  if (!text) return [];
  return text.replace(/\r\n?/g, "\n").split("\n");
}

/** Line-based LCS diff (previous -> next). */
export function diffLines(prev: string, next: string): DiffLine[] {
  const a = splitLines(prev);
  const b = splitLines(next);
  const n = a.length;
  const m = b.length;
  if (!n && !m) return [];
  const table: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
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

export function diffColumns(prev: Columns, next: Columns): Record<ColumnKey, DiffLine[]> {
  const result = {} as Record<ColumnKey, DiffLine[]>;
  for (const key of COLUMN_KEYS) {
    result[key] = diffLines(prev[key] ?? "", next[key] ?? "");
  }
  return result;
}

export function hasChanges(diff: DiffLine[]): boolean {
  return diff.some((line) => line.type !== "same");
}
