/**
 * @jest-environment node
 */
jest.mock("@opendonationassistant/news-service", () => ({
  addWarning: jest.fn(),
}));

import { Event } from "./bus/Event";
import {
  onEvent,
  onWorkerControlMessage,
  type WorkerControlMessage,
} from "./worker";

type Handler = (event: MessageEvent) => void;

const handlers = new Set<Handler>();
const fakePort = {
  start: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  postMessage: jest.fn(),
};

beforeAll(() => {
  (globalThis as any).window = { location: { origin: "http://test.local" } };
  (globalThis as any).SharedWorker = class {
    public port = fakePort;
  };
});

beforeEach(() => {
  handlers.clear();
  fakePort.addEventListener.mockImplementation(
    (_type: string, handler: Handler) => {
      handlers.add(handler);
    },
  );
  fakePort.removeEventListener.mockImplementation(
    (_type: string, handler: Handler) => {
      handlers.delete(handler);
    },
  );
});

afterAll(() => {
  delete (globalThis as any).window;
  delete (globalThis as any).SharedWorker;
});

function deliver(data: unknown) {
  for (const handler of handlers) {
    handler({ data } as MessageEvent);
  }
}

const alertPayload = {
  _type: "Alert",
  _variables: [
    { id: "1", name: "originId", value: "history-item-1", type: "string" },
  ],
  _timestamp: 42,
};

describe("onEvent", () => {
  it("rehydrates event payloads and ignores control messages", () => {
    const events: Event[] = [];
    const unsubscribe = onEvent((event) => events.push(event));

    deliver(alertPayload);
    deliver({ type: "HISTORY_SYNCED" });

    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(Event);
    expect(events[0].type).toBe("Alert");
    expect(events[0].timestamp).toBe(42);
    expect(events[0].get("originId")).toBe("history-item-1");

    unsubscribe();
  });
});

describe("onWorkerControlMessage", () => {
  it("delivers control messages and filters event payloads", () => {
    const messages: WorkerControlMessage[] = [];
    const unsubscribe = onWorkerControlMessage((message) =>
      messages.push(message),
    );

    deliver(alertPayload);
    deliver({ type: "HISTORY_SYNCED" });
    deliver(undefined);
    deliver("not a message");

    expect(messages).toEqual([{ type: "HISTORY_SYNCED" }]);

    unsubscribe();
  });
});

describe("subscriptions", () => {
  it("stop delivering after unsubscribe", () => {
    const events: Event[] = [];
    const unsubscribe = onEvent((event) => events.push(event));

    deliver(alertPayload);
    unsubscribe();
    deliver(alertPayload);

    expect(events).toHaveLength(1);
    expect(handlers.size).toBe(0);
  });
});
