/// <reference lib="webworker" />

import { getHistory } from "@opendonationassistant/history-service";
import type { Event, EventBus } from "../../../bus/EventBus";
import {
  readWorkerSyncState,
  toHistoryItem,
  writeItems,
  writeWorkerSyncState,
  type HistoryItem,
  type HistorySyncedMessage,
} from "../../../stores/history/HistoryCache";
import { log } from "./log";

const PAGE_SIZE = 50;
const LOG_PREFIX = "[history]";

const HISTORY_EVENT_TYPES = new Set([
  "Alert",
  "payment",
  "TwitchChannelCheerEvent",
  "TwitchChannelFollowEvent",
  "TwitchChannelRaidEvent",
  "TwitchChannelSubscribeEvent",
  "TwitchChannelSubscriptionGiftEvent",
]);

function isHistoryEvent(event: Event): boolean {
  if (HISTORY_EVENT_TYPES.has(event.type)) {
    return true;
  }
  return Boolean(event.get<string>("system") && event.get<string>("event"));
}

type HistoryQuery = Partial<{
  after: string;
  before: string;
  lastModifiedAfter: string;
}>;

let currentToken: string | null = null;
let currentRecipientId: string | null = null;
let unsubscribe: (() => void) | null = null;
let broadcastMessage: ((message: unknown) => void) | null = null;
let syncRunning = false;
let syncQueued = false;

export function register(
  token: string,
  recipientId: string,
  eventbus: EventBus,
  broadcast: (message: unknown) => void,
): void {
  deregister();
  currentToken = token;
  currentRecipientId = recipientId;
  broadcastMessage = broadcast;
  unsubscribe = eventbus.subscribe((event) => {
    if (isHistoryEvent(event)) {
      queueSync();
    }
  });
  queueSync();
}

export function deregister(): void {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  currentToken = null;
  currentRecipientId = null;
  broadcastMessage = null;
  syncQueued = false;
}

function queueSync(): void {
  if (!currentToken || !currentRecipientId) {
    return;
  }
  if (syncRunning) {
    syncQueued = true;
    return;
  }
  syncRunning = true;
  void syncNewItems().finally(() => {
    syncRunning = false;
    if (syncQueued) {
      syncQueued = false;
      queueSync();
    }
  });
}

async function syncNewItems(): Promise<void> {
  const token = currentToken;
  const recipientId = currentRecipientId;
  if (!token || !recipientId) {
    return;
  }
  try {
    const state = await readWorkerSyncState(recipientId);
    if (!state.lastModified) {
      await writeWorkerSyncState({
        recipientId,
        lastModified: new Date(),
      });
      return;
    }
    const syncedAt = new Date();
    const newItems = await loadHistory(token, recipientId, {
      lastModifiedAfter: state.lastModified.toISOString(),
    });
    log("DEBUG", `${LOG_PREFIX} loaded ${newItems.length} new items`);
    await writeWorkerSyncState({ recipientId, lastModified: syncedAt });
    if (newItems.length > 0) {
      const message: HistorySyncedMessage = { type: "HISTORY_SYNCED" };
      broadcastMessage?.(message);
    }
  } catch (error) {
    log("ERROR", `${LOG_PREFIX} failed to sync new items`, error);
  }
}

async function loadHistory(
  token: string,
  recipientId: string,
  query: HistoryQuery,
): Promise<HistoryItem[]> {
  let page = 0;
  let loaded: HistoryItem[] = [];

  for (;;) {
    const response = await getHistory({
      baseURL: process.env.REACT_APP_HISTORY_API_ENDPOINT,
      headers: {
        Authorization: `Bearer ${token}`,
      },
      query: {
        size: PAGE_SIZE,
        sort: "timestamp,desc",
        page: page,
        ...query,
      },
    });
    const items = (response.data?.content ?? []).map((item) =>
      toHistoryItem(recipientId, item),
    );
    loaded = [...loaded, ...items];
    if (items.length < PAGE_SIZE) {
      break;
    }
    page = page + 1;
  }

  await writeItems(loaded);
  return loaded;
}
