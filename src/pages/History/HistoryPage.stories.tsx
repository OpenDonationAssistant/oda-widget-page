import type { Meta, StoryObj } from "@storybook/react-webpack5";
import type { ReactNode } from "react";
import { expect, fireEvent, waitFor, within } from "storybook/test";
// IMPORT ORDER MATTERS: History.test-utils installs the silent WebSocket shim
// at module evaluation time, and must do so before ./HistoryPage is evaluated
// (its HistoryItem import activates the STOMP client at module scope).
import {
  createFilteredHistory,
  createHistoryItem,
  stubPaymentPageConfigRequests,
  today,
  withRouter,
} from "./History.test-utils";
import { HistoryComponent } from "./HistoryPage";

// HistoryComponent always mounts AddHistoryItemModal, whose PaymentPageConfig
// constructor performs an axios GET on every mount. Stories must not talk to
// the network, so that single request is stubbed (see test-utils).
stubPaymentPageConfigRequests();

const meta: Meta<typeof HistoryComponent> = {
  title: "Widgets/History",
  component: HistoryComponent,
  parameters: {
    layout: "fullscreen",
    backgrounds: { default: "dark" },
  },
  decorators: [
    withRouter,
    (Story: () => ReactNode) => (
      <div
        style={{
          width: 600,
          minHeight: 420,
          padding: 16,
          boxSizing: "border-box",
          background: "#121212",
          color: "#e6e6e6",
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
type Story = StoryObj<typeof HistoryComponent>;

/* ────────────────────────────────────────────────
   Empty — header only, no entries rendered
   ──────────────────────────────────────────────── */
export const Empty: Story = {
  args: {
    today: today(),
    history: createFilteredHistory([]),
    showHeader: true,
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    const headings = await canvas.findAllByRole(
      "heading",
      { level: 1 },
      { timeout: 3000 },
    );
    expect(headings).toHaveLength(1);
    await waitFor(
      () => expect(headings[0]).toHaveTextContent(/История|History/),
      { timeout: 3000 },
    );

    expect(
      canvas.queryAllByText(/Новых фолловеров|New followers/),
    ).toHaveLength(0);
    expect(canvas.queryAllByText(/зафолловился|followed/)).toHaveLength(0);
  },
};

/* ────────────────────────────────────────────────
   Payments — ODA and DonationAlerts payment rows:
   amount, "from", nickname and message are visible
   ──────────────────────────────────────────────── */
export const Payments: Story = {
  args: {
    today: today(),
    history: createFilteredHistory([
      createHistoryItem({
        nickname: "oda-supporter",
        system: "ODA",
        event: "payment",
        amount: 500,
        message: "Thanks for the stream!",
      }),
      createHistoryItem({
        nickname: "da-supporter",
        system: "DonationAlerts",
        event: "payment",
        amount: 150,
        message: "Keep it up!",
      }),
    ]),
    showHeader: true,
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    expect(
      await canvas.findByText("oda-supporter", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      await canvas.findByText("da-supporter", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      await canvas.findByText("500\u20BD", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      await canvas.findByText("150\u20BD", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      await canvas.findByText("Thanks for the stream!", undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();
    expect(
      await canvas.findByText("Keep it up!", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();

    const fromLabels = await canvas.findAllByText(
      /^(от|from)$/,
      undefined,
      { timeout: 3000 },
    );
    expect(fromLabels.length).toBeGreaterThanOrEqual(2);
  },
};

/* ────────────────────────────────────────────────
   FollowGroup — three consecutive Twitch follows are
   collapsed into one group; clicking the header
   expands the three individual follow rows
   ──────────────────────────────────────────────── */
export const FollowGroup: Story = {
  args: {
    today: today(),
    history: createFilteredHistory([
      createHistoryItem({
        nickname: "follower-alpha",
        system: "Twitch",
        event: "follow",
      }),
      createHistoryItem({
        nickname: "follower-beta",
        system: "Twitch",
        event: "follow",
      }),
      createHistoryItem({
        nickname: "follower-gamma",
        system: "Twitch",
        event: "follow",
      }),
    ]),
    showHeader: true,
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const headerMatcher = /Новых фолловеров - 3|New followers - 3/;

    await waitFor(
      () =>
        expect(canvas.queryAllByText(headerMatcher).length).toBeGreaterThan(0),
      { timeout: 3000 },
    );

    // Collapsed: no individual "X followed" rows are rendered yet.
    expect(canvas.queryAllByText(/зафолловился|followed/)).toHaveLength(0);

    // Deepest match is the header text itself; its ancestors are clickable too
    // but clicking the leaf keeps the assertion unambiguous.
    const headerMatches = canvas.queryAllByText(headerMatcher);
    const header = headerMatches[headerMatches.length - 1];
    fireEvent.click(header);

    await waitFor(
      () =>
        expect(
          canvas.queryAllByText(/зафолловился|followed/).length,
        ).toBeGreaterThanOrEqual(3),
      { timeout: 3000 },
    );
  },
};

/* ────────────────────────────────────────────────
   MixedGroups — grouping only merges consecutive
   follow events, a following payment stays single
   ──────────────────────────────────────────────── */
export const MixedGroups: Story = {
  args: {
    today: today(),
    history: createFilteredHistory([
      createHistoryItem({
        nickname: "mix-follower-a",
        system: "Twitch",
        event: "follow",
      }),
      createHistoryItem({
        nickname: "mix-follower-b",
        system: "Twitch",
        event: "follow",
      }),
      createHistoryItem({
        nickname: "mixed-donater",
        system: "ODA",
        event: "payment",
        amount: 300,
        message: "Mixed feed",
      }),
    ]),
    showHeader: true,
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    await waitFor(
      () =>
        expect(
          canvas.queryAllByText(/Новых фолловеров - 2|New followers - 2/)
            .length,
        ).toBeGreaterThan(0),
      { timeout: 3000 },
    );

    expect(
      await canvas.findByText("mixed-donater", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      await canvas.findByText("300\u20BD", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      await canvas.findByText("Mixed feed", undefined, { timeout: 3000 }),
    ).toBeInTheDocument();

    // The payment broke the follow run, so no follow rows are expanded.
    expect(canvas.queryAllByText(/зафолловился|followed/)).toHaveLength(0);
  },
};

/* ────────────────────────────────────────────────
   HiddenByFilters — FilteredHistory applies the
   persisted flags inside its items getter: the ODA
   payment disappears, the Twitch follow stays
   ──────────────────────────────────────────────── */
export const HiddenByFilters: Story = {
  args: {
    today: today(),
    history: createFilteredHistory(
      [
        createHistoryItem({
          nickname: "hidden-oda-donater",
          system: "ODA",
          event: "payment",
          amount: 999,
          message: "Hidden by filter",
        }),
        createHistoryItem({
          nickname: "visible-twitch-follower",
          system: "Twitch",
          event: "follow",
        }),
      ],
      { showODA: false },
    ),
    showHeader: true,
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    await waitFor(
      () =>
        expect(
          canvas.queryAllByText(/visible-twitch-follower/).length,
        ).toBeGreaterThan(0),
      { timeout: 3000 },
    );

    expect(canvas.queryByText(/hidden-oda-donater/)).toBeNull();
    expect(canvas.queryByText("999\u20BD")).toBeNull();
    expect(canvas.queryByText("Hidden by filter")).toBeNull();
  },
};
