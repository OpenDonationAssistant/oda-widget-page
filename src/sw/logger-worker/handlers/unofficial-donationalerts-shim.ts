/// <reference lib="webworker" />

import { connect } from "socket.io-client";
import { reportError, reportStarted } from "../worker-status";
import {
  AddHistoryItemCommand,
  addHistoryItem,
} from "@opendonationassistant/history-service";
import type { TokenDto } from "../systems";
import { log } from "./log";

const DONATIONALERTS_SOCKET_URL = "wss://socket.donationalerts.com/";

// Endpoint comes from the build-time environment, with a fallback to the
// production gateway.
const HISTORY_API_ENDPOINT =
  process.env.REACT_APP_HISTORY_API_ENDPOINT ?? "https://api.oda.digital";

let connectedTokens: string[] = [];
const activeSockets = new Set<SocketIOClient.Socket>();

// Matches the number of meme packs bought in a MemeAlerts message,
// e.g. "купил 5 мемов" → 5.
const memeAlertsRegexp = /купил (\d+)/;

// ── UnofficialDonationAlerts donation payload ───────────────────────

interface UnofficialDonationAlertsDonation {
  alert_type: number;
  id: string;
  username: string;
  message: string;
  amount_main: number;
  tts_url?: string;
  additional_data?: {
    event_data?: {
      level_name?: string;
    };
  };
}

interface UnofficialDonationAlertsSettings {
  triggerAlerts: boolean;
  triggerReel: boolean;
  triggerDonaton: boolean;
  countInTop: boolean;
  addToGoal: boolean;
}

interface HistoryTriggers {
  triggerAlert: boolean;
  triggerReel: boolean;
  triggerDonaton: boolean;
  addToTop: boolean;
  addToGoal: boolean;
}

/** Follows, subscriptions and meme purchases only feed the alert widget. */
const ALERT_ONLY_TRIGGERS: HistoryTriggers = {
  triggerAlert: true,
  triggerReel: false,
  triggerDonaton: false,
  addToTop: false,
  addToGoal: false,
};

function settingsTriggers(
  settings: UnofficialDonationAlertsSettings,
): HistoryTriggers {
  return {
    triggerAlert: settings.triggerAlerts,
    triggerReel: settings.triggerReel,
    triggerDonaton: settings.triggerDonaton,
    addToTop: settings.countInTop,
    addToGoal: settings.addToGoal,
  };
}

// ── Helpers ─────────────────────────────────────────────────────────

/**
 * Rewrite the DonationAlerts TTS host to the ODA widgets host so the
 * alert media is served through the widget infrastructure.
 */
function buildAlertMedia(ttsUrl?: string): { url: string } | null {
  if (!ttsUrl) return null;
  return {
    url: ttsUrl.replace("files.donationalerts.com", "widgets.oda.digital"),
  };
}

/**
 * Extract the number of meme packs bought from the donation message.
 */
function extractMemeAlertsCount(message?: string): number | null {
  const match = memeAlertsRegexp.exec(message ?? "");
  if (!match?.[1]) return null;
  return Number(match[1]);
}

function persistDonation(
  odaToken: string,
  recipientId: string,
  donation: UnofficialDonationAlertsDonation,
  triggers: HistoryTriggers,
  command: AddHistoryItemCommand,
): void {
  addHistoryItem({
    baseURL: HISTORY_API_ENDPOINT,
    body: {
      recipientId,
      nickname: donation.username,
      message: donation.message,
      ...triggers,
      goals: [],
      authorizationTimestamp: new Date().toISOString(),
      ...command,
    },
    headers: {
      Authorization: `Bearer ${odaToken}`,
    },
  })
    .then(() =>
      log("INFO",
        `UnofficialDonationAlerts donation persisted to history [${donation.username}]`,
      ),
    )
    .catch((err) => {
      log("ERROR",
        "Failed to persist UnofficialDonationAlerts donation to history:",
        err,
      );
      reportError(odaToken, "UnofficialDonationAlerts", `failed to persist donation to history: ${err}`);
    });
}

// ── Donation handling ───────────────────────────────────────────────

