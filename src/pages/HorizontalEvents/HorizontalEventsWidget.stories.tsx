import type { Meta, StoryObj } from "@storybook/react-webpack5";
import type { ReactNode } from "react";
import { expect, waitFor, within } from "storybook/test";
import { HorizontalEventsWidget } from "./HorizontalEventsWidget";
import {
  createDemoHistoryItems,
  createHistoryItem,
  createHistory,
  createHorizontalEventsSettings,
} from "./HorizontalEvents.test-utils";
import type { HistoryFilters } from "../../stores/history";

/** Nicknames rendered by createDemoHistoryItems(), in feed order. */
const demoNicknames = [
  "Алексей",
  "Мария",
  "viewer123",
  "bigstreamer",
  "loyal_fan",
  "kicker",
  "boosty_fan",
];

type Canvas = ReturnType<typeof within>;

/** The `step` helper is provided by the play-function context (not by storybook/test). */
type PlayContext = {
  canvasElement: HTMLElement;
  step: (
    label: string,
    play: () => Promise<void> | void,
  ) => Promise<void> | void;
};

/**
 * react-fast-marquee renders every child twice (two tracks for the seamless
 * loop) and renders nothing until its mount effect has run. Presence is
 * therefore asserted through queryAllByText() and never as an exact count.
 */
async function waitForVisibleText(canvas: Canvas, text: string | RegExp) {
  await waitFor(() =>
    expect(canvas.queryAllByText(text).length).toBeGreaterThan(0),
  );
}

function expectVisibleText(canvas: Canvas, text: string | RegExp) {
  expect(canvas.queryAllByText(text).length).toBeGreaterThan(0);
}

function expectNoText(canvas: Canvas, text: string | RegExp) {
  expect(canvas.queryByText(text)).toBeNull();
}

function expectVisibleNicknames(canvas: Canvas, nicknames: string[]) {
  for (const nickname of nicknames) {
    expectVisibleText(canvas, nickname);
  }
}

function expectAbsentNicknames(canvas: Canvas, nicknames: string[]) {
  for (const nickname of nicknames) {
    expectNoText(canvas, nickname);
  }
}

const paymentsOnly: Partial<HistoryFilters> = {
  showBoostySubs: false,
  showBoostyFollows: false,
  showMemeAlertsCoins: false,
  showTwitchFollows: false,
  showTwitchRaids: false,
  showTwitchCheers: false,
  showTwitchSubs: false,
  showTwitchSubGifts: false,
  showKickFollows: false,
  showKickGifts: false,
  showKickSubs: false,
  showKickSubGifts: false,
  showVKLiveFollows: false,
  showVKLiveSubs: false,
};

const twitchOnly: Partial<HistoryFilters> = {
  showODA: false,
  showDonationAlerts: false,
  showDonatePay: false,
  showDonatePayEu: false,
  showDonateStream: false,
  showDonateX: false,
  showTribute: false,
  showMemeAlertsCoins: false,
  showBoostySubs: false,
  showBoostyFollows: false,
  showKickFollows: false,
  showKickGifts: false,
  showKickSubs: false,
  showKickSubGifts: false,
  showVKLiveFollows: false,
  showVKLiveSubs: false,
};

function createStyledSettings() {
  const settings = createHorizontalEventsSettings();
  settings.set("headerText", "Последние события:");
  settings.set("speed", 90);
  settings.set("showAmount", false);
  settings.eventsBackgroundColor.value = {
    angle: 0,
    colors: [{ color: "rgba(104, 74, 255, 0.35)" }],
    gradient: false,
    repeating: false,
    gradientType: 0,
  };
  settings.lineBackgroundColor.value = {
    angle: 0,
    colors: [{ color: "#0d0d0d" }],
    gradient: false,
    repeating: false,
    gradientType: 0,
  };
  return settings;
}

