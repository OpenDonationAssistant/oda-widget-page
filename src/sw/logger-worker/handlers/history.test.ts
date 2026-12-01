/**
 * @jest-environment node
 */
jest.mock("@opendonationassistant/history-service", () => ({
  getHistory: jest.fn(),
}));
jest.mock("../../../stores/history/HistoryCache", () => ({
  readWorkerSyncState: jest.fn(),
  writeWorkerSyncState: jest.fn(),
  writeItems: jest.fn(),
  toHistoryItem: jest.fn(
    (recipientId: string, item: Record<string, unknown>) => ({
      ...item,
      recipientId,
    }),
  ),
}));
jest.mock("./log", () => ({ log: jest.fn() }));

import { getHistory } from "@opendonationassistant/history-service";
import {
  readWorkerSyncState,
  toHistoryItem,
  writeItems,
  writeWorkerSyncState,
} from "../../../stores/history/HistoryCache";
import { Event } from "../../../bus/Event";
import type { EventBus } from "../../../bus/EventBus";
import { deregister, register } from "./history";

const getHistoryMock = getHistory as unknown as jest.Mock;
const readWorkerSyncStateMock = readWorkerSyncState as unknown as jest.Mock;
const toHistoryItemMock = toHistoryItem as unknown as jest.Mock;
const writeItemsMock = writeItems as unknown as jest.Mock;
const writeWorkerSyncStateMock = writeWorkerSyncState as unknown as jest.Mock;

function createEventBus() {
  const listeners = new Set<(event: Event) => void>();
  const subscribe = jest.fn((listener: (event: Event) => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  });
  const eventbus = { push: jest.fn(), subscribe } as unknown as EventBus;
  return {
    eventbus,
    subscribe,
    emit: (event: Event) => listeners.forEach((listener) => listener(event)),
  };
}

function createBroadcast() {
  return jest.fn();
}

async function flushPromises(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

const lastModified = new Date("2026-11-01T00:00:00.000Z");

beforeEach(() => {
  deregister();
  jest.clearAllMocks();
  // CRA sets `resetMocks: true`, so per-test implementations must be restated.
  toHistoryItemMock.mockImplementation(
    (recipientId: string, item: Record<string, unknown>) => ({
      ...item,
      recipientId,
    }),
  );
  writeItemsMock.mockResolvedValue(undefined);
  writeWorkerSyncStateMock.mockResolvedValue(undefined);
});

describe("history worker handler", () => {
  it("starts the cursor without fetching on the first ever sync", async () => {
    readWorkerSyncStateMock.mockResolvedValue({ recipientId: "recipient-1" });
    const { eventbus, subscribe } = createEventBus();
    const broadcast = createBroadcast();

    register("token", "recipient-1", eventbus, broadcast);
    await flushPromises();

    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(getHistoryMock).not.toHaveBeenCalled();
    expect(writeWorkerSyncStateMock).toHaveBeenCalledWith({
      recipientId: "recipient-1",
      lastModified: expect.any(Date),
    });
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("loads items changed since the cursor and notifies pages", async () => {
    readWorkerSyncStateMock.mockResolvedValue({
      recipientId: "recipient-1",
      lastModified,
    });
    getHistoryMock.mockResolvedValue({
      data: { content: [{ id: "item-1" }, { id: "item-2" }] },
    });
    const { eventbus } = createEventBus();
    const broadcast = createBroadcast();

    register("token", "recipient-1", eventbus, broadcast);
    await flushPromises();

    expect(getHistoryMock).toHaveBeenCalledTimes(1);
    expect(getHistoryMock).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: { Authorization: "Bearer token" },
        query: expect.objectContaining({
          lastModifiedAfter: lastModified.toISOString(),
        }),
      }),
    );
    expect(writeItemsMock).toHaveBeenCalledWith([
      expect.objectContaining({ id: "item-1", recipientId: "recipient-1" }),
      expect.objectContaining({ id: "item-2", recipientId: "recipient-1" }),
    ]);
    expect(writeWorkerSyncStateMock).toHaveBeenCalledWith({
      recipientId: "recipient-1",
      lastModified: expect.any(Date),
    });
    expect(broadcast).toHaveBeenCalledTimes(1);
    expect(broadcast).toHaveBeenCalledWith({ type: "HISTORY_SYNCED" });
  });

  it("syncs on events and collapses a burst into one follow-up sync", async () => {
    readWorkerSyncStateMock.mockResolvedValue({
      recipientId: "recipient-1",
      lastModified,
    });
    getHistoryMock.mockResolvedValue({ data: { content: [] } });
    const { eventbus, emit } = createEventBus();

    register("token", "recipient-1", eventbus, createBroadcast());
    await flushPromises();
    expect(getHistoryMock).toHaveBeenCalledTimes(1);

    emit(new Event("Alert", []));
    emit(new Event("Alert", []));
    emit(new Event("Alert", []));
    await flushPromises();

    // One sync for the first event, one collapsed follow-up for the rest.
    expect(getHistoryMock).toHaveBeenCalledTimes(3);
  });

  it("ignores events that cannot change history items", async () => {
    readWorkerSyncStateMock.mockResolvedValue({
      recipientId: "recipient-1",
      lastModified,
    });
    getHistoryMock.mockResolvedValue({ data: { content: [] } });
    const { eventbus, emit } = createEventBus();

    register("token", "recipient-1", eventbus, createBroadcast());
    await flushPromises();
    expect(getHistoryMock).toHaveBeenCalledTimes(1);

    emit(new Event("TWITCH_CHAT_MESSAGE", []));
    emit(new Event("KICK_CHAT_MESSAGE", []));
    emit(new Event("VKLIVE_CHAT_MESSAGE", []));
    emit(new Event("YOUTUBE_CHAT_MESSAGE", []));
    emit(new Event("AlertStarted", []));
    emit(new Event("AlertFinished", []));
    await flushPromises();

    expect(getHistoryMock).toHaveBeenCalledTimes(1);
  });

  it("syncs for platform events and history-shaped payloads", async () => {
    readWorkerSyncStateMock.mockResolvedValue({
      recipientId: "recipient-1",
      lastModified,
    });
    getHistoryMock.mockResolvedValue({ data: { content: [] } });
    const { eventbus, emit } = createEventBus();

    register("token", "recipient-1", eventbus, createBroadcast());
    await flushPromises();
    expect(getHistoryMock).toHaveBeenCalledTimes(1);

    emit(new Event("TwitchChannelFollowEvent", []));
    await flushPromises();
    expect(getHistoryMock).toHaveBeenCalledTimes(2);

    emit(
      new Event("SomeAutomationEvent", [
        {
          id: "variable-1",
          name: "system",
          value: "Boosty",
          type: "string",
        },
        {
          id: "variable-2",
          name: "event",
          value: "follow",
          type: "string",
        },
      ]),
    );
    await flushPromises();
    expect(getHistoryMock).toHaveBeenCalledTimes(3);
  });

  it("stops listening after deregister", async () => {
    readWorkerSyncStateMock.mockResolvedValue({
      recipientId: "recipient-1",
      lastModified,
    });
    getHistoryMock.mockResolvedValue({ data: { content: [] } });
    const { eventbus, emit } = createEventBus();

    register("token", "recipient-1", eventbus, createBroadcast());
    await flushPromises();
    expect(getHistoryMock).toHaveBeenCalledTimes(1);

    deregister();
    emit(new Event("Alert", []));
    await flushPromises();

    expect(getHistoryMock).toHaveBeenCalledTimes(1);
  });
});
