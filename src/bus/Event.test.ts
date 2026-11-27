/**
 * @jest-environment node
 */
import { Event } from "./Event";

describe("Event.isEventPayload", () => {
  it("recognizes serialized events", () => {
    expect(
      Event.isEventPayload({ _type: "Alert", _variables: [] }),
    ).toBe(true);
  });

  it("rejects control messages and non-objects", () => {
    expect(Event.isEventPayload({ type: "HISTORY_SYNCED" })).toBe(false);
    expect(Event.isEventPayload({ _type: "Alert" })).toBe(false);
    expect(Event.isEventPayload(null)).toBe(false);
    expect(Event.isEventPayload(undefined)).toBe(false);
    expect(Event.isEventPayload("Alert")).toBe(false);
  });
});

describe("Event.parse", () => {
  it("rehydrates a structured-cloned worker message", () => {
    const event = Event.parse({
      _type: "Alert",
      _variables: [
        { id: "1", name: "originId", value: "history-item-1", type: "string" },
      ],
      _timestamp: 123,
    });

    expect(event).toBeInstanceOf(Event);
    expect(event?.type).toBe("Alert");
    expect(event?.timestamp).toBe(123);
    expect(event?.get("originId")).toBe("history-item-1");
  });

  it("falls back to the current time when the timestamp is missing", () => {
    const event = Event.parse({ _type: "Alert", _variables: [] });

    expect(event?.timestamp).toEqual(expect.any(Number));
  });

  it("returns null for messages that are not events", () => {
    expect(Event.parse({ type: "HISTORY_SYNCED" })).toBeNull();
    expect(Event.parse({ _type: "Alert" })).toBeNull();
    expect(Event.parse(null)).toBeNull();
    expect(Event.parse(undefined)).toBeNull();
    expect(Event.parse("Alert")).toBeNull();
  });
});
