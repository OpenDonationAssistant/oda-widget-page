import {
  downloadCsv,
  getCsvStatus,
  getHistory,
  printCsv,
  repeatAlert,
} from "@opendonationassistant/history-service";
import { log } from "../../logging";
import {
  customPeriodDuration,
  defaultHistoryFilters,
  HISTORY_FILTER_DEFINITIONS,
  HistoryCalendarPeriod,
  HistoryCustomPeriod,
  HistoryFilterFlag,
  HistoryFilters,
  HistoryFiltersFlags,
  matchesHistoryFilters,
} from "./HistoryFilters";
import {
  readCachedItems,
  readSyncState,
  toHistoryItem,
  writeItems,
  writeSyncState,
  type HistoryItem,
  type HistorySyncState,
} from "./HistoryCache";
import { Event } from "../../bus/Event";
import { createContext, useContext } from "react";
import { makeAutoObservable, reaction } from "mobx";
import { ObjectWrapper, sleep } from "../../utils";
import { onEvent, onWorkerControlMessage } from "../../worker";
import { useAuth } from "../../contexts/AuthContext";
import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";

export type { HistoryItem, HistorySyncState } from "./HistoryCache";

export interface History {
  items: HistoryItem[];
}

export class AllHistory implements History {
  constructor(public items: HistoryItem[]) {
    makeAutoObservable(this);
  }
}

export class FilteredHistory implements History {
  public readonly flags: HistoryFilters;

  constructor(
    private widgetId: string,
    private history: History,
    flags: Partial<HistoryFilters> = {},
  ) {
    this.flags = { ...this.loadFlags(), ...flags };
    makeAutoObservable(this);
    reaction(
      () => ({ ...this.flags }),
      (flags) => this.saveFlags(flags),
    );
  }

  private isVisible(item: HistoryItem): boolean {
    return matchesHistoryFilters(item, this.flags);
  }

  public get items(): HistoryItem[] {
    return this.history.items.filter((item) => this.isVisible(item));
  }

  private loadFlags(): HistoryFiltersFlags {
    const defaults = defaultHistoryFilters();
    const flags = {} as HistoryFiltersFlags;
    for (const definition of HISTORY_FILTER_DEFINITIONS) {
      flags[definition.key] = this.readFlag(
        definition.key,
        defaults[definition.key],
      );
    }
    return flags;
  }

  private readFlag(key: HistoryFilterFlag, defaultValue: boolean): boolean {
    try {
      const value = localStorage.getItem(this.storageKey(key));
      return value === null ? defaultValue : (JSON.parse(value) as boolean);
    } catch (error) {
      log.warn({ error, key }, "failed to read history filter flag");
      return defaultValue;
    }
  }

  private saveFlags(flags: HistoryFiltersFlags) {
    for (const definition of HISTORY_FILTER_DEFINITIONS) {
      this.writeFlag(definition.key, flags[definition.key]);
    }
  }

  public setFlag(key: HistoryFilterFlag, value: boolean) {
    this.flags[key] = value;
  }

  private writeFlag(key: HistoryFilterFlag, value: boolean) {
    try {
      localStorage.setItem(this.storageKey(key), JSON.stringify(value));
    } catch (error) {
      log.warn({ error, key }, "failed to save history filter flag");
    }
  }

  private storageKey(key: HistoryFilterFlag): string {
    return `${this.widgetId}.${key}`;
  }
}

export interface HistoryStoreConfig {
  period?: Date | HistoryCalendarPeriod | HistoryCustomPeriod;
  amount?: number;
}

export interface HistoryStore {
  today: string;
  get({ period, amount }: HistoryStoreConfig): Promise<History>;
  export({
    after,
    before,
    events,
    systems,
  }: {
    after?: string;
    before?: string;
    events?: string[];
    systems?: string[];
  }): Promise<void>;
  alert(item: HistoryItem): Promise<void>;
}

function startOfDay(date: Date): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start;
}

