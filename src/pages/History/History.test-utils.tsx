import type { FC, ReactNode } from "react";
import { createElement, useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import axios from "axios";
import {
  AllHistory,
  FilteredHistory,
  HistoryStoreContext,
} from "../../stores/history/HistoryStoreV2";
import type {
  HistoryItem,
  HistoryStore,
} from "../../stores/history/HistoryStoreV2";
import { DemoHistoryStore } from "../../stores/history/DemoHistoryStore";
import { ObjectWrapper } from "../../utils";
import { AuthProvider } from "../../contexts/AuthContext";
import { defaultHistoryFilters } from "../../stores/history/HistoryFilters";
import type { HistoryFiltersFlags } from "../../stores/history/HistoryFilters";
import type { WidgetData } from "../../types/WidgetData";

/* ------------------------------------------------------------------ */
/*  Mock helpers for the History widget story interaction tests        */
/* ------------------------------------------------------------------ */

const dateTimeFormat = new Intl.DateTimeFormat("ru-RU", {
  month: "long",
  day: "numeric",
});

const timeFormat = new Intl.DateTimeFormat("ru-RU", {
  hour: "numeric",
  minute: "numeric",
});

/** Same date format the store uses for `HistoryItem.date` (e.g. "19 ноября"). */
export function today(now: Date = new Date()): string {
  return dateTimeFormat.format(now);
}

/* ------------------------------------------------------------------ */
/*  HistoryItem factory (all required fields are filled in)            */
/* ------------------------------------------------------------------ */

export interface HistoryItemParams {
  nickname?: string;
  system?: string;
  event?: string;
  amount?: number;
  message?: string;
  timestamp?: Date;
  id?: string;
  count?: number;
  date?: string;
  time?: string;
}

let itemSequence = 0;

export function createHistoryItem(
  params: HistoryItemParams = {},
): HistoryItem {
  itemSequence += 1;
  const id = params.id ?? `history-item-${itemSequence}`;
  const timestamp = params.timestamp ?? new Date();

  return {
    recipientId: "recipient",
    id,
    originId: id,
    amount: { major: params.amount ?? 0, minor: 0, currency: "RUB" },
    nickname: params.nickname ?? "Аноним",
    system: params.system ?? "ODA",
    event: params.event ?? "payment",
    count: params.count ?? 0,
    levelName: "",
    goals: [],
    rouletteResults: [],
    message: params.message ?? "",
    attachments: [],
    actions: [],
    timestamp,
    date: params.date ?? dateTimeFormat.format(timestamp),
    time: params.time ?? timeFormat.format(timestamp),
    active: false,
    lastModified: "",
  };
}

/* ------------------------------------------------------------------ */
/*  FilteredHistory factory                                            */
/* ------------------------------------------------------------------ */

/**
 * Builds a real `FilteredHistory` (the component calls `setFlag`/`flags`
 * and reads the filtered `items` getter). Every filter flag is passed
 * explicitly so persisted localStorage flags cannot leak into a story.
 */
export function createFilteredHistory(
  items: HistoryItem[] = [],
  flags: Partial<HistoryFiltersFlags> = {},
): FilteredHistory {
  const defaults = defaultHistoryFilters();
  const {
    period: _period,
    customPeriod: _customPeriod,
    ...defaultFlags
  } = defaults;

  return new FilteredHistory("story-history", new AllHistory(items), {
    ...defaultFlags,
    ...flags,
  });
}

/* ------------------------------------------------------------------ */
/*  Loader data (HistoryItem's Description and AddHistoryItemModal     */
/*  both call useLoaderData())                                         */
/* ------------------------------------------------------------------ */

export function createWidgetData(): WidgetData {
  return {
    recipientId: "recipient",
    widgetId: "widget",
    settings: [],
    features: [],
    conf: { topic: { alertWidgetCommans: "commands" } },
  };
}

/* ------------------------------------------------------------------ */
/*  Data-router decorator: useLoaderData needs a data router           */
/* ------------------------------------------------------------------ */

const StoryRouter: FC<{ story: () => ReactNode }> = ({ story }) => {
  // The router is created once per mount so re-renders inside the story
  // (e.g. expanding a follow group) do not reset the route element.
  const [router] = useState(() =>
    createMemoryRouter([
      {
        path: "*",
        element: createElement(story as FC),
        loader: () => createWidgetData(),
      },
    ]),
  );
  // `HistoryItem` calls `useHistoryStore`, which needs the auth context and a
  // history store. Stories render outside the app root, so provide both; a
  // real `DefaultHistoryStore` would touch IndexedDB and the SharedWorker.
  const [historyStore] = useState(
    () => new ObjectWrapper<HistoryStore>(new DemoHistoryStore()),
  );

  return (
    <AuthProvider>
      <HistoryStoreContext.Provider value={historyStore}>
        <RouterProvider router={router} />
      </HistoryStoreContext.Provider>
    </AuthProvider>
  );
};

export function withRouter(Story: () => ReactNode) {
  return <StoryRouter story={Story} />;
}

/* ------------------------------------------------------------------ */
/*  Network isolation                                                  */
/* ------------------------------------------------------------------ */

/**
 * Importing `HistoryPage` pulls in `HistoryItem`, which imports `socket.ts`.
 * That module creates a STOMP client and calls `activate()` at module
 * evaluation time, so with `REACT_APP_WS_ENDPOINT` inlined by the Storybook
 * build a real WebSocket connection to the ODA backend is opened before any
 * story renders. Storybook has no backend session, so that only risks console
 * errors (and violates the "no network in stories" rule).
 *
 * Replacing the global WebSocket with an inert implementation keeps the
 * stomp client in the CONNECTING state forever: it never opens, never errors
 * and never schedules a reconnect, so no network traffic leaves the page.
 * This MUST run before `./HistoryPage` is imported (see the import order in
 * HistoryPage.stories.tsx), which is why it is a module side effect.
 */
function installSilentWebSocket(): void {
  class SilentWebSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;

    binaryType = "blob";
    readyState = 0;
    url: string;

    onopen: ((event: unknown) => void) | null = null;
    onclose: ((event: unknown) => void) | null = null;
    onerror: ((event: unknown) => void) | null = null;
    onmessage: ((event: unknown) => void) | null = null;

    constructor(url: string) {
      this.url = url;
    }

    send(): void {}
    close(): void {}
  }

  (window as unknown as { WebSocket: unknown }).WebSocket =
    SilentWebSocket as unknown;
}

installSilentWebSocket();

let paymentPageConfigStubbed = false;

/**
 * `HistoryComponent` always mounts `AddHistoryItemModal`, whose
 * `PaymentPageConfig` constructor fires an axios GET to
 * `/config/paymentpage` on mount. Storybook has no backend, so that request
 * would only produce console errors. Intercept that single URL and leave
 * every other axios call untouched.
 */
export function stubPaymentPageConfigRequests(): void {
  if (paymentPageConfigStubbed) {
    return;
  }
  paymentPageConfigStubbed = true;

  const client = axios as unknown as {
    get: (url: string, config?: unknown) => Promise<unknown>;
  };
  const originalGet = client.get.bind(client);

  client.get = (url, config) => {
    if (typeof url === "string" && url.includes("/config/paymentpage")) {
      // PaymentPageConfig only reads `data.value[...]` with fallbacks.
      return Promise.resolve({ data: { value: {} } });
    }
    return originalGet(url, config);
  };
}
