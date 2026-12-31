import type { Columns } from "./core";
import { tr } from "./i18n";
import type { HandoffData } from "./handoff";
import type { HistoryOrigin, HistoryVersion } from "./history";

export interface DraftImage {
  id: string;
  name: string;
  dataUrl: string;
  date: string;
}

export interface BedNoteRef {
  path: string;
  createdAt: string;
  model: string;
  attachmentPaths: string[];
}

export interface PendingItem {
  id: string;
  text: string;
  done: boolean;
}

export interface BedRecord {
  id: string;
  name: string;
  order: number;
  input: string;
  patient: string;
  columns: Columns;
  /** Notas de la recorrida médica (decisiones del día). */
  recorrida?: string;
  /** Lista de pendientes con estado hecho/no hecho. */
  pendientes?: PendingItem[];
  /** Incluir la recorrida en la EVO/evolución (por defecto true). */
  includeRecorrida?: boolean;
  /** Incluir los pendientes hechos en la EVO y en la Entrega (por defecto true). */
  includePendientes?: boolean;
  /** Bloque de recorrida/pendientes con el que se procesó por última vez (para detectar desactualización). */
  processedExtras?: string;
  updatedAt: number;
  /** Last note written in the vault for this bed, so edits can update it in place. */
  note?: BedNoteRef;
  /** Fingerprint of the input/patient/images that produced `columns`. */
  processedSig?: string;
  /** Plantilla clínica propia de esta cama (si no, usa la global de Ajustes). */
  templateId?: string;
  /** Fila de la entrega de guardia (4 columnas editables). */
  handoff?: HandoffData;
  /** Historial de versiones de las columnas (diferenciando lo generado por IA). */
  history?: HistoryVersion[];
}

interface StoredImage extends DraftImage {
  bedId?: string;
}

interface LegacyMeta {
  input?: string;
  patient?: string;
  columns?: Partial<Columns>;
}

const DB_NAME = "evolucion-ai";
const DB_VERSION = 2;
const BED_STORE = "beds";
const IMAGE_STORE = "images";
const LEGACY_META_STORE = "meta";
const LEGACY_KEY = "current";

function randomId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function createBed(name: string, order: number): BedRecord {
  return {
    id: `bed-${Date.now().toString(36)}-${randomId()}`,
    name,
    order,
    input: "",
    patient: "",
    columns: { diagnostico: "", evolucion: "", plan: "" },
    recorrida: "",
    pendientes: [],
    includeRecorrida: true,
    includePendientes: true,
    updatedAt: Date.now(),
  };
}

export function isBedEmpty(bed: BedRecord): boolean {
  return (
    !bed.input.trim() &&
    !bed.patient.trim() &&
    !bed.columns.diagnostico.trim() &&
    !bed.columns.evolucion.trim() &&
    !bed.columns.plan.trim() &&
    !(bed.recorrida ?? "").trim() &&
    !(bed.pendientes ?? []).some((item) => item.text.trim())
  );
}

export function nextBedName(beds: BedRecord[]): string {
  let max = 0;
  for (const bed of beds) {
    const match = /^(?:c|cama)\s*(\d+)$/i.exec(bed.name.trim());
    if (match) max = Math.max(max, Number.parseInt(match[1], 10));
  }
  return `C${Math.max(max, beds.length) + 1}`;
}

function normalizeBedName(name: string): string {
  const match = /^cama\s+(\d+)$/i.exec(name.trim());
  return match ? `C${match[1]}` : name;
}

export function sortBeds(beds: BedRecord[]): BedRecord[] {
  return beds.slice().sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BED_STORE)) {
        db.createObjectStore(BED_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(IMAGE_STORE)) {
        db.createObjectStore(IMAGE_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(LEGACY_META_STORE)) {
        db.createObjectStore(LEGACY_META_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error(tr("El almacenamiento local (IndexedDB) no está disponible en este dispositivo.")));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(tr("El almacenamiento local (IndexedDB) no está disponible en este dispositivo.")));
    tx.onabort = () => reject(tx.error ?? new Error(tr("El almacenamiento local (IndexedDB) no está disponible en este dispositivo.")));
  });
}

