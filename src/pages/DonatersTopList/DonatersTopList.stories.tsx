import type { Meta, StoryObj } from "@storybook/react-webpack5";
import { expect, within } from "storybook/test";
import { DonatersTopList } from "./DonatersTopList";
import {
  createMockSettings,
  createMockTopListStore,
  createEmptyTopListStore,
  createMockHistory,
  createMockHistoryItem,
  MockVariableStoreProvider,
} from "./DonatersTopList.test-utils";

const meta: Meta<typeof DonatersTopList> = {
  title: "Widgets/DonatersTopList",
  component: DonatersTopList,
  parameters: {
    layout: "fullscreen",
    backgrounds: { default: "dark" },
  },
  decorators: [
    (Story) => (
      <MockVariableStoreProvider>
        <div
          style={{
            width: "400px",
            height: "300px",
            padding: "16px",
            fontFamily: "sans-serif",
          }}
        >
          <Story />
        </div>
      </MockVariableStoreProvider>
    ),
  ],
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof DonatersTopList>;

/* ────────────────────────────────────────────────
   Default — Top 5 donators, vertical, header on
   ──────────────────────────────────────────────── */
export const Default: Story = {
  args: {
    settings: createMockSettings(),
    topListStore: createMockTopListStore(),
    history: createMockHistory([]),
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    // "Top" mode renders topListStore.list (not history), capped by topsize=5.
    expect(canvas.getByText("donater #1 - 30000 RUB")).toBeInTheDocument();
    expect(canvas.getByText("donater #2 - 2000 RUB")).toBeInTheDocument();
    expect(canvas.getByText("donater #3 - 100 RUB")).toBeInTheDocument();
    expect(canvas.getByText("donater #4 - 100 RUB")).toBeInTheDocument();
    expect(canvas.getByText("donater #5 - 100 RUB")).toBeInTheDocument();
    expect(canvas.getAllByText(/^donater #\d+ - \d+ RUB$/)).toHaveLength(5);

    // "Top" mode ignores the `history` prop entirely.
    expect(canvas.queryByText("recent-donater-1")).toBeNull();
  },
};

/* ────────────────────────────────────────────────
   LastDonations — "Last" type, reads from history
   ──────────────────────────────────────────────── */
export const LastDonations: Story = {
  args: {
    settings: createMockSettings({
      type: "Last",
      topsize: 3,
    }),
    topListStore: createEmptyTopListStore(),
    history: createMockHistory(),
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    // "Last" mode maps history.items to {nickname, amount: amount.major}.
    expect(canvas.getByText("recent-donater-1 - 500 RUB")).toBeInTheDocument();
    expect(canvas.getByText("recent-donater-2 - 1500 RUB")).toBeInTheDocument();
    expect(canvas.getByText("recent-donater-3 - 250 RUB")).toBeInTheDocument();
    expect(canvas.getAllByText(/^recent-donater-/)).toHaveLength(3);

    // "Last" mode ignores topListStore.list.
    expect(canvas.queryByText(/^donater #/)).toBeNull();
  },
};

/* ────────────────────────────────────────────────
   LastTypeUsesPreFilteredHistory — the widget no
   longer applies the date window itself. Period and
   event filtering moved to the data source (the page
   wraps historyStore.get() into a FilteredHistory
   built from the widget history filters), so the
   widget renders whatever `history.items` it
   receives — including rows older than the selected
   period.
   ──────────────────────────────────────────────── */
export const LastTypeUsesPreFilteredHistory: Story = {
  args: {
    settings: createMockSettings({
      type: "Last",
      topsize: 5,
    }),
    topListStore: createEmptyTopListStore(),
    history: createMockHistory([
      createMockHistoryItem({
        id: "h-old",
        nickname: "old-donater",
        amount: 700,
        timestamp: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
      }),
      createMockHistoryItem({
        id: "h-new",
        nickname: "new-donater",
        amount: 900,
      }),
    ]),
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    // A 60-day-old donation is still rendered even though the page filtered the
    // history by the configured period: the widget trusts `history.items` and
    // never re-filters it.
    expect(canvas.getByText("old-donater - 700 RUB")).toBeInTheDocument();
    expect(canvas.getByText("new-donater - 900 RUB")).toBeInTheDocument();

    // Records preserve the order of `history.items`.
    const labels = canvas
      .getAllByText(/^(old|new)-donater - \d+ RUB$/)
      .map((label: HTMLElement) => label.textContent);
    expect(labels).toEqual(["old-donater - 700 RUB", "new-donater - 900 RUB"]);
  },
};


/* ────────────────────────────────────────────────
   WithCarousel — carousel paging through donators
   ──────────────────────────────────────────────── */
export const WithCarousel: Story = {
  args: {
    settings: createMockSettings({
      topsize: 8,
      carouselEnabled: true,
      customCarousel: {
        amount: 3,
        delay: 4,
        speed: 0.5,
        inAnimation: "flipInY",
        outAnimation: "fadeOut",
      },
    }),
    topListStore: createMockTopListStore([
      { nickname: "alpha", amount: 50000 },
      { nickname: "beta", amount: 30000 },
      { nickname: "gamma", amount: 10000 },
      { nickname: "delta", amount: 5000 },
      { nickname: "epsilon", amount: 2000 },
      { nickname: "zeta", amount: 1000 },
      { nickname: "eta", amount: 500 },
      { nickname: "theta", amount: 100 },
    ]),
    history: createMockHistory([]),
  },
};

/* ────────────────────────────────────────────────
   HorizontalLayout — items side-by-side
   ──────────────────────────────────────────────── */
export const HorizontalLayout: Story = {
  args: {
    settings: createMockSettings({
      layout: "horizontal",
      topsize: 4,
    }),
    topListStore: createMockTopListStore([
      { nickname: "alpha", amount: 50000 },
      { nickname: "beta", amount: 30000 },
      { nickname: "gamma", amount: 10000 },
      { nickname: "delta", amount: 5000 },
    ]),
    history: createMockHistory([]),
  },
};

/* ────────────────────────────────────────────────
   CustomStyling — custom background, borders,
   rounded corners, padding, and box-shadows
   ──────────────────────────────────────────────── */
export const CustomStyling: Story = {
  args: {
    settings: createMockSettings({
      title: "🎯 Top Donaters",
    }),
    topListStore: createMockTopListStore([
      { nickname: "whale", amount: 100000 },
      { nickname: "dolphin", amount: 50000 },
      { nickname: "seal", amount: 25000 },
    ]),
    history: createMockHistory([]),
  },
  render: (args) => (
    <DonatersTopList
      {...args}
      settings={
        {
          ...args.settings,
          backgroundColor: {
            calcCss: () => ({
              background: "linear-gradient(135deg, #1a1a2e, #16213e)",
            }),
          },
          padding: { calcCss: () => ({ padding: "16px" }) },
          rounding: { calcCss: () => ({ borderRadius: "12px" }) },
          widgetBorder: {
            calcCss: () => ({
              border: "2px solid #e94560",
            }),
          },
          boxShadow: {
            calcCss: () => ({
              boxShadow: "0 8px 32px rgba(233, 69, 96, 0.3)",
            }),
            requiredHeight: 0,
            requiredWidth: 0,
          },
          titleBackgroundColor: {
            calcCss: () => ({
              background: "rgba(233, 69, 96, 0.15)",
            }),
          },
          headerBorder: {
            calcCss: () => ({
              borderBottom: "2px solid #e94560",
            }),
          },
          headerPadding: { calcCss: () => ({ padding: "8px 12px" }) },
          headerRounding: { calcCss: () => ({ borderRadius: "8px" }) },
          listBackgroundColor: {
            calcCss: () => ({
              background: "rgba(255, 255, 255, 0.05)",
            }),
          },
          listPadding: { calcCss: () => ({ padding: "8px" }) },
          listRounding: { calcCss: () => ({ borderRadius: "8px" }) },
          itemBackgroundColor: {
            calcCss: () => ({
              background: "rgba(233, 69, 96, 0.08)",
            }),
          },
          itemPadding: { calcCss: () => ({ padding: "6px 12px" }) },
          itemRounding: { calcCss: () => ({ borderRadius: "6px" }) },
          itemBorder: {
            calcCss: () => ({
              border: "1px solid rgba(233, 69, 96, 0.3)",
            }),
          },
          itemBoxShadow: {
            calcCss: () => ({
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.2)",
            }),
            requiredHeight: 0,
            requiredWidth: 0,
          },
          gap: 8,
        } as typeof args.settings
      }
    />
  ),
};

/* ────────────────────────────────────────────────
   HideEmpty — empty list, widget is invisible
   ──────────────────────────────────────────────── */
export const HideEmpty: Story = {
  args: {
    settings: createMockSettings({ hideEmpty: true }),
    topListStore: createEmptyTopListStore(),
    history: createMockHistory([]),
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // hideEmpty renders nothing at all: the story root only holds the
    // decorator wrapper, so its whole text content is empty.
    expect(canvasElement.innerText.trim()).toBe("");
  },
};

/* ────────────────────────────────────────────────
   EmptyVisible — empty list shown (no data)
   ──────────────────────────────────────────────── */
export const EmptyVisible: Story = {
  args: {
    settings: createMockSettings({ hideEmpty: false }),
    topListStore: createEmptyTopListStore(),
    history: createMockHistory([]),
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    // hideEmpty=false keeps the widget (and its header) mounted...
    expect(canvas.getByText(/Top Donat(ors|ers)/)).toBeInTheDocument();
    // ...but there is no record to show.
    expect(canvas.queryByText(/^donater #/)).toBeNull();
  },
};

/* ────────────────────────────────────────────────
   ManyDonaters — long list with many donators
   ──────────────────────────────────────────────── */
const manyDonaters = Array.from({ length: 20 }, (_, i) => ({
  nickname: `donater-${i + 1}`,
  amount: Math.round(100000 / (i + 1)),
}));

export const ManyDonaters: Story = {
  args: {
    settings: createMockSettings({ topsize: 20 }),
    topListStore: createMockTopListStore(manyDonaters),
    history: createMockHistory([]),
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    // topsize=20, no carousel: every record renders exactly once (this widget
    // is not a marquee, so exact counts are safe).
    const labels = canvas.getAllByText(/^donater-\d+ - \d+ RUB$/);
    expect(labels).toHaveLength(20);
    expect(
      new Set(labels.map((label: HTMLElement) => label.textContent)).size,
    ).toBe(20);
    expect(canvas.getByText("donater-1 - 100000 RUB")).toBeInTheDocument();
    expect(canvas.getByText("donater-20 - 5000 RUB")).toBeInTheDocument();
  },
};

/* ────────────────────────────────────────────────
   NoHeader — header hidden
   ──────────────────────────────────────────────── */
export const NoHeader: Story = {
  args: {
    settings: createMockSettings({ showHeader: false }),
    topListStore: createMockTopListStore([
      { nickname: "alpha", amount: 1000 },
      { nickname: "beta", amount: 750 },
      { nickname: "gamma", amount: 500 },
    ]),
    history: createMockHistory([]),
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    // showHeader=false removes the title but keeps the records.
    expect(canvas.queryByText(/Top Donat(ors|ers)/)).toBeNull();
    expect(canvas.getByText("alpha - 1000 RUB")).toBeInTheDocument();
    expect(canvas.getByText("beta - 750 RUB")).toBeInTheDocument();
    expect(canvas.getByText("gamma - 500 RUB")).toBeInTheDocument();
    expect(canvas.getAllByText(/^[a-z]+ - \d+ RUB$/)).toHaveLength(3);
  },
};

/* ────────────────────────────────────────────────
   SingleItem — only one donator in the list
   ──────────────────────────────────────────────── */
export const SingleItem: Story = {
  args: {
    settings: createMockSettings(),
    topListStore: createMockTopListStore([
      { nickname: "only-donater", amount: 99999 },
    ]),
    history: createMockHistory([]),
  },
};

/* ────────────────────────────────────────────────
   DarkTheme — fully themed dark variant
   ──────────────────────────────────────────────── */
export const DarkTheme: Story = {
  args: {
    settings: createMockSettings({
      title: "⭐ Top Donaters",
    }),
    topListStore: createMockTopListStore([
      { nickname: "🐳 Whale", amount: 200000 },
      { nickname: "🦈 Shark", amount: 150000 },
      { nickname: "🐬 Dolphin", amount: 75000 },
      { nickname: "🐟 Fish", amount: 10000 },
    ]),
    history: createMockHistory([]),
  },
  render: (args) => (
    <DonatersTopList
      {...args}
      settings={
        {
          ...args.settings,
          backgroundColor: {
            calcCss: () => ({ background: "#0d0d0d" }),
          },
          widgetBorder: {
            calcCss: () => ({ border: "1px solid #333" }),
          },
          padding: { calcCss: () => ({ padding: "20px" }) },
          rounding: { calcCss: () => ({ borderRadius: "8px" }) },
          boxShadow: {
            calcCss: () => ({
              boxShadow: "0 4px 24px rgba(0,0,0,0.6)",
            }),
            requiredHeight: 0,
            requiredWidth: 0,
          },
          titleBackgroundColor: {
            calcCss: () => ({ background: "rgba(255,215,0,0.08)" }),
          },
          headerBorder: {
            calcCss: () => ({ borderBottom: "1px solid #ffd700" }),
          },
          headerPadding: { calcCss: () => ({ padding: "10px 14px" }) },
          headerRounding: { calcCss: () => ({ borderRadius: "6px" }) },
          listBackgroundColor: {
            calcCss: () => ({ background: "transparent" }),
          },
          itemBackgroundColor: {
            calcCss: () => ({ background: "rgba(255,255,255,0.04)" }),
          },
          itemPadding: { calcCss: () => ({ padding: "8px 14px" }) },
          itemRounding: { calcCss: () => ({ borderRadius: "4px" }) },
          itemBorder: {
            calcCss: () => ({ border: "1px solid rgba(255,215,0,0.15)" }),
          },
          gap: 6,
        } as typeof args.settings
      }
    />
  ),
};
