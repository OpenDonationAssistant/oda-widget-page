import { CSSProperties, FC, ReactNode } from "react";
import { AuthProvider } from "../../contexts/AuthContext";
import type { AbstractDonatersListStore } from "./DonatersListStore";
import type { History, HistoryItem } from "../../stores/history";

/* ------------------------------------------------------------------ */
/*  Mock helpers for DonatersTopList settings, stores & history        */
/*  Uses structural typing (duck-typing) so any object matching the    */
/*  shape is accepted by the component.                                */
/* ------------------------------------------------------------------ */

/* ---------- Default CSS helper ---------- */

const emptyCss = (): CSSProperties => ({});
const resolvedPromiseCss = (): Promise<CSSProperties> =>
  Promise.resolve({});

/* ---------- Font mock ---------- */

export function createMockFont(
  overrides?: Partial<Record<string, unknown>>,
) {
  return {
    value: {
      family: "Roboto",
      size: 24,
      color: {
        gradient: false,
        gradientType: 0,
        repeating: false,
        colors: [{ color: "#ffffff" }],
        angle: 0,
      },
      outline: { enabled: false, width: 0, color: "#000000" },
      weight: false,
      italic: false,
      underline: false,
      shadows: [] as Array<{
        x: number;
        y: number;
        blur: number;
        color: string;
      }>,
      animation: "none",
      animationType: "entire",
      animationSpeed: "slow",
      ...overrides,
    },
    createFontImport: () => null as ReactNode,
  };
}

/* ---------- Carousel mock ---------- */

export function createMockCarousel(
  enabled = false,
  overrides?: Partial<{
    amount: number;
    delay: number;
    speed: number;
    inAnimation: string;
    outAnimation: string;
  }>,
) {
  return {
    value: {
      enabled,
      amount: 1,
      delay: 3,
      speed: 0.5,
      inAnimation: undefined as string | undefined,
      outAnimation: undefined as string | undefined,
      ...overrides,
    },
  };
}

/* ---------- Property mocks ---------- */

function mockProp(value?: unknown, css?: CSSProperties) {
  return {
    value,
    calcCss: css ? () => css : emptyCss,
  };
}

function mockAsyncProp() {
  return { calcCss: resolvedPromiseCss };
}

function mockBoxShadow() {
  return {
    calcCss: emptyCss,
    requiredHeight: 0,
    requiredWidth: 0,
  };
}

function mockDimension(enabled = false, px?: number) {
  return {
    value: enabled && px ? px : null,
    calcCss: enabled && px
      ? () => ({ width: `${px}px` } as CSSProperties)
      : emptyCss,
  };
}

/* ---------- Main settings factory ---------- */

export interface MockSettingsOverrides {
  type?: "Top" | "Last";
  period?: "month" | "day";
  topsize?: number;
  hideEmpty?: boolean;
  showHeader?: boolean;
  title?: string;
  labelTemplate?: string;
  layout?: "vertical" | "horizontal";
  gap?: number;
  headerAlignment?: "left" | "center" | "right";
  listAlignment?: "left" | "center" | "right";
  carouselEnabled?: boolean;
  customCarousel?: Partial<{
    amount: number;
    delay: number;
    speed: number;
    inAnimation: string;
    outAnimation: string;
  }>;
  widthEnabled?: boolean;
  widthPx?: number;
  heightEnabled?: boolean;
  heightPx?: number;
  fontOverrides?: Partial<Record<string, unknown>>;
}

