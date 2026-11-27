/**
 * @jest-environment node
 */
jest.mock("@opendonationassistant/history-service", () => ({}));
jest.mock("../../logging", () => ({
  log: {
    debug: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}));
jest.mock("../../utils", () => {
  class ObjectWrapper<T> {
    public value: T | null;
    constructor(value: T | null) {
      this.value = value;
    }
  }
  return {
    ObjectWrapper,
    requestToPromise: jest.fn(),
    sleep: jest.fn(),
  };
});
jest.mock("../../worker", () => ({
  onEvent: jest.fn(() => () => {}),
  onWorkerControlMessage: jest.fn(() => () => {}),
}));

import { Event } from "../../bus/Event";
import {
  AllHistory,
  FilteredHistory,
  asDate,
  getAlertOriginId,
  type HistoryItem,
} from "./HistoryStoreV2";

const HOUR = 1000 * 60 * 60;
const DAY = HOUR * 24;

function ago(now: Date, duration: number): Date {
  return new Date(now.getTime() - duration);
}

function at(
  year: number,
  month: number,
  day: number,
  hours = 0,
  minutes = 0,
  seconds = 0,
): Date {
  return new Date(year, month - 1, day, hours, minutes, seconds);
}

function variable(name: string, value: unknown) {
  return { id: name, name, value, type: typeof value };
}

describe("getAlertOriginId", () => {
  it("reads the originId from alert lifecycle events", () => {
    const started = new Event("AlertStarted", [
      variable("originId", "history-item-1"),
    ]);
    const finished = new Event("AlertFinished", [
      variable("originId", "history-item-1"),
    ]);

    expect(getAlertOriginId(started)).toBe("history-item-1");
    expect(getAlertOriginId(finished)).toBe("history-item-1");
  });

  it("ignores events that are not alert lifecycle events", () => {
    expect(
      getAlertOriginId(
        new Event("Alert", [variable("originId", "history-item-1")]),
      ),
    ).toBeNull();
    expect(
      getAlertOriginId(
        new Event("TwitchChannelRaidEvent", [variable("originId", "raid-1")]),
      ),
    ).toBeNull();
  });

  it("returns null when originId is missing", () => {
    expect(getAlertOriginId(new Event("AlertStarted", []))).toBeNull();
    expect(
      getAlertOriginId(new Event("AlertFinished", [variable("originId", null)])),
    ).toBeNull();
  });
});

describe("asDate", () => {
  it("keeps an explicit date as is", () => {
    const date = at(2026, 3, 5, 12, 30);
    expect(asDate(date)).toBe(date);
  });

  it("starts the current day at midnight", () => {
    expect(asDate("day", at(2026, 11, 18, 15, 30, 45))).toEqual(
      at(2026, 11, 18),
    );
  });

  it("starts the current week on Monday", () => {
    // Wednesday
    expect(asDate("week", at(2026, 11, 18, 15, 30))).toEqual(at(2026, 11, 16));
    // Monday itself
    expect(asDate("week", at(2026, 11, 16, 9))).toEqual(at(2026, 11, 16));
    // Sunday belongs to the week that started on the previous Monday
    expect(asDate("week", at(2026, 11, 22, 23, 59))).toEqual(at(2026, 11, 16));
  });

  it("starts the current month on its first day", () => {
    expect(asDate("month", at(2026, 11, 18, 15, 30))).toEqual(at(2026, 11, 1));
  });

  it("maps the whole history period to the epoch", () => {
    expect(asDate("all", at(2026, 11, 18)).getTime()).toBe(0);
  });

  it("treats custom week periods as raw durations", () => {
    const now = at(2026, 11, 18, 15);
    expect(asDate({ amount: 1, unit: "week" }, now)).toEqual(ago(now, 7 * DAY));
    expect(asDate({ amount: 2, unit: "week" }, now)).toEqual(ago(now, 14 * DAY));
    expect(asDate({ amount: 3, unit: "week" }, now)).toEqual(ago(now, 21 * DAY));
  });

  it("treats custom day periods as 24 hour durations", () => {
    const now = at(2026, 11, 18, 15);
    expect(asDate({ amount: 1, unit: "day" }, now)).toEqual(ago(now, DAY));
    expect(asDate({ amount: 2, unit: "day" }, now)).toEqual(ago(now, 2 * DAY));
  });

  it("treats custom month periods as 30 day durations", () => {
    const now = at(2026, 11, 18, 15);
    expect(asDate({ amount: 2, unit: "month" }, now)).toEqual(
      ago(now, 2 * 30 * DAY),
    );
    expect(asDate({ amount: 13, unit: "month" }, now)).toEqual(
      ago(now, 13 * 30 * DAY),
    );
  });

  it("treats custom hour periods as raw durations", () => {
    const now = at(2026, 11, 18, 15, 30, 45);
    expect(asDate({ amount: 1, unit: "hour" }, now)).toEqual(ago(now, HOUR));
    expect(asDate({ amount: 12, unit: "hour" }, now)).toEqual(
      ago(now, 12 * HOUR),
    );
  });

  it("falls back to one period for invalid amounts", () => {
    const now = at(2026, 11, 18, 15);
    expect(asDate({ amount: 0, unit: "week" }, now)).toEqual(ago(now, 7 * DAY));
    expect(asDate({ amount: -3, unit: "week" }, now)).toEqual(ago(now, 7 * DAY));
  });
});

function historyItem(
  id: string,
  timestamp: Date,
  system = "ODA",
  event = "payment",
): HistoryItem {
  return {
    recipientId: "recipient-1",
    id,
    originId: id,
    amount: { major: 100, minor: 0, currency: "RUB" },
    nickname: "nickname",
    system,
    event,
    count: 0,
    levelName: "",
    goals: [],
    rouletteResults: [],
    message: "",
    attachments: [],
    actions: [],
    timestamp,
    date: "",
    time: "",
    active: false,
    lastModified: "",
  };
}

describe("FilteredHistory", () => {
  const now = new Date();
  const items = [
    historyItem("recent", ago(now, HOUR)),
    historyItem("old", ago(now, 2 * DAY)),
  ];

  it("keeps every item when no period is supplied", () => {
    const history = new FilteredHistory("widget", new AllHistory(items));

    expect(history.items.map((item) => item.id)).toEqual(["recent", "old"]);
  });

  it("filters items outside a custom period", () => {
    const history = new FilteredHistory("widget", new AllHistory(items), {
      customPeriod: { amount: 1, unit: "day" },
    });

    expect(history.items.map((item) => item.id)).toEqual(["recent"]);
  });

  it("filters items outside a calendar period", () => {
    const history = new FilteredHistory("widget", new AllHistory(items), {
      period: "day",
    });

    expect(history.items.map((item) => item.id)).toEqual(["recent"]);
  });
});
