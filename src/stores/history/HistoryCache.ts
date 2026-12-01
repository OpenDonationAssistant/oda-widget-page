import type {
  Amount,
  HistoryItemData,
  HistoryItemDataActionRequest,
  HistoryItemDataAttachment,
  HistoryItemDataReelResult,
  HistoryItemDataTargetGoal,
} from "@opendonationassistant/history-service";

export const HISTORY_DB_NAME = "history-items";
export const HISTORY_DB_VERSION = 1;
export const HISTORY_ITEMS_STORE_NAME = "items";
export const HISTORY_SYNC_STORE_NAME = "sync";
export const HISTORY_PAGE_STORE_NAME = "page-load";
export const HISTORY_RECIPIENT_INDEX_NAME = "byRecipient";
export const DEFAULT_LAST_MODIFIED = new Date(0).toString();

export interface HistoryItem {
  recipientId: string;
  id: string;
  originId: string;
  amount: Amount;
  nickname: string;
  system: string;
  event: string;
  count: number;
  levelName: string;
  goals: HistoryItemDataTargetGoal[];
  rouletteResults: HistoryItemDataReelResult[];
  message: string;
  attachments: HistoryItemDataAttachment[];
  actions: HistoryItemDataActionRequest[];
  timestamp: Date;
  date: string;
  time: string;
  active: boolean;
  lastModified: string;
}

export interface WorkerSyncState {
  recipientId: string;
  lastModified?: Date;
}

export interface PageLoadState {
  recipientId: string;
  after?: Date;
}

export interface HistorySyncedMessage {
  type: "HISTORY_SYNCED";
}

const dateTimeFormat = new Intl.DateTimeFormat("ru-RU", {
  month: "long",
  day: "numeric",
});

const timeFormat = new Intl.DateTimeFormat("ru-RU", {
  hour: "numeric",
  minute: "numeric",
});

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ??
          new DOMException("IndexedDB request failed", "UnknownError"),
      );
  });
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

export function openHistoryDB(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      const request = indexedDB.open(HISTORY_DB_NAME, HISTORY_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(HISTORY_SYNC_STORE_NAME)) {
          db.createObjectStore(HISTORY_SYNC_STORE_NAME, {
            keyPath: "recipientId",
          });
        }
        if (!db.objectStoreNames.contains(HISTORY_PAGE_STORE_NAME)) {
          db.createObjectStore(HISTORY_PAGE_STORE_NAME, {
            keyPath: "recipientId",
          });
        }
        const items = db.objectStoreNames.contains(HISTORY_ITEMS_STORE_NAME)
          ? request.transaction!.objectStore(HISTORY_ITEMS_STORE_NAME)
          : db.createObjectStore(HISTORY_ITEMS_STORE_NAME, { keyPath: "id" });
        if (!items.indexNames.contains(HISTORY_RECIPIENT_INDEX_NAME)) {
          items.createIndex(HISTORY_RECIPIENT_INDEX_NAME, [
            "recipientId",
            "timestamp",
          ]);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        console.error("failed to open history cache", request.error);
        resolve(null);
      };
      request.onblocked = () => resolve(null);
    });
  }
  return dbPromise;
}

export async function readCachedItems(
  recipientId: string,
): Promise<HistoryItem[]> {
  const db = await openHistoryDB();
  if (!db) {
    return [];
  }
  const recipientIdRange = IDBKeyRange.bound(
    [recipientId],
    [recipientId, []],
  );
  const tx = db.transaction(HISTORY_ITEMS_STORE_NAME, "readonly");
  const idx = tx.objectStore(HISTORY_ITEMS_STORE_NAME).index(
    HISTORY_RECIPIENT_INDEX_NAME,
  );
  const items = await requestToPromise<HistoryItem[]>(
    idx.getAll(recipientIdRange),
  );
  return items.reverse();
}

export async function writeItems(items: HistoryItem[]): Promise<void> {
  if (items.length === 0) {
    return;
  }
  const db = await openHistoryDB();
  if (!db) {
    return;
  }
  return new Promise<void>((resolve, reject) => {
    try {
      const tx = db.transaction(HISTORY_ITEMS_STORE_NAME, "readwrite");
      const store = tx.objectStore(HISTORY_ITEMS_STORE_NAME);
      items.forEach((item) => store.put(item));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () =>
        reject(tx.error ?? new DOMException("Aborted", "AbortError"));
    } catch (error) {
      reject(error);
    }
  });
}

async function readRecord<T extends { recipientId: string }>(
  storeName: string,
  recipientId: string,
  defaultState: T,
  label: string,
): Promise<T> {
  const db = await openHistoryDB();
  if (!db) {
    return defaultState;
  }
  return new Promise<T>((resolve) => {
    try {
      const tx = db.transaction(storeName, "readonly");
      const request = tx.objectStore(storeName).get(recipientId);
      tx.oncomplete = () =>
        resolve((request.result as T | undefined) ?? defaultState);
      tx.onerror = () => {
        console.error(`failed to read ${label}`, tx.error);
        resolve(defaultState);
      };
      tx.onabort = () => resolve(defaultState);
    } catch (error) {
      console.error(`failed to read ${label}`, error);
      resolve(defaultState);
    }
  });
}

async function writeRecord<T extends { recipientId: string }>(
  storeName: string,
  state: T,
  label: string,
): Promise<void> {
  const db = await openHistoryDB();
  if (!db) {
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(state);
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        console.error(`failed to write ${label}`, tx.error);
        resolve();
      };
      tx.onabort = () => resolve();
    } catch (error) {
      console.error(`failed to write ${label}`, error);
      resolve();
    }
  });
}

export function readWorkerSyncState(
  recipientId: string,
): Promise<WorkerSyncState> {
  return readRecord<WorkerSyncState>(
    HISTORY_SYNC_STORE_NAME,
    recipientId,
    { recipientId },
    "history worker sync state",
  );
}

export function writeWorkerSyncState(state: WorkerSyncState): Promise<void> {
  return writeRecord(
    HISTORY_SYNC_STORE_NAME,
    state,
    "history worker sync state",
  );
}

export function readPageLoadState(
  recipientId: string,
): Promise<PageLoadState> {
  return readRecord<PageLoadState>(
    HISTORY_PAGE_STORE_NAME,
    recipientId,
    { recipientId },
    "history page load state",
  );
}

export function writePageLoadState(state: PageLoadState): Promise<void> {
  return writeRecord(
    HISTORY_PAGE_STORE_NAME,
    state,
    "history page load state",
  );
}

/** Maps a history-service item into the shape persisted in IndexedDB. */
export function toHistoryItem(
  recipientId: string,
  item: HistoryItemData,
): HistoryItem {
  const timestamp = item.timestamp ? new Date(item.timestamp) : new Date();
  return {
    recipientId,
    id: item.id ?? "",
    originId: item.originId ?? "",
    amount: item.amount ?? { major: 0, minor: 0, currency: "RUB" },
    nickname: item.nickname ?? "Аноним",
    goals: item.goals ?? [],
    message: item.message ?? "",
    attachments: item.attachments ?? [],
    actions: item.actions ?? [],
    timestamp,
    date: dateTimeFormat.format(timestamp),
    time: timeFormat.format(timestamp),
    active: false,
    system: item.system ?? "ODA",
    event: item.type ?? "payment",
    count: item.count ?? 0,
    levelName: item.levelName ?? "",
    rouletteResults: item.reelResults ?? [],
    lastModified: item.lastModified ?? DEFAULT_LAST_MODIFIED, // TODO is it really optional?
  };
}
