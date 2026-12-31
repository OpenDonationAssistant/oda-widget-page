import { createContext, useContext } from "react";
import { useLoaderData } from "react-router";
import { makeAutoObservable } from "mobx";
import { uuidv7 } from "uuidv7";
import {
  addAction as addActions,
  deleteActions,
  disableActions,
  enableActions,
  getActions as loadActions,
  updateActions,
  type ActionControllerApiActionDto as CustomAction,
  type AddActionApiNewAction,
  type UpdateActionsApiUpdatedAction,
} from "@opendonationassistant/actions-service";
import { useAuth } from "../contexts/AuthContext";
import { ObjectWrapper } from "../utils";
import { type WidgetData } from "../types/WidgetData";

const DEFAULT_PRICE = 1;

export type ActionGroup = [string, CustomAction[]];

function cloneAction(action: CustomAction): CustomAction {
  return {
    ...action,
    price: { ...action.price },
    payload: { ...action.payload },
  };
}

function allSucceeded(results: { success: boolean }[]): boolean {
  return results.every((result) => result.success);
}

export function groupActionsByCategory(actions: CustomAction[]): ActionGroup[] {
  const categories = Array.from(
    new Set(actions.map((action) => action.category)),
  ).sort((first, second) => first.localeCompare(second));
  return categories.map(
    (category): ActionGroup => [
      category,
      actions
        .filter((action) => action.category === category)
        .sort((first, second) => first.name.localeCompare(second.name)),
    ],
  );
}

interface ActionChanges {
  added: CustomAction[];
  updated: UpdateActionsApiUpdatedAction[];
  removedIds: string[];
  enabledIds: string[];
  disabledIds: string[];
}

function computeChanges(
  original: CustomAction[],
  actions: CustomAction[],
): ActionChanges {
  const originalById = new Map(
    original.map((action): [string, CustomAction] => [action.id, action]),
  );
  const currentIds = new Set(actions.map((action) => action.id));
  const added = actions.filter((action) => !originalById.has(action.id));
  const removedIds = original
    .filter((action) => !currentIds.has(action.id))
    .map((action) => action.id);
  const updated: UpdateActionsApiUpdatedAction[] = [];
  const enabledIds: string[] = [];
  const disabledIds: string[] = [];

  for (const action of actions) {
    const previous = originalById.get(action.id);
    if (!previous) {
      continue;
    }
    if (
      previous.name !== action.name ||
      previous.category !== action.category ||
      previous.price.major !== action.price.major ||
      previous.price.minor !== action.price.minor ||
      previous.price.currency !== action.price.currency
    ) {
      updated.push({
        id: action.id,
        name: action.name,
        price: { ...action.price },
        category: action.category,
      });
    }
    if (previous.enabled !== action.enabled) {
      if (action.enabled) {
        enabledIds.push(action.id);
      } else {
        disabledIds.push(action.id);
      }
    }
  }

  return { added, updated, removedIds, enabledIds, disabledIds };
}

function toAddRequest(action: CustomAction): AddActionApiNewAction {
  return {
    name: action.name,
    category: action.category,
    game: action.game,
    price: { ...action.price },
    payload: { ...action.payload },
    parameters: [],
    provider: action.provider,
    enabled: action.enabled,
  };
}

export interface ActionsStore {
  readonly actions: CustomAction[];
  readonly groups: ActionGroup[];
  readonly loaded: boolean;
  readonly loading: boolean;
  readonly saving: boolean;
  readonly hasChanges: boolean;
  readonly error: unknown;
  addAction: (name: string, category: string) => void;
  copyGroup: (category: string, targetCategory: string) => void;
  renameGroup: (category: string, nextCategory: string) => void;
  renameAction: (id: string, name: string) => void;
  setPrice: (id: string, major: number) => void;
  setEnabled: (id: string, enabled: boolean) => void;
  removeActions: (ids: string[]) => void;
  save: () => Promise<void>;
  reload: () => Promise<CustomAction[]>;
}

export class DefaultActionsStore implements ActionsStore {
  private _original: CustomAction[] = [];
  private _actions: CustomAction[] = [];
  private _loaded = false;
  private _loading = false;
  private _saving = false;
  private _error: unknown = null;

  constructor(
    private readonly recipientId: string,
    private readonly token: string,
  ) {
    makeAutoObservable(this);
    void this.reload().catch(() => {});
  }

  public get actions(): CustomAction[] {
    return this._actions;
  }

  public get groups(): ActionGroup[] {
    return groupActionsByCategory(this._actions);
  }

  public get loaded(): boolean {
    return this._loaded;
  }

  public get loading(): boolean {
    return this._loading;
  }

  public get saving(): boolean {
    return this._saving;
  }

  public get hasChanges(): boolean {
    const changes = computeChanges(this._original, this._actions);
    return (
      changes.added.length > 0 ||
      changes.updated.length > 0 ||
      changes.removedIds.length > 0 ||
      changes.enabledIds.length > 0 ||
      changes.disabledIds.length > 0
    );
  }

