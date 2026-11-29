import { computed, makeObservable } from "mobx";
import type { History, HistoryItem } from "../../stores/history";

export interface AbstractDonatersListStore {
  list: DonaterRecord[];
}

export interface DonaterRecord {
  nickname: string;
  amount: number;
}

export function aggregateDonaters(items: HistoryItem[]): DonaterRecord[] {
  const amounts = new Map<string, number>();
  for (const item of items) {
    if (!item.nickname) {
      continue;
    }
    amounts.set(
      item.nickname,
      (amounts.get(item.nickname) ?? 0) + (item.amount?.major ?? 0),
    );
  }
  return [...amounts.entries()]
    .map(([nickname, amount]) => ({ nickname, amount }))
    .sort((left, right) => right.amount - left.amount);
}

export class DonatersListStore implements AbstractDonatersListStore {
  private readonly _history: History;

  constructor(history: History) {
    this._history = history;
    makeObservable<DonatersListStore, "_history">(this, {
      _history: false,
      list: computed,
    });
  }

  public get list(): DonaterRecord[] {
    return aggregateDonaters(this._history.items);
  }
}