async function getAllBeds(db: IDBDatabase): Promise<BedRecord[]> {
  const tx = db.transaction(BED_STORE, "readonly");
  const beds = await requestResult<BedRecord[]>(
    tx.objectStore(BED_STORE).getAll() as IDBRequest<BedRecord[]>,
  );
  return beds ?? [];
}

async function putBed(db: IDBDatabase, bed: BedRecord): Promise<void> {
  const tx = db.transaction(BED_STORE, "readwrite");
  tx.objectStore(BED_STORE).put(JSON.parse(JSON.stringify(bed)) as BedRecord);
  await transactionDone(tx);
}

async function getStoredImages(db: IDBDatabase): Promise<StoredImage[]> {
  const tx = db.transaction(IMAGE_STORE, "readonly");
  const images = await requestResult<StoredImage[]>(
    tx.objectStore(IMAGE_STORE).getAll() as IDBRequest<StoredImage[]>,
  );
  return images ?? [];
}

async function migrateLegacyDraft(db: IDBDatabase): Promise<BedRecord | null> {
  if (!db.objectStoreNames.contains(LEGACY_META_STORE)) return null;
  let legacy: LegacyMeta | undefined;
  try {
    const tx = db.transaction(LEGACY_META_STORE, "readonly");
    legacy = await requestResult<LegacyMeta | undefined>(
      tx.objectStore(LEGACY_META_STORE).get(LEGACY_KEY) as IDBRequest<LegacyMeta | undefined>,
    );
  } catch {
    legacy = undefined;
  }
  const images = await getStoredImages(db);
  const hasText = Boolean(
    legacy &&
      (legacy.input?.trim() ||
        legacy.patient?.trim() ||
        legacy.columns?.diagnostico?.trim() ||
        legacy.columns?.evolucion?.trim() ||
        legacy.columns?.plan?.trim()),
  );
  if (!hasText && !images.length) return null;

  const base = createBed("C1", 1);
  const bed: BedRecord = {
    ...base,
    input: typeof legacy?.input === "string" ? legacy.input : "",
    patient: typeof legacy?.patient === "string" ? legacy.patient : "",
    columns: {
      diagnostico: legacy?.columns?.diagnostico ?? "",
      evolucion: legacy?.columns?.evolucion ?? "",
      plan: legacy?.columns?.plan ?? "",
    },
  };
  await putBed(db, bed);

  const orphans = images.filter((image) => !image.bedId);
  if (orphans.length) {
    const tx = db.transaction(IMAGE_STORE, "readwrite");
    const store = tx.objectStore(IMAGE_STORE);
    for (const image of orphans) store.put({ ...image, bedId: bed.id });
    await transactionDone(tx);
  }

  const cleanup = db.transaction(LEGACY_META_STORE, "readwrite");
  cleanup.objectStore(LEGACY_META_STORE).delete(LEGACY_KEY);
  await transactionDone(cleanup);
  return bed;
}

/** Beds sorted by order; always returns at least one bed. Falls back to a plain default when IndexedDB is unavailable. */
export async function listBeds(): Promise<BedRecord[]> {
  const db = await openDb();
  if (!db) return [createBed("C1", 1)];
  try {
    let beds = await getAllBeds(db);
    if (!beds.length) {
      const migrated = await migrateLegacyDraft(db);
      if (migrated) beds = [migrated];
    }
    if (!beds.length) {
      const fresh = createBed("C1", 1);
      await putBed(db, fresh);
      beds = [fresh];
    }
    const normalized = beds.map((bed) => ({ ...bed, name: normalizeBedName(bed.name) }));
    for (const bed of normalized) {
      const original = beds.find((item) => item.id === bed.id);
      if (original && original.name !== bed.name) await putBed(db, bed);
    }
    return sortBeds(normalized);
  } catch {
    return [createBed("C1", 1)];
  } finally {
    db.close();
  }
}

export async function saveBed(bed: BedRecord): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await putBed(db, bed);
  } catch {
    // Draft persistence is best-effort; never block the UI.
  } finally {
    db.close();
  }
}

