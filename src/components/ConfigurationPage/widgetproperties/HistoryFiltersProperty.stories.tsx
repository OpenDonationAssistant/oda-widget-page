import type { Meta, StoryObj } from "@storybook/react-webpack5";
import { useState } from "react";
import { observer } from "mobx-react-lite";
import { toJS } from "mobx";
import { Flex } from "antd";
import { expect, fireEvent, waitFor, within } from "storybook/test";
import { HistoryFiltersProperty } from "./HistoryFiltersProperty";
import type { HistoryFilters } from "../../../stores/history";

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

const PropertyPreview = observer(
  ({ value }: { value?: Partial<HistoryFilters> }) => {
    const [property] = useState(() => new HistoryFiltersProperty({ value }));
    return (
      <Flex
        vertical
        gap={16}
        style={{
          width: "560px",
          padding: "24px",
          borderRadius: "12px",
          background: "#1b1b1f",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {property.markup()}
        <pre
          data-testid="filters-json"
          style={{
            margin: 0,
            padding: "12px",
            borderRadius: "8px",
            background: "rgba(255, 255, 255, 0.06)",
            fontSize: "11px",
            lineHeight: 1.4,
            opacity: 0.85,
          }}
        >
          {JSON.stringify(toJS(property.value), null, 2)}
        </pre>
      </Flex>
    );
  },
);

const meta: Meta<typeof PropertyPreview> = {
  title: "Configuration/HistoryFiltersProperty",
  component: PropertyPreview,
  parameters: {
    layout: "centered",
    backgrounds: { default: "dark" },
    docs: {
      description: {
        component:
          "Property-редактор фильтров истории: период (включая свой период " +
          "с количеством и единицей измерения) и события по системам " +
          "(донаты, Twitch, Kick, VK Live, Boosty, Meme Alerts). Значение " +
          "передаётся в DefaultHistoryStore как HistoryConfiguration.",
      },
    },
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof PropertyPreview>;

/** `step` is provided by Storybook's play context, not by `storybook/test`. */
type PlayContext = {
  canvasElement: HTMLElement;
  step: (label: string, play: () => Promise<void> | void) => Promise<void> | void;
};

/**
 * Reads the live property value from the JSON preview rendered by
 * PropertyPreview. The editor writes through the MobX property, so this is the
 * most precise way to assert what the property editor would persist.
 */
function readFilters(canvas: ReturnType<typeof within>): HistoryFilters {
  const preview = canvas.getByTestId("filters-json");
  return JSON.parse(preview.textContent ?? "{}") as HistoryFilters;
}

/* ────────────────────────────────────────────────
   Default — all systems and events enabled,
   sliding day period
   ──────────────────────────────────────────────── */
export const Default: Story = {
  args: {},
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("renders every filter group and switch", async () => {
      expect(canvas.getByText(/^(Донаты|Donations)$/)).toBeInTheDocument();
      expect(canvas.getByText("Meme Alerts")).toBeInTheDocument();
      expect(canvas.getByText("Boosty")).toBeInTheDocument();
      expect(canvas.getByText("Twitch")).toBeInTheDocument();
      expect(canvas.getByText("Kick")).toBeInTheDocument();
      expect(canvas.getByText("VK Live")).toBeInTheDocument();
      // 7 donations + 1 Meme Alerts + 2 Boosty + 5 Twitch + 4 Kick + 2 VK Live
      expect(canvas.getAllByRole("switch")).toHaveLength(21);
    });

    await step("defaults to the sliding day period", async () => {
      const filters = readFilters(canvas);
      expect(filters.period).toBe("day");
      expect(filters.showODA).toBe(true);
      expect(filters.showTwitchFollows).toBe(true);
    });
  },
};

/* ────────────────────────────────────────────────
   DonationsOnly — only payment events are queried
   ──────────────────────────────────────────────── */
export const DonationsOnly: Story = {
  args: {
    value: paymentsOnly,
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("starts from the donation-only flags", async () => {
      const filters = readFilters(canvas);
      expect(filters.showODA).toBe(true);
      expect(filters.showBoostySubs).toBe(false);
      expect(filters.showTwitchFollows).toBe(false);
      expect(filters.showVKLiveSubs).toBe(false);
    });

    await step("toggling a switch updates the property value", async () => {
      const odaRow = canvas.getByText(/^ODA$/).parentElement;
      expect(odaRow).not.toBeNull();
      fireEvent.click(within(odaRow as HTMLElement).getByRole("switch"));
      await waitFor(() => expect(readFilters(canvas).showODA).toBe(false));
    });
  },
};

/* ────────────────────────────────────────────────
   TwitchOnly — only Twitch follow/raid/cheer/
   subscription events are queried
   ──────────────────────────────────────────────── */
export const TwitchOnly: Story = {
  args: {
    value: twitchOnly,
  },
};

/* ────────────────────────────────────────────────
   MonthPeriod — same filters, sliding month window
   ──────────────────────────────────────────────── */
export const MonthPeriod: Story = {
  args: {
    value: { period: "month" },
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);
    expect(readFilters(canvas).period).toBe("month");

    const [dayOption] = canvas.getAllByText(/^(Сутки|24 hours)$/);
    fireEvent.click(dayOption);
    await waitFor(() => expect(readFilters(canvas).period).toBe("day"));
  },
};

/* ────────────────────────────────────────────────
   CustomPeriod — amount + unit inputs are shown
   when "Свой период" is selected
   ──────────────────────────────────────────────── */
export const CustomPeriod: Story = {
  args: {
    value: {
      period: undefined,
      customPeriod: { amount: 12, unit: "hour" },
    },
  },
  play: async ({ canvasElement, step }: PlayContext) => {
    const canvas = within(canvasElement);

    await step("exposes amount and unit inputs", async () => {
      const filters = readFilters(canvas);
      expect(filters.period).toBeUndefined();
      expect(filters.customPeriod).toEqual({ amount: 12, unit: "hour" });
      expect(canvas.getByRole("spinbutton")).toHaveValue("12");
      // The antd Select renders the selected item text in a second node as well.
      expect(canvas.getAllByText(/^(Часы|Hours)$/).length).toBeGreaterThan(0);
    });

    await step("incrementing the amount updates the value", async () => {
      fireEvent.click(canvas.getByText("add"));
      await waitFor(() =>
        expect(readFilters(canvas).customPeriod?.amount).toBe(13),
      );
    });
  },
};
