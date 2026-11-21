export interface SavedRecording {
  id: string;
  createdAt: number;
  durationSec: number;
  mimeType: string;
  blob: Blob;
}

const DB_NAME = "vexsa_recordings_db";
const STORE_NAME = "recordings";
const DB_VERSION = 1;

let memoryFallback: SavedRecording[] = [];

function openRecordingsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open DB"));
  });
}

export async function loadRecordings(): Promise<SavedRecording[]> {
  try {
    const db = await openRecordingsDb();
    return await new Promise<SavedRecording[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedRecording[]) ?? [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error ?? new Error("Failed to load recordings"));
    });
  } catch {
    return [...memoryFallback].sort((a, b) => b.createdAt - a.createdAt);
  }
}

export async function saveRecording(
  blob: Blob,
  durationSec: number
): Promise<SavedRecording> {
  const item: SavedRecording = {
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    durationSec: Math.max(1, Math.round(durationSec)),
    mimeType: blob.type || "audio/webm",
    blob,
  };

  try {
    const db = await openRecordingsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error("Failed to save recording"));
    });
  } catch {
    memoryFallback = [item, ...memoryFallback];
  }

  return item;
}

export async function deleteRecording(id: string): Promise<void> {
  try {
    const db = await openRecordingsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error("Failed to delete recording"));
    });
  } catch {
    memoryFallback = memoryFallback.filter((item) => item.id !== id);
  }
}

export function getBestAudioMimeType(): string | undefined {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return undefined;
  }
  const candidates = [
    "audio/mp4",
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore MIME check error
    }
  }
  return undefined;
}

export function formatTimerSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
