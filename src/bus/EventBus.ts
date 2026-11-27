import { uuidv7 } from "uuidv7";
import { log } from "../logging";
import { Client, ReconnectionTimeMode, TickerStrategy } from "@stomp/stompjs";
import { reportError, reportStarted } from "../sw/logger-worker/worker-status";
import { Event } from "./Event";

export { Event } from "./Event";
export type { Variable } from "./Event";

const defaultTtl = (1000 * 60 * 60 * 24).toString(); // 24 hours

let pageUnloading = false;
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    pageUnloading = true;
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      pageUnloading = false;
    }
  });
}

export interface Emotes {
  type: string;
  name: string;
  id: string;
  gif: false;
  urls: any;
  start: number;
  end: number;
}

/** Listener for events flowing through the bus inside a worker. */
export type EventBusListener = (event: Event) => void;

export interface EventBus {
  push(event: Event): void;
  /**
   * Subscribes to events received by the bus. Used by worker handlers (for
   * example the history cache) that need to react to events without involving
   * a page. Returns an unsubscribe function.
   */
  subscribe(listener: EventBusListener): () => void;
}

export class DefaultEventBus implements EventBus {
  private _broadcast: (msg: unknown) => void;
  private _listeners = new Set<EventBusListener>();
  private _socket = new Client({
    brokerURL: process.env.REACT_APP_WS_ENDPOINT,
    // connectHeaders: {
    //   passcode: localStorage.getItem("access-token") ?? ""
    // },
    reconnectDelay: 500,
    maxReconnectDelay: 30000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    // TODO(transport): this client lives in a SharedWorker; TickerStrategy.Worker
    // spawns a nested blob Worker there and a failure aborts onConnect.
    // See TODO.md ("Don't use TickerStrategy.Worker inside the logger SharedWorker").
    heartbeatStrategy: TickerStrategy.Worker,
  });

  constructor(
    token: string,
    recipientId: string,
    broadcast: (msg: unknown) => void,
  ) {
    this._broadcast = broadcast;
    try {
      this._socket.onConnect = () => {
        reportStarted(token, "ODA");
        this._socket.subscribe(
          `/topic/${recipientId}.events`,
          (message) => {
            this.push(this.convert(message.body));
            message.ack();
          },
          {
            id: uuidv7(),
            durable: "false",
            "auto-delete": "false",
            ack: "client",
            "x-queue-name": uuidv7(),
            "x-message-ttl": defaultTtl,
            "x-expires": defaultTtl,
          },
        );
      };
      this._socket.onStompError = (frame) => {
        reportError(
          token,
          "ODA",
          `stomp error: ${frame.headers.message ?? "unknown"}`,
        );
      };
      this._socket.onWebSocketError = (evt) => {
        reportError(token, "ODA", `websocket error: ${JSON.stringify(evt)}`);
      };
      this._socket.onDisconnect = () => {
        log.info("ODA socket disconnected");
      };
      this._socket.onWebSocketClose = (evt) => {
        if (pageUnloading) return;
        if (evt.code === 1000 || evt.code === 1001) return;
        reportError(
          token,
          "ODA",
          `websocket closed: ${evt.code} ${evt.reason}, reconnecting`,
        );
      };
      this._socket.activate();
    } catch (e) {
      reportError(token, "ODA", `websocket error: ${e}`);
    }
  }

  private convert(body: string): Event {
    const json = JSON.parse(body);
    return new Event(json.type, json.variables);
  }

  public subscribe(listener: EventBusListener): () => void {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  public push(event: Event) {
    log.debug({ message: event }, "EventBus message");
    this._broadcast(event);
    for (const listener of this._listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error("EventBus listener failed", error);
      }
    }
  }
}
