import type { Columns } from "./core";

export interface DraftImage {
  id: string;
  name: string;
  dataUrl: string;
  date: string;
}

export interface BedRecord {
  id: string;
  name: string;
  order: number;
  input: string;
  patient: string;
  columns: Columns;
  updatedAt: number;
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
    updatedAt: Date.now(),
  };
}

export function isBedEmpty(bed: BedRecord): boolean {
  return (
    !bed.input.trim() &&
    !bed.patient.trim() &&
    !bed.columns.diagnostico.trim() &&
    !bed.columns.evolucion.trim() &&
    !bed.columns.plan.trim()
  );
}

export function nextBedName(beds: BedRecord[]): string {
  let max = 0;
  for (const bed of beds) {
    const match = /^cama\s+(\d+)$/i.exec(bed.name.trim());
    if (match) max = Math.max(max, Number.parseInt(match[1], 10));
  }
  return `CAMA ${Math.max(max, beds.length) + 1}`;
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
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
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

  const base = createBed("CAMA 1", 1);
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
  if (!db) return [createBed("CAMA 1", 1)];
  try {
    let beds = await getAllBeds(db);
    if (!beds.length) {
      const migrated = await migrateLegacyDraft(db);
      if (migrated) beds = [migrated];
    }
    if (!beds.length) {
      const fresh = createBed("CAMA 1", 1);
      await putBed(db, fresh);
      beds = [fresh];
    }
    return sortBeds(beds);
  } catch {
    return [createBed("CAMA 1", 1)];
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