  public get error(): unknown {
    return this._error;
  }

  private apiOptions() {
    return {
      baseURL: process.env.REACT_APP_API_ENDPOINT,
      headers: { Authorization: `Bearer ${this.token}` },
      throwOnError: true as const,
    };
  }

  public addAction(name: string, category: string): void {
    this._actions = [
      ...this._actions,
      {
        id: uuidv7(),
        name,
        category,
        price: { major: DEFAULT_PRICE, minor: 0, currency: "RUB" },
        payload: {},
        provider: "streamer",
        game: "",
        enabled: true,
      },
    ];
  }

  public copyGroup(category: string, targetCategory: string): void {
    const copies = this._actions
      .filter((action) => action.category === category)
      .map(
        (action): CustomAction => ({
          ...cloneAction(action),
          id: uuidv7(),
          category: targetCategory,
        }),
      );
    if (copies.length === 0) {
      return;
    }
    this._actions = [...this._actions, ...copies];
  }

  public renameGroup(category: string, nextCategory: string): void {
    const next = nextCategory.trim();
    if (!next || next === category) {
      return;
    }
    this._actions = this._actions.map((action) =>
      action.category === category ? { ...action, category: next } : action,
    );
  }

  public renameAction(id: string, name: string): void {
    this._actions = this._actions.map((action) =>
      action.id === id && action.name !== name
        ? { ...action, name }
        : action,
    );
  }

  public setPrice(id: string, major: number): void {
    if (!Number.isInteger(major) || major < 1) {
      return;
    }
    this._actions = this._actions.map((action) =>
      action.id === id && action.price.major !== major
        ? { ...action, price: { ...action.price, major } }
        : action,
    );
  }

  public setEnabled(id: string, enabled: boolean): void {
    this._actions = this._actions.map((action) =>
      action.id === id && action.enabled !== enabled
        ? { ...action, enabled }
        : action,
    );
  }

  public removeActions(ids: string[]): void {
    if (ids.length === 0) {
      return;
    }
    const removing = new Set(ids);
    this._actions = this._actions.filter((action) => !removing.has(action.id));
  }

  public async save(): Promise<void> {
    if (this._saving) {
      return;
    }
    this._saving = true;
    this._error = null;
    try {
      if (this._actions.some((action) => !action.name.trim())) {
        throw new Error("Action name is required");
      }
      const changes = computeChanges(this._original, this._actions);

      if (changes.removedIds.length > 0) {
        const response = await deleteActions({
          ...this.apiOptions(),
          body: { ids: changes.removedIds },
        });
        const result = response.data;
        if (!result.success) {
          throw new Error(result.message || "Failed to delete actions");
        }
      }
      if (changes.updated.length > 0) {
        const response = await updateActions({
          ...this.apiOptions(),
          body: { actions: changes.updated },
        });
        const results = response.data;
        if (!allSucceeded(results)) {
          throw new Error("Failed to update actions");
        }
      }
      if (changes.enabledIds.length > 0) {
        const response = await enableActions({
          ...this.apiOptions(),
          body: { ids: changes.enabledIds },
        });
        const result = response.data;
        if (!result.success) {
          throw new Error(result.message || "Failed to enable actions");
        }
      }
      if (changes.disabledIds.length > 0) {
        const response = await disableActions({
          ...this.apiOptions(),
          body: { ids: changes.disabledIds },
        });
        const result = response.data;
        if (!result.success) {
          throw new Error(result.message || "Failed to disable actions");
        }
      }
      if (changes.added.length > 0) {
        const response = await addActions({
          ...this.apiOptions(),
          body: { actions: changes.added.map(toAddRequest) },
        });
        const results = response.data;
        if (!allSucceeded(results)) {
          throw new Error("Failed to add actions");
        }
      }

      await this.reload();
    } finally {
      this._saving = false;
    }
  }

  public async reload(): Promise<CustomAction[]> {
    this._loading = true;
    this._error = null;
    try {
      const response = await loadActions({
        ...this.apiOptions(),
        query: { recipientId: this.recipientId, provider: "streamer" },
      });
      const loaded = response.data;
      this._original = loaded.map(cloneAction);
      this._actions = loaded.map(cloneAction);
      this._loaded = true;
      return this._actions;
    } catch (error) {
      this._error = error;
      throw error;
    } finally {
      this._loading = false;
    }
  }
}

export const ActionsStoreContext = createContext<ObjectWrapper<ActionsStore>>(
  new ObjectWrapper<ActionsStore>(null),
);

export function useActionsStore() {
  const { recipientId } = useLoaderData() as WidgetData;
  const { accessToken } = useAuth();
  const context = useContext(ActionsStoreContext);

  if (!context.value) {
    if (!accessToken) {
      throw new Error("useActionsStore must be used within an AuthProvider");
    }
    context.value = new DefaultActionsStore(recipientId, accessToken);
  }
  return { store: context.value };
}
