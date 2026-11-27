import { addWarning } from "@opendonationassistant/news-service";
import { Event } from "./bus/Event";

const NEWS_API_ENDPOINT =
  process.env.REACT_APP_NEWS_API_ENDPOINT ?? "https://api.oda.digital";

let worker: SharedWorker | null = null;
let port: MessagePort | null = null;

function isWorkerSupported(): boolean {
  return typeof SharedWorker !== "undefined";
}

function reportWorkerUnavailable(message: Record<string, unknown>): void {
  if (message.type !== "USER_AUTHORIZED") return;
  const info = (message.payload ?? message) as Record<string, unknown>;
  const recipientId = String(info.recipientId ?? "unknown");
  const token = String(info.token ?? "");
  addWarning({
    baseURL: NEWS_API_ENDPOINT,
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: {
      message: `SharedWorker is not supported in this browser (recipientId: ${recipientId})`,
      priority: "warning",
    },
  });
}

export function workerUrl(): string {
  const path = `${process.env.PUBLIC_URL || ""}/logger-worker.js`;
  return new URL(path, window.location.origin).href;
}

export function getWorkerPort(): MessagePort | null {
  if (!isWorkerSupported()) {
    return null;
  }
  if (!worker) {
    worker = new SharedWorker(workerUrl(), { name: "logger-worker" });
    port = worker.port;
    port.start();
  }
  return port;
}

export function sendMessageToWorker(message: Record<string, unknown>): void {
  if (!isWorkerSupported()) {
    reportWorkerUnavailable(message);
    return;
  }
  const p = getWorkerPort();
  if (!p) return;
  p.postMessage(message);
}

export interface WorkerControlMessage {
  type?: string;
  [key: string]: any;
}

function subscribe(listener: (data: unknown) => void): () => void {
  const p = getWorkerPort();
  if (!p) return () => {};
  const handler = (event: MessageEvent) => listener(event.data);
  p.addEventListener("message", handler);
  return () => p.removeEventListener("message", handler);
}

export function onEvent(listener: (event: Event) => void): () => void {
  return subscribe((data) => {
    const event = Event.parse(data);
    if (event) {
      listener(event);
    }
  });
}

export function onWorkerControlMessage(
  listener: (message: WorkerControlMessage) => void,
): () => void {
  return subscribe((data) => {
    if (typeof data !== "object" || data === null) return;
    if (Event.isEventPayload(data)) return;
    listener(data as WorkerControlMessage);
  });
}