export async function deleteBed(bedId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([BED_STORE, IMAGE_STORE], "readwrite");
    tx.objectStore(BED_STORE).delete(bedId);
    const imageStore = tx.objectStore(IMAGE_STORE);
    const request = imageStore.getAll();
    request.onsuccess = () => {
      for (const image of request.result as StoredImage[]) {
        if (image.bedId === bedId) imageStore.delete(image.id);
      }
    };
    await transactionDone(tx);
  } catch {
    // best-effort
  } finally {
    db.close();
  }
}

export async function loadBedImages(bedId: string): Promise<DraftImage[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const images = await getStoredImages(db);
    return images
      .filter((image) => image.bedId === bedId)
      .map((image) => ({
        id: image.id,
        name: image.name,
        dataUrl: image.dataUrl,
        date: image.date ?? "",
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
  } catch {
    return [];
  } finally {
    db.close();
  }
}

export async function saveDraftImage(bedId: string, image: DraftImage): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(IMAGE_STORE, "readwrite");
    tx.objectStore(IMAGE_STORE).put({ ...image, bedId });
    await transactionDone(tx);
  } catch {
    // best-effort
  } finally {
    db.close();
  }
}

export async function deleteDraftImage(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(IMAGE_STORE, "readwrite");
    tx.objectStore(IMAGE_STORE).delete(id);
    await transactionDone(tx);
  } catch {
    // best-effort
  } finally {
    db.close();
  }
}

export async function clearBedImages(bedId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(IMAGE_STORE, "readwrite");
    const store = tx.objectStore(IMAGE_STORE);
    const request = store.getAll();
    request.onsuccess = () => {
      for (const image of request.result as StoredImage[]) {
        if (image.bedId === bedId) store.delete(image.id);
      }
    };
    await transactionDone(tx);
  } catch {
    // best-effort
  } finally {
    db.close();
  }
}

/* ---------- Backup / restore de todas las camas ---------- */

export interface BackupImage extends DraftImage {
  bedId: string;
}

export interface BackupPayload {
  app: "evolucion-ai";
  version: 1;
  exportedAt: string;
  beds: BedRecord[];
  images: BackupImage[];
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function parseBackupJson(text: string): BackupPayload {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(tr("El archivo no es un JSON válido."));
  }
  if (!raw || typeof raw !== "object") {
    throw new Error(tr("El archivo no tiene el formato de backup de Evolución AI."));
  }
  const data = raw as Record<string, unknown>;
  if (data.app !== "evolucion-ai" || !Array.isArray(data.beds)) {
    throw new Error(tr("El archivo no es un backup de Evolución AI."));
  }
  const beds: BedRecord[] = [];
  for (const item of data.beds as unknown[]) {
    if (!item || typeof item !== "object") continue;
    const bed = item as Record<string, unknown>;
    if (typeof bed.id !== "string" || typeof bed.name !== "string") continue;
    const columns: Record<string, unknown> =
      bed.columns && typeof bed.columns === "object" ? (bed.columns as Record<string, unknown>) : {};
    const record: BedRecord = {
      id: bed.id,
      name: bed.name,
      order:
        typeof bed.order === "number" && Number.isFinite(bed.order)
          ? bed.order
          : beds.length + 1,
      input: str(bed.input),
      patient: str(bed.patient),
      columns: {
        diagnostico: str(columns.diagnostico),
        evolucion: str(columns.evolucion),
        plan: str(columns.plan),
      },
      updatedAt: typeof bed.updatedAt === "number" ? bed.updatedAt : Date.now(),
    };
    if (typeof bed.processedSig === "string" && bed.processedSig) {
      record.processedSig = bed.processedSig;
    }
    if (typeof bed.templateId === "string" && bed.templateId) {
      record.templateId = bed.templateId;
    }
    if (bed.handoff && typeof bed.handoff === "object") {
      const handoff = bed.handoff as Record<string, unknown>;
      record.handoff = {
        afiliacion: str(handoff.afiliacion),
        diagnosticos: str(handoff.diagnosticos),
        tratamiento: str(handoff.tratamiento),
        planes: str(handoff.planes),
        updatedAt:
          typeof handoff.updatedAt === "number" ? handoff.updatedAt : Date.now(),
        sourceSig:
          typeof handoff.sourceSig === "string" && handoff.sourceSig
            ? handoff.sourceSig
            : undefined,
      };
    }
    if (Array.isArray(bed.history)) {
      const historyList: HistoryVersion[] = [];
      for (const item of bed.history as unknown[]) {
        if (!item || typeof item !== "object") continue;
        const version = item as Record<string, unknown>;
        const cols: Record<string, unknown> =
          version.columns && typeof version.columns === "object"
            ? (version.columns as Record<string, unknown>)
            : {};
        const origin: HistoryOrigin =
          version.origin === "ia" ||
          version.origin === "manual" ||
          version.origin === "dia" ||
          version.origin === "restore"
            ? version.origin
            : "manual";
        historyList.push({
          id: typeof version.id === "string" && version.id ? version.id : `v-${historyList.length}`,
          at: typeof version.at === "number" && Number.isFinite(version.at) ? version.at : Date.now(),
          origin,
          columns: {
            diagnostico: str(cols.diagnostico),
            evolucion: str(cols.evolucion),
            plan: str(cols.plan),
          },
        });
      }
      if (historyList.length) record.history = historyList;
    }
    if (bed.note && typeof bed.note === "object") {
      const note = bed.note as Record<string, unknown>;
      if (typeof note.path === "string" && note.path) {
        record.note = {
          path: note.path,
          createdAt: str(note.createdAt, new Date().toISOString()),
          model: str(note.model),
          attachmentPaths: Array.isArray(note.attachmentPaths)
            ? (note.attachmentPaths as unknown[]).filter(
                (item): item is string => typeof item === "string",
              )
            : [],
        };
      }
    }
    beds.push(record);
  }
  if (!beds.length) throw new Error(tr("El backup no contiene camas."));

