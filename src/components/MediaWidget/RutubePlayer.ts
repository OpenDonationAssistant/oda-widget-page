import { RutubeProvider } from "./provider";

export type RutubePlayerEvent =
  | "ready"
  | "playing"
  | "paused"
  | "ended"
  | "error";

type RutubeListener = (message?: string) => void;

interface OutgoingMessage {
  type: string;
  data: Record<string, unknown>;
}

interface InboundMessage {
  type: string;
  data?: Record<string, unknown>;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "object" && value !== null) {
    return value as Record<string, unknown>;
  }
  return null;
}

function parseInboundMessage(raw: unknown): InboundMessage | null {
  let payload: unknown = raw;
  if (typeof raw === "string") {
    try {
      payload = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  const record = asRecord(payload);
  if (!record) {
    return null;
  }
  const type = record.type;
  if (typeof type !== "string") {
    return null;
  }
  const data = asRecord(record.data);
  return data ? { type, data } : { type };
}

export class RutubePlayer {
  readonly iframe: HTMLIFrameElement;
  private listeners = new Map<RutubePlayerEvent, RutubeListener[]>();
  private queue: OutgoingMessage[] = [];
  private ready = false;
  private playing = false;
  private ended = false;
  private durationValue = 0;
  private timeValue = 0;
  private disposed = false;

  constructor(
    originId: string,
    parent: HTMLElement,
    options?: { autoplay?: boolean },
  ) {
    this.iframe = document.createElement("iframe");
    this.iframe.src = new RutubeProvider(originId).embedUrl(
      options?.autoplay ?? true,
    );
    this.iframe.allow =
      "autoplay; encrypted-media; picture-in-picture; fullscreen";
    this.iframe.allowFullscreen = true;
    this.iframe.frameBorder = "0";
    parent.appendChild(this.iframe);
    window.addEventListener("message", this.handleMessage);
  }

  on(event: RutubePlayerEvent, listener: RutubeListener): void {
    const listeners = this.listeners.get(event);
    if (listeners) {
      listeners.push(listener);
      return;
    }
    this.listeners.set(event, [listener]);
  }

  play(): void {
    this.sendCommand("player:play");
  }

  pause(): void {
    this.sendCommand("player:pause");
  }

  paused(): boolean {
    return !this.playing;
  }

  volume(value: number): void {
    this.sendCommand("player:setVolume", {
      volume: Math.min(1, Math.max(0, value)),
    });
  }

  currentTime(time?: number): number {
    if (time === undefined) {
      return this.timeValue;
    }
    this.timeValue = time;
    this.sendCommand("player:setCurrentTime", { time });
    return time;
  }

  duration(): number {
    return this.durationValue;
  }

  show(visible: boolean): void {
    this.iframe.hidden = !visible;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    window.removeEventListener("message", this.handleMessage);
    this.iframe.remove();
    this.listeners.clear();
    this.queue = [];
  }

  private sendCommand(
    type: string,
    data: Record<string, unknown> = {},
  ): void {
    if (this.disposed) {
      return;
    }
    if (!this.ready) {
      this.queue.push({ type, data });
      return;
    }
    this.post(type, data);
  }

  private post(type: string, data: Record<string, unknown>): void {
    this.iframe.contentWindow?.postMessage(JSON.stringify({ type, data }), "*");
  }

  private flushQueue(): void {
    const pending = this.queue;
    this.queue = [];
    pending.forEach((message) => this.post(message.type, message.data));
  }

  private markPlaying(): void {
    this.ended = false;
    if (this.playing) {
      return;
    }
    this.playing = true;
    this.emit("playing");
  }

  private markEnded(): void {
    this.playing = false;
    if (this.ended) {
      return;
    }
    this.ended = true;
    this.emit("ended");
  }

  private emit(event: RutubePlayerEvent, message?: string): void {
    const listeners = this.listeners.get(event) ?? [];
    listeners.forEach((listener) => listener(message));
  }

  private handleMessage = (event: MessageEvent): void => {
    if (this.disposed) {
      return;
    }
    if (event.source !== this.iframe.contentWindow) {
      return;
    }
    const message = parseInboundMessage(event.data);
    if (!message) {
      return;
    }
    switch (message.type) {
      case "player:ready":
        this.ready = true;
        this.flushQueue();
        this.emit("ready");
        break;
      case "player:playStart":
        this.markPlaying();
        break;
      case "player:changeState": {
        const state = message.data?.state;
        if (state === "playing") {
          this.markPlaying();
        } else if (state === "pause" || state === "paused") {
          this.playing = false;
          this.emit("paused");
        } else if (state === "completed") {
          this.markEnded();
        }
        break;
      }
      case "player:playComplete":
        this.markEnded();
        break;
      case "player:durationChange": {
        const duration = message.data?.duration;
        if (typeof duration === "number" && Number.isFinite(duration)) {
          this.durationValue = duration;
        }
        break;
      }
      case "player:currentTime": {
        const time = message.data?.time ?? message.data?.currentTime;
        if (typeof time === "number" && Number.isFinite(time)) {
          this.timeValue = time;
        }
        break;
      }
      case "player:error": {
        const detail = message.data?.message;
        this.emit(
          "error",
          typeof detail === "string" ? detail : "Rutube player error",
        );
        break;
      }
    }
  };
}