const meta: Meta<typeof HorizontalEventsWidget> = {
  title: "Widgets/HorizontalEvents",
  component: HorizontalEventsWidget,
  parameters: {
    layout: "fullscreen",
    backgrounds: { default: "dark" },
    docs: {
      description: {
        component:
          "Бегущая строка событий. События берутся из HistoryStore и фильтруются " +
          "настройкой HistoryFiltersProperty (системы, типы событий и период).",
      },
    },
  },
  decorators: [
    (Story: () => ReactNode) => (
      <div
        style={{
          width: "100vw",
          minHeight: "100vh",
          padding: "32px 24px",
          boxSizing: "border-box",
          background: "#121212",
          fontFamily: "sans-serif",
        }}
      >
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof HorizontalEventsWidget>;

/* ────────────────────────────────────────────────
   Default — mixed events, all filters enabled
   ──────────────────────────────────────────────── */
export const Default: Story = {
  args: {
    settings: createHorizontalEventsSettings(),
    history: createHistory(createDemoHistoryItems()),
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("renders the header and the marquee", async () => {
      // The header is rendered outside the marquee, so it appears exactly once.
      expect(canvas.getByText("Последние донаты:")).toBeInTheDocument();
      // The marquee only renders its children after its mount effect.
      await waitForVisibleText(canvas, "Алексей");
    });

    await step("shows every demo event", async () => {
      // Every demo event passes the default (all systems, sliding day) filters.
      expectVisibleNicknames(canvas, demoNicknames);
    });

    await step("renders the donation amount and message", async () => {
      // Amount and message are separate TextRenderer blocks with a leading
      // separator ("- 500RUB", " - Спасибо за стрим!"), hence the regexes.
      expectVisibleText(canvas, /-\s*500RUB/);
      expectVisibleText(canvas, /Спасибо за стрим!/);
    });
  },
};

/* ────────────────────────────────────────────────
   DonationsOnly — payments from all donation
   services, subscriptions/follows/gifts disabled
   ──────────────────────────────────────────────── */
export const DonationsOnly: Story = {
  args: {
    settings: createHorizontalEventsSettings({
      ...paymentsOnly,
      period: "day",
    }),
    history: createHistory(createDemoHistoryItems()),
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("waits for the marquee", async () => {
      await waitForVisibleText(canvas, "Алексей");
    });

    await step("shows payment events", async () => {
      // Only ODA and DonationAlerts payments survive the payment-only flags.
      expectVisibleText(canvas, "Алексей");
      expectVisibleText(canvas, "Мария");
    });

    await step("hides follows, raids, subs and gifts", async () => {
      expectAbsentNicknames(canvas, [
        "viewer123",
        "bigstreamer",
        "loyal_fan",
        "kicker",
        "boosty_fan",
      ]);
    });
  },
};

/* ────────────────────────────────────────────────
   TwitchOnly — follows, raids, cheers, subs and
   gifted subs from Twitch only
   ──────────────────────────────────────────────── */
export const TwitchOnly: Story = {
  args: {
    settings: createHorizontalEventsSettings({
      ...twitchOnly,
      period: "day",
    }),
    history: createHistory(createDemoHistoryItems()),
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("waits for the marquee", async () => {
      await waitForVisibleText(canvas, "viewer123");
    });

    await step("shows Twitch follow, raid and subscription events", async () => {
      expectVisibleNicknames(canvas, ["viewer123", "bigstreamer", "loyal_fan"]);
    });

    await step("hides donations and Kick/Boosty events", async () => {
      expectAbsentNicknames(canvas, [
        "Алексей",
        "Мария",
        "kicker",
        "boosty_fan",
      ]);
    });
  },
};

/* ────────────────────────────────────────────────
   WeekPeriod — a three-day-old donation is hidden
   by the default day period, but shown for a week
   ──────────────────────────────────────────────── */
export const WeekPeriod: Story = {
  args: {
    settings: createHorizontalEventsSettings({ period: "week" }),
    history: createHistory([
      ...createDemoHistoryItems(),
      createHistoryItem({
        nickname: "old_school",
        system: "ODA",
        event: "payment",
        amount: 1000,
        message: "Донат трёхдневной давности",
        timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      }),
    ]),
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("shows the three-day-old donation in a week window", async () => {
      expect(canvas.getByText("Последние донаты:")).toBeInTheDocument();
      await waitForVisibleText(canvas, "old_school");
      expectVisibleText(canvas, "old_school");
      expectVisibleText(canvas, /-\s*1000RUB/);
    });

    await step("keeps fresh demo events next to it", async () => {
      expectVisibleText(canvas, "Алексей");
    });
  },
};

/* ────────────────────────────────────────────────
   CustomPeriod — 12-hour window; a two-day-old
   donation is filtered out
   ──────────────────────────────────────────────── */
export const CustomPeriod: Story = {
  args: {
    settings: createHorizontalEventsSettings({
      period: undefined,
      customPeriod: { amount: 12, unit: "hour" },
    }),
    history: createHistory([
      ...createDemoHistoryItems(),
      createHistoryItem({
        nickname: "two_days_ago",
        system: "ODA",
        event: "payment",
        amount: 300,
        message: "Донат двухдневной давности",
        timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      }),
    ]),
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("keeps events inside the 12-hour window", async () => {
      await waitForVisibleText(canvas, "Алексей");
      // Every demo event is 4-28 minutes old, so all of them pass the window.
      expectVisibleNicknames(canvas, demoNicknames);
    });

    await step("drops the two-day-old donation", async () => {
      expectNoText(canvas, "two_days_ago");
      expectNoText(canvas, /-\s*300RUB/);
    });
  },
};

/* ────────────────────────────────────────────────
   Empty — header only, no matching events
   ──────────────────────────────────────────────── */
export const Empty: Story = {
  args: {
    settings: createHorizontalEventsSettings(),
    history: createHistory([]),
  },
  play: async ({ canvasElement }: PlayContext) => {
    const canvas = within(canvasElement);

    // The header is still visible even though the marquee is empty.
    expect(canvas.getByText("Последние донаты:")).toBeInTheDocument();
    expectAbsentNicknames(canvas, demoNicknames);
    expectNoText(canvas, /-\s*\d+RUB/);
  },
};

/* ────────────────────────────────────────────────
   CustomStyling — custom header, speed, colors
   ──────────────────────────────────────────────── */
export const CustomStyling: Story = {
  args: {
    settings: createStyledSettings(),
    history: createHistory(createDemoHistoryItems()),
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("renders the custom header and every demo event", async () => {
      expect(canvas.getByText("Последние события:")).toBeInTheDocument();
      await waitForVisibleText(canvas, "Алексей");
      expectVisibleNicknames(canvas, demoNicknames);
    });

    await step("hides amounts but keeps messages", async () => {
      // showAmount: false hides the "- <amount>RUB" block.
      expectNoText(canvas, /-\s*\d+RUB/);
      expectVisibleText(canvas, /Спасибо за стрим!/);
    });
  },
};
