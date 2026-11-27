import type { Feature } from "../../shared/features";
import type { WorkerStatusMessage } from "./worker-status";

export interface LogRecord {
  level: string;
  messages: string;
  ts: number;
}

export interface UserAuthorizedPayload {
  recipientId: string;
  features: Feature[];
}

export type WorkerIncomingMessage =
  | { type: "LOG"; log: LogRecord }
  | { type: "USER_AUTHORIZED"; recipientId: string; features: Feature[] };

export type WorkerProgressStage =
  | "starting"
  | "eventbus"
  | "emotes"
  | "handlers"
  | "ready";

export interface WorkerProgressMessage {
  type: "WORKER_PROGRESS";
  stage: WorkerProgressStage;
  percent: number;
  label: string;
}

export interface WorkerStatusChangedMessage {
  type: "WORKER_STATUS_CHANGED";
  status: WorkerStatusMessage;
}

export interface OtelAttribute {
  key: string;
  value: { stringValue: string };
}

export interface OtelLogRecord {
  timeUnixNano: string;
  severityText: string;
  body: { stringValue: string };
  attributes: OtelAttribute[];
}

export interface OtelResourceLogs {
  resourceLogs: {
    resource: {
      attributes: OtelAttribute[];
    };
    scopeLogs: {
      scope: { name: string; version: string };
      logRecords: OtelLogRecord[];
    }[];
  }[];
}
