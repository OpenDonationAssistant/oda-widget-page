import { DonationTimerWidgetSettings } from "../../components/ConfigurationPage/widgetsettings/DonationTimerWidgetSettings";
import {
  AllHistory,
  HistoryItem,
} from "../../stores/history";

/* ------------------------------------------------------------------ */
/*  Mock helpers for the DonationTimer widget stories.                 */
/*                                                                     */
/*  `DonationTimerWidgetSettings` is a real settings object (not a     */
/*  duck-typed mock) because the component reads several typed         */
/*  properties and the settings factory exists in source already.      */
/* ------------------------------------------------------------------ */

export interface TimerSettingsOptions {
  /** When true the widget ignores the history on mount (default: true). */
  resetOnLoad?: boolean;
  /** Template for the visible text; `<time>` is replaced by the timer. */
  text?: string;
}

/**
 * Creates a real `DonationTimerWidgetSettings` instance with the
 * requested values applied through `AbstractWidgetSettings.set`.
 */
export function createTimerSettings(
  options: TimerSettingsOptions = {},
): DonationTimerWidgetSettings {
  const settings = new DonationTimerWidgetSettings();
  if (options.resetOnLoad !== undefined) {
    settings.set("resetOnLoad", options.resetOnLoad);
  }
  if (options.text !== undefined) {
    settings.set("text", options.text);
  }
  return settings;
}

export interface TimerHistoryItemOptions {
  /** Timestamp of the donation (usually relative to `Date.now()`). */
  timestamp: Date;
  nickname?: string;
  amount?: number;
  id?: string;
}

/**
 * Builds a complete `HistoryItem` — every required field is filled so
 * the object can be placed in a real `AllHistory` without casts.
 */
export function createTimerHistoryItem(
  options: TimerHistoryItemOptions,
): HistoryItem {
  const { timestamp, nickname = "timer-donater", amount = 100 } = options;
  const id = options.id ?? `timer-${timestamp.getTime()}`;
  return {
    recipientId: "recipient",
    id,
    originId: id,
    amount: { major: amount, minor: 0, currency: "RUB" },
    nickname,
    system: "ODA",
    event: "payment",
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

/**
 * Wraps items into a real MobX-observable `AllHistory` so reactions
 * inside the component (`history.items.at(0)`) actually fire.
 */
export function createTimerHistory(items: HistoryItem[] = []): AllHistory {
  return new AllHistory(items);
}