function startOfWeek(date: Date): Date {
  const start = startOfDay(date);
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function calendarPeriodStart(period: HistoryCalendarPeriod, now: Date): Date {
  switch (period) {
    case "day":
      return startOfDay(now);
    case "week":
      return startOfWeek(now);
    case "month":
      return startOfMonth(now);
    case "all":
    default:
      return new Date(0);
  }
}

export function asDate(
  period: Date | HistoryCalendarPeriod | HistoryCustomPeriod,
  now: Date = new Date(),
): Date {
  if (period instanceof Date) {
    return period;
  }
  if (typeof period === "string") {
    return calendarPeriodStart(period, now);
  }
  return new Date(now.getTime() - customPeriodDuration(period));
}

export function getAlertOriginId(event: Event): string | null {
  if (event.type !== "AlertStarted" && event.type !== "AlertFinished") {
    return null;
  }
  const originId = event.get<unknown>("originId");
  if (originId === undefined || originId === null) {
    return null;
  }
  return String(originId);
}

export class DefaultHistoryStore implements HistoryStore {
  private readonly _pageSize = 50;
  private history = new AllHistory([]);
  private _activeOriginId: string | null = null;

  public get today() {
    return dateTimeFormat.format(new Date());
  }

  constructor(
    private readonly recipientId: string,
    private readonly token: string,
  ) {
    void this.refreshCachedItems();
    onEvent((event) => {
      const originId = getAlertOriginId(event);
      if (!originId) {
        return;
      }
      if (event.type === "AlertStarted") {
        this.setActiveAlert(originId);
      } else if (event.type === "AlertFinished") {
        this.clearActiveAlert(originId);
      }
    });
    onWorkerControlMessage((message) => {
      if (message.type === "HISTORY_SYNCED") {
        void this.refreshCachedItems();
      }
    });
  }

  private isActive(item: HistoryItem): boolean {
    if (!this._activeOriginId) {
      return false;
    }
    return (
      item.originId === this._activeOriginId || item.id === this._activeOriginId
    );
  }

  private setActiveAlert(originId: string): void {
    this._activeOriginId = originId;
    this.syncActiveItems();
  }

  private clearActiveAlert(originId: string): void {
    if (this._activeOriginId !== originId) {
      return;
    }
    this._activeOriginId = null;
    this.syncActiveItems();
  }

  private syncActiveItems(): void {
    for (const item of this.history.items) {
      const active = this.isActive(item);
      if (item.active !== active) {
        item.active = active;
      }
    }
  }

  private async refreshCachedItems(): Promise<void> {
    try {
      const cached = await readCachedItems(this.recipientId);
      this.history.items = cached.map((item) => ({
        ...item,
        active: this.isActive(item),
      }));
      log.debug({ cached }, "Loaded cached items");
    } catch (error) {
      log.error(error, "failed to load cached history items");
    }
  }

  private async loadOldItems(
    state: HistorySyncState,
    after?: Date,
    amount?: number,
  ) {
    if (after === undefined && amount === undefined) {
      return [];
    }
    let updatedState = { ...state };
    let oldItems: HistoryItem[] = [];
    if (after) {
      if (!state.after || after < state.after) {
        oldItems = await this.load(
          this.cursor({
            after: after.toISOString(),
            before: state.after?.toISOString() ?? undefined,
          }),
        );
        updatedState.after = after;
      }
    }
    const loadedAmount = this.history.items.length + oldItems.length;
    if (amount && amount > loadedAmount) {
      const pagesAmount = amount / this._pageSize;
      const cursor = this.cursor({});
      const limitedCursor = async (page: number) => {
        if (page > pagesAmount) return Promise.resolve([]);
        return cursor(page);
      };
      const loaded = await this.load(limitedCursor);
      oldItems = [...oldItems, ...loaded];
    }
    await writeSyncState(updatedState);
    return oldItems;
  }

  public async get({ period, amount }: HistoryStoreConfig): Promise<History> {
    const after = period ? asDate(period) : undefined;
    await navigator.locks.request("history", async () => {
      return readSyncState(this.recipientId).then(async (state) => {
        const oldItems = await this.loadOldItems(state, after, amount);
        log.debug({ oldItems }, "Loaded old items");
        // A HISTORY_SYNCED refresh can interleave with the paging above (the
        // loaded items are already in IndexedDB by now), so append only items
        // that are not in memory yet.
        const knownIds = new Set(this.history.items.map((item) => item.id));
        const uniqueItems = oldItems
          .filter((item) => !knownIds.has(item.id))
          .map((item) => ({ ...item, active: this.isActive(item) }));
        this.history.items = [...this.history.items, ...uniqueItems];
      });
    });
    return this.history;
  }

  private cursor(
    query: Partial<{
      after?: string;
      before?: string;
      lastModifiedAfter?: string;
    }>,
  ): (page: number) => Promise<HistoryItem[]> {
    return async (page) => {
      const response = await getHistory({
        baseURL: process.env.REACT_APP_HISTORY_API_ENDPOINT,
        headers: {
          Authorization: `Bearer ${this.token}`,
        },
        query: {
          size: this._pageSize,
          sort: "timestamp,desc",
          page: page,
          ...query,
        },
      });
      return (response.data?.content ?? []).map((item) =>
        toHistoryItem(this.recipientId, item),
      );
    };
  }

  private async load(
    loader: (page: number) => Promise<HistoryItem[]>,
  ): Promise<HistoryItem[]> {
    let finished = false;
    let page = 0;
    let loaded: HistoryItem[] = [];

    do {
      log.debug({ page }, "Loading next page");

      const data = await loader(page);
      const size = data.length ?? 0;
      if (size < 1) {
        log.debug("Finished because size is small");
        finished = true;
        break;
      }
      finished = size < this._pageSize;
      loaded = [...loaded, ...data];
      if (!finished) {
        page = page + 1;
      }
    } while (!finished);

    log.debug({ loaded }, "Loaded items");
    await writeItems(loaded);
    return loaded;
  }

  public async export({
    after,
    before,
    events,
    systems,
  }: {
    after?: string;
    before?: string;
    events?: string[];
    systems?: string[];
  }): Promise<void> {
    const response = await printCsv({
      baseURL: process.env.REACT_APP_HISTORY_API_ENDPOINT,
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
      body: {
        after: after,
        before: before,
        events: events,
        systems: systems,
      },
    });
    let ready = false;
    while (!ready) {
      await sleep(1000);
      ready =
        (
          await getCsvStatus({
            baseURL: process.env.REACT_APP_HISTORY_API_ENDPOINT,
            headers: { Authorization: `Bearer ${this.token}` },
            path: {
              id: response?.data?.printId ?? "",
            },
          })
        )?.data?.ready ?? false;
    }
    const csv = await downloadCsv({
      baseURL: process.env.REACT_APP_HISTORY_API_ENDPOINT,
      headers: { Authorization: `Bearer ${this.token}` },
      path: { id: response?.data?.printId ?? "" },
    });

    const blob = new Blob([csv?.data ?? ""], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "history.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  public async alert(item: HistoryItem): Promise<void> {
    await repeatAlert({
      baseURL: process.env.REACT_APP_HISTORY_API_ENDPOINT,
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
      body: { historyItemId: item.id },
    });
  }
}

const dateTimeFormat = new Intl.DateTimeFormat("ru-RU", {
  month: "long",
  day: "numeric",
});

export const HistoryStoreContext = createContext<ObjectWrapper<HistoryStore>>(
  new ObjectWrapper<HistoryStore>(null),
);

export function useHistoryStore() {
  const { recipientId } = useLoaderData() as WidgetData;
  const { accessToken } = useAuth();
  const context = useContext(HistoryStoreContext);

  if (!context.value) {
    if (!accessToken) {
      throw new Error("useHistoryStore must be used within an AuthProvider");
    }
    context.value = new DefaultHistoryStore(recipientId, accessToken);
  }
  return { store: context.value };
}