  const images: BackupImage[] = [];
  if (Array.isArray(data.images)) {
    for (const item of data.images as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const image = item as Record<string, unknown>;
      if (
        typeof image.id === "string" &&
        typeof image.dataUrl === "string" &&
        typeof image.bedId === "string"
      ) {
        images.push({
          id: image.id,
          bedId: image.bedId,
          name: str(image.name, "imagen"),
          dataUrl: image.dataUrl,
          date: str(image.date),
        });
      }
    }
  }
  return {
    app: "evolucion-ai",
    version: 1,
    exportedAt: str(data.exportedAt, new Date().toISOString()),
    beds,
    images,
  };
}

export async function exportAllData(): Promise<BackupPayload> {
  const db = await openDb();
  if (!db) {
    return {
      app: "evolucion-ai",
      version: 1,
      exportedAt: new Date().toISOString(),
      beds: await listBeds(),
      images: [],
    };
  }
  try {
    const beds = sortBeds(await getAllBeds(db));
    const stored = await getStoredImages(db);
    const images = stored
      .filter((image) => typeof image.bedId === "string")
      .map((image) => ({
        id: image.id,
        bedId: image.bedId as string,
        name: image.name,
        dataUrl: image.dataUrl,
        date: image.date ?? "",
      }));
    return {
      app: "evolucion-ai",
      version: 1,
      exportedAt: new Date().toISOString(),
      beds,
      images,
    };
  } finally {
    db.close();
  }
}

/** Replaces every stored bed and image with the backup contents. Returns how many beds were imported. */
export async function importAllData(payload: BackupPayload): Promise<number> {
  const db = await openDb();
  if (!db) {
    throw new Error(tr("El almacenamiento local (IndexedDB) no está disponible en este dispositivo."));
  }
  try {
    const tx = db.transaction([BED_STORE, IMAGE_STORE, LEGACY_META_STORE], "readwrite");
    tx.objectStore(BED_STORE).clear();
    tx.objectStore(IMAGE_STORE).clear();
    tx.objectStore(LEGACY_META_STORE).delete(LEGACY_KEY);
    const bedStore = tx.objectStore(BED_STORE);
    const imageStore = tx.objectStore(IMAGE_STORE);
    for (const bed of payload.beds) bedStore.put(JSON.parse(JSON.stringify(bed)));
    for (const image of payload.images) imageStore.put(image);
    await transactionDone(tx);
    return payload.beds.length;
  } finally {
    db.close();
  }
}
