export interface Variable {
  id: string;
  name: string;
  value: any;
  type: string;
}

export class Event {
  private _type: string;
  private _variables: Variable[];
  private _timestamp: number;

  constructor(type: string, variables: Variable[], timestamp?: number) {
    this._type = type;
    this._variables = variables;
    this._timestamp = timestamp ?? Date.now();
  }

  public get type() {
    return this._type;
  }

  public get timestamp() {
    return this._timestamp;
  }

  public get<T = unknown>(name: string): T | null {
    const variable = this._variables.find((it) => it.name === name);
    return (variable?.value ?? null) as T | null;
  }

  public static isEventPayload(message: unknown): boolean {
    if (typeof message !== "object" || message === null) {
      return false;
    }
    const data = message as { _type?: unknown; _variables?: unknown };
    return typeof data._type === "string" && Array.isArray(data._variables);
  }

  public static parse(message: unknown): Event | null {
    if (!Event.isEventPayload(message)) {
      return null;
    }
    const data = message as {
      _type: string;
      _variables: Variable[];
      _timestamp?: unknown;
    };
    return new Event(
      data._type,
      data._variables,
      typeof data._timestamp === "number" ? data._timestamp : undefined,
    );
  }
}
