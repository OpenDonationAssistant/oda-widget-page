/**
 * @jest-environment node
 */
import type { HistoryItemData } from "@opendonationassistant/history-service";
import { DEFAULT_LAST_MODIFIED, toHistoryItem } from "./HistoryCache";

describe("toHistoryItem", () => {
  it("maps history-service fields into the cached shape", () => {
    const timestamp = "2026-11-19T12:30:00.000Z";
    const item = toHistoryItem("recipient-1", {
      id: "item-1",
      originId: "origin-1",
      amount: { major: 100, minor: 0, currency: "RUB" },
      nickname: "Donater",
      system: "Twitch",
      type: "raid",
      count: 2,
      levelName: "Gold",
      message: "hello",
      timestamp,
    } as HistoryItemData);

    expect(item.recipientId).toBe("recipient-1");
    expect(item.id).toBe("item-1");
    expect(item.originId).toBe("origin-1");
    expect(item.amount).toEqual({ major: 100, minor: 0, currency: "RUB" });
    expect(item.nickname).toBe("Donater");
    expect(item.system).toBe("Twitch");
    expect(item.event).toBe("raid");
    expect(item.count).toBe(2);
    expect(item.levelName).toBe("Gold");
    expect(item.message).toBe("hello");
    expect(item.timestamp).toEqual(new Date(timestamp));
    expect(item.date).not.toBe("");
    expect(item.time).not.toBe("");
    expect(item.active).toBe(false);
  });

  it("fills defaults for optional fields", () => {
    const item = toHistoryItem("recipient-1", {} as HistoryItemData);

    expect(item.id).toBe("");
    expect(item.originId).toBe("");
    expect(item.amount).toEqual({ major: 0, minor: 0, currency: "RUB" });
    expect(item.nickname).toBe("Аноним");
    expect(item.system).toBe("ODA");
    expect(item.event).toBe("payment");
    expect(item.count).toBe(0);
    expect(item.levelName).toBe("");
    expect(item.goals).toEqual([]);
    expect(item.attachments).toEqual([]);
    expect(item.actions).toEqual([]);
    expect(item.rouletteResults).toEqual([]);
    expect(item.lastModified).toBe(DEFAULT_LAST_MODIFIED);
    expect(item.timestamp).toBeInstanceOf(Date);
  });
});