export function createMockSettings(overrides?: MockSettingsOverrides) {
  const o = overrides ?? {};
  return {
    // --- scalar getters ---
    type: o.type ?? "Top",
    period: o.period ?? "month",
    topsize: o.topsize ?? 5,
    hideEmpty: o.hideEmpty ?? false,
    showHeader: o.showHeader ?? true,
    title: o.title ?? "Top Donators",
    labelTemplate: o.labelTemplate ?? "<nickname> - <amount> <currency>",
    layout: o.layout ?? "vertical",
    gap: o.gap ?? 0,
    headerAlignment: o.headerAlignment ?? "center",
    listAlignment: o.listAlignment ?? "center",

    // --- carousel ---
    carousel: createMockCarousel(o.carouselEnabled ?? false, o.customCarousel),

    // --- dimensions ---
    heightProperty: mockDimension(o.heightEnabled, o.heightPx),
    widthProperty: mockDimension(o.widthEnabled, o.widthPx),

    // --- background images (async) ---
    backgroundImage: mockAsyncProp(),
    headerBackgroundImage: mockAsyncProp(),
    listBackgroundImage: mockAsyncProp(),
    itemBackgroundImage: mockAsyncProp(),

    // --- colour properties ---
    backgroundColor: mockProp(),
    titleBackgroundColor: mockProp(),
    listBackgroundColor: mockProp(),
    itemBackgroundColor: mockProp(),

    // --- borders ---
    widgetBorder: mockProp(),
    headerBorder: mockProp(),
    listBorder: mockProp(),
    itemBorder: mockProp(),

    // --- rounding ---
    rounding: mockProp(),
    headerRounding: mockProp(),
    listRounding: mockProp(),
    itemRounding: mockProp(),

    // --- padding ---
    padding: mockProp(),
    headerPadding: mockProp(),
    listPadding: mockProp(),
    itemPadding: mockProp(),

    // --- box-shadows ---
    boxShadow: mockBoxShadow(),
    headerBoxShadow: mockBoxShadow(),
    listBoxShadow: mockBoxShadow(),
    itemBoxShadow: mockBoxShadow(),

    // --- header sizes ---
    headerWidth: mockDimension(),
    headerHeight: mockDimension(),

    // --- list sizes ---
    listWidth: mockDimension(),
    listHeight: mockDimension(),

    // --- item sizes ---
    itemWidth: mockDimension(),
    itemHeight: mockDimension(),

    // --- fonts ---
    messageFont: createMockFont(o.fontOverrides),
    headerFont: createMockFont(o.fontOverrides),
  };
}

/* ---------- Store mocks ---------- */

export interface MockDonaterRecord {
  nickname: string;
  amount: number;
}

export function createMockTopListStore(
  donaters?: MockDonaterRecord[],
): AbstractDonatersListStore {
  return {
    list: donaters ?? [
      { nickname: "donater #1", amount: 30000 },
      { nickname: "donater #2", amount: 2000 },
      { nickname: "donater #3", amount: 100 },
      { nickname: "donater #4", amount: 100 },
      { nickname: "donater #5", amount: 100 },
    ],
  };
}

export function createEmptyTopListStore(): AbstractDonatersListStore {
  return { list: [] };
}

export interface MockHistoryItemOverrides {
  id?: string;
  nickname?: string;
  amount?: number;
  currency?: string;
  timestamp?: Date;
  system?: string;
  message?: string;
}

/**
 * Builds a single complete `HistoryItem`. Every required field is filled so the
 * object can be passed to components that expect a real `History`/`HistoryItem`.
 */
export function createMockHistoryItem(
  overrides?: MockHistoryItemOverrides,
): HistoryItem {
  const o = overrides ?? {};
  const id = o.id ?? "h-mock";
  return {
    recipientId: "recipient",
    id,
    originId: id,
    amount: { major: o.amount ?? 100, minor: 0, currency: o.currency ?? "RUB" },
    nickname: o.nickname ?? "mock-donater",
    system: o.system ?? "ODA",
    event: "payment",
    count: 0,
    levelName: "",
    goals: [],
    rouletteResults: [],
    message: o.message ?? "",
    attachments: [],
    actions: [],
    timestamp: o.timestamp ?? new Date(),
    date: "",
    time: "",
    active: false,
    lastModified: "",
  };
}

export function createMockHistoryItems(): HistoryItem[] {
  return [
    createMockHistoryItem({
      id: "h-1",
      nickname: "recent-donater-1",
      amount: 500,
      system: "ODA",
      message: "Great stream!",
    }),
    createMockHistoryItem({
      id: "h-2",
      nickname: "recent-donater-2",
      amount: 1500,
      system: "DonationAlerts",
      message: "Keep it up!",
    }),
    createMockHistoryItem({
      id: "h-3",
      nickname: "recent-donater-3",
      amount: 250,
      system: "ODA",
      message: "Hello!",
      timestamp: new Date(Date.now() - 3600000),
    }),
  ];
}

export function createMockHistory(items?: HistoryItem[]): History {
  return {
    items: items ?? createMockHistoryItems(),
  };
}

/* ──────────────────────────────────────────────
   Auth provider (required by useVariableStore)
   ────────────────────────────────────────────── */

export const MockVariableStoreProvider: FC<{ children: ReactNode }> = ({
  children,
}) => <AuthProvider>{children}</AuthProvider>;