function handleDonation(
  odaToken: string,
  recipientId: string,
  settings: UnofficialDonationAlertsSettings,
  raw: string,
): void {
  let donation: UnofficialDonationAlertsDonation;
  try {
    donation = JSON.parse(raw);
  } catch (err) {
    log("ERROR", "Failed to parse UnofficialDonationAlerts donation:", err);
    reportError(odaToken, "UnofficialDonationAlerts", `failed to parse donation: ${err}`);
    return;
  }

  switch (donation.alert_type) {
    case 27:
      // Boosty follow
      persistDonation(
        odaToken,
        recipientId,
        donation,
        { ...ALERT_ONLY_TRIGGERS, triggerAlert: settings.triggerAlerts },
        {
          amount: { minor: 0, major: 0, currency: "RUB" },
          event: "follow",
          paymentId: donation.id,
          system: "Boosty",
        },
      );
      break;
    case 20:
    case 28:
      // Boosty subscription
      persistDonation(odaToken, recipientId, donation, ALERT_ONLY_TRIGGERS, {
        amount: { minor: 0, major: donation.amount_main, currency: "RUB" },
        event: "subscription",
        levelName: donation.additional_data?.event_data?.level_name,
        paymentId: donation.id,
        system: "Boosty",
      });
      break;
    case 32:
      // MemeAlerts payment
      persistDonation(odaToken, recipientId, donation, ALERT_ONLY_TRIGGERS, {
        amount: { minor: 0, major: donation.amount_main, currency: "RUB" },
        event: "payment",
        count: extractMemeAlertsCount(donation.message),
        externalId: donation.id,
        paymentId: donation.id,
        system: "MemeAlerts",
        alertMedia: buildAlertMedia(donation.tts_url),
      });
      break;
    case 1:
      // DonationAlerts payment
      persistDonation(
        odaToken,
        recipientId,
        donation,
        settingsTriggers(settings),
        {
          amount: { minor: 0, major: donation.amount_main, currency: "RUB" },
          event: "payment",
          paymentId: donation.id,
          system: "DonationAlerts",
          alertMedia: buildAlertMedia(donation.tts_url),
        },
      );
      break;
    default:
      break;
  }
}

// ── Socket.io lifecycle ─────────────────────────────────────────────

function startSocketClient(
  odaToken: string,
  recipientId: string,
  daToken: string,
  settings: UnofficialDonationAlertsSettings,
): void {
  log("INFO", "Starting UnofficialDonationAlerts socket.io connection");
  const socket = connect(DONATIONALERTS_SOCKET_URL, {
    reconnection: true,
    reconnectionDelayMax: 5000,
    reconnectionDelay: 1000,
  });
  activeSockets.add(socket);

  socket.on("connect", () => {
    log("INFO", "UnofficialDonationAlerts socket connected");
    reportStarted(odaToken, "UnofficialDonationAlerts");
    socket.emit("add-user", {
      token: daToken,
      type: "alert_widget",
    });
  });

  socket.on("connect_error", (msg: string) => {
    log("ERROR", "UnofficialDonationAlerts connection_error:", msg);
    reportError(odaToken, "UnofficialDonationAlerts", `connect_error: ${msg}`);
  });

  socket.on("disconnect", (reason: string) => {
    if (reason === "io client disconnect") return;
    reportError(
      odaToken,
      "UnofficialDonationAlerts",
      `disconnected: ${reason}`,
    );
  });

  socket.on("reconnect", () => {
    log("INFO", "UnofficialDonationAlerts socket reconnected");
  });

  socket.on("donation", (msg: string) => {
    handleDonation(odaToken, recipientId, settings, msg);
  });
}

// ── Registration (called from logger-worker) ────────────────────────

export function register(
  odaToken: string,
  recipientId: string,
  tokens: TokenDto[] | null,
): void {
  log("INFO",
    { connected: connectedTokens },
    "add unofficial-donationalerts-listener",
  );
  if (!tokens) {
    reportError(
      odaToken,
      "UnofficialDonationAlerts",
      "Failed to fetch recipient tokens",
    );
    return;
  }
  tokens
    .filter((t) => t.system === "UnofficialDonationAlerts")
    .filter((t) => t.enabled)
    .filter((t) => !connectedTokens.includes(t.id))
    .forEach((t) => {
      log("INFO", `add unofficial-donationalerts handler for ${t.id}`);
      connectedTokens.push(t.id);

      startSocketClient(
        odaToken,
        recipientId,
        t.token,
        t.settings as unknown as UnofficialDonationAlertsSettings,
      );
    });
}

export function deregister(): void {
  log("INFO",
    { connected: connectedTokens },
    "remove unofficial-donationalerts listener",
  );
  activeSockets.forEach((socket) => {
    activeSockets.delete(socket);
    socket.disconnect();
  });
  connectedTokens = [];
}
