import { useState } from "react";
import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-webpack5";
import { expect, waitFor, within } from "storybook/test";
import { DonationTimer } from "./DonationTimer";
import type { DonationTimerWidgetSettings } from "../../components/ConfigurationPage/widgetsettings/DonationTimerWidgetSettings";
import {
  createTimerHistory,
  createTimerHistoryItem,
  createTimerSettings,
} from "./DonationTimer.test-utils";

/**
 * `step` is provided by the Storybook play-function context
 * (`storybook/test` in storybook@10.5.4 does not export it).
 */
type TimerPlayContext = {
  canvasElement: HTMLElement;
  step: (
    label: string,
    play: () => Promise<void> | void,
  ) => Promise<void> | void;
};

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

const timeAgo = (hours: number, minutes = 0) =>
  new Date(Date.now() - hours * HOUR - minutes * MINUTE);

/**
 * Mount-relative history item: the timestamp is anchored when the story
 * renders, not when the story module was evaluated. Keeps the visible
 * `HH:MM` stable no matter how long the preview session has been open.
 */
function TimedTimer({
  settings,
  hoursAgo,
  minutesAgo = 0,
}: {
  settings: DonationTimerWidgetSettings;
  hoursAgo: number;
  minutesAgo?: number;
}) {
  const [history] = useState(() =>
    createTimerHistory([
      createTimerHistoryItem({
        timestamp: new Date(
          Date.now() - hoursAgo * HOUR - minutesAgo * MINUTE,
        ),
      }),
    ]),
  );
  return <DonationTimer settings={settings} history={history} />;
}

const meta: Meta<typeof DonationTimer> = {
  title: "Widgets/DonationTimer",
  component: DonationTimer,
  parameters: {
    layout: "fullscreen",
    backgrounds: { default: "dark" },
  },
  decorators: [
    (Story: () => ReactNode) => (
      <div
        style={{
          width: "360px",
          height: "120px",
          background: "#121212",
          color: "#ffffff",
          fontFamily: "sans-serif",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof DonationTimer>;

/* ────────────────────────────────────────────────
   ResetOnLoad — resetOnLoad=true ignores the newest
   history item and counts from the widget mount.
   ──────────────────────────────────────────────── */
export const ResetOnLoad: Story = {
  args: {
    settings: createTimerSettings({ resetOnLoad: true }),
    history: createTimerHistory([
      createTimerHistoryItem({
        timestamp: timeAgo(3),
        nickname: "three-hours-ago",
      }),
    ]),
  },
  play: async ({ canvasElement }: TimerPlayContext) => {
    const canvas = within(canvasElement);
    // The widget renders nothing until the first 1s interval tick.
    await waitFor(
      () => expect(canvas.getByText(/00:00:0\d/)).toBeInTheDocument(),
      { timeout: 3000 },
    );
    expect(canvas.getByText(/Без донатов уже/)).toBeInTheDocument();
    // The 3h-old history item must NOT be applied.
    expect(canvas.queryByText(/03:00:/)).toBeNull();
  },
};

/* ────────────────────────────────────────────────
   CountsFromLastDonation — resetOnLoad=false applies
   the newest item immediately (mount-time apply).
   ──────────────────────────────────────────────── */
export const CountsFromLastDonation: Story = {
  args: {
    settings: createTimerSettings({ resetOnLoad: false }),
    history: createTimerHistory([]),
  },
  render: (args: { settings: DonationTimerWidgetSettings }) => (
    <TimedTimer settings={args.settings} hoursAgo={1} minutesAgo={5} />
  ),
  play: async ({ canvasElement }: TimerPlayContext) => {
    const canvas = within(canvasElement);
    await waitFor(
      () => expect(canvas.getByText(/01:05:\d\d/)).toBeInTheDocument(),
      { timeout: 3000 },
    );
    expect(canvas.getByText(/Без донатов уже/)).toBeInTheDocument();
  },
};

/* ────────────────────────────────────────────────
   CountsDays — same as above but older than 24h,
   so the "ND " days prefix is rendered.
   ──────────────────────────────────────────────── */
export const CountsDays: Story = {
  args: {
    settings: createTimerSettings({ resetOnLoad: false }),
    history: createTimerHistory([]),
  },
  render: (args: { settings: DonationTimerWidgetSettings }) => (
    <TimedTimer settings={args.settings} hoursAgo={26} minutesAgo={5} />
  ),
  play: async ({ canvasElement }: TimerPlayContext) => {
    const canvas = within(canvasElement);
    await waitFor(
      () => expect(canvas.getByText(/1D 02:05:\d\d/)).toBeInTheDocument(),
      { timeout: 3000 },
    );
  },
};

/* ────────────────────────────────────────────────
   UpdatesOnNewDonation — the MobX reaction on
   history.items.at(0) re-applies the timer when a
   new donation arrives while the widget is running.
   ──────────────────────────────────────────────── */
const updatesHistory = createTimerHistory([
  createTimerHistoryItem({
    timestamp: timeAgo(2),
    nickname: "two-hours-ago",
  }),
]);

export const UpdatesOnNewDonation: Story = {
  args: {
    settings: createTimerSettings({ resetOnLoad: false }),
    history: updatesHistory,
  },
  play: async ({ canvasElement, step }: TimerPlayContext) => {
    const canvas = within(canvasElement);
    await step("new donation resets the timer", async () => {
      updatesHistory.items.unshift(
        createTimerHistoryItem({
          timestamp: new Date(Date.now() - 20_000),
          nickname: "fresh-donater",
        }),
      );
      await waitFor(
        () => expect(canvas.getByText(/00:00:[0-3]\d/)).toBeInTheDocument(),
        { timeout: 3000 },
      );
      // The old "2 hours" reading must be gone.
      expect(canvas.queryByText(/02:0\d:/)).toBeNull();
    });
  },
};

/* ────────────────────────────────────────────────
   EmptyHistory — no donations in history: the timer
   still renders and counts from the widget mount.
   ──────────────────────────────────────────────── */
export const EmptyHistory: Story = {
  args: {
    settings: createTimerSettings({ resetOnLoad: false }),
    history: createTimerHistory([]),
  },
  play: async ({ canvasElement }: TimerPlayContext) => {
    const canvas = within(canvasElement);
    await waitFor(
      () => expect(canvas.getByText(/00:00:0\d/)).toBeInTheDocument(),
      { timeout: 3000 },
    );
    expect(canvas.getByText(/Без донатов уже/)).toBeInTheDocument();
  },
};
