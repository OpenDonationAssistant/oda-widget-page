/**
 * @jest-environment node
 */
import { makeAutoObservable } from "mobx";
import type { History, HistoryItem } from "../../stores/history";
import { aggregateDonaters, DonatersListStore } from "./DonatersListStore";

function historyItem(nickname: string, major: number): HistoryItem {
  return {
    nickname,
    amount: { major, minor: 0, currency: "RUB" },
  } as HistoryItem;
}

/** Observable stand-in for `AllHistory`, which pulls in the ESM history client. */
class TestHistory implements History {
  public items: HistoryItem[];

  constructor(items: HistoryItem[]) {
    this.items = items;
    makeAutoObservable(this);
  }
}

describe("aggregateDonaters", () => {
  it("sums the amounts of one nickname and orders them from the biggest donater", () => {
    expect(
      aggregateDonaters([
        historyItem("alice", 100),
        historyItem("bob", 300),
        historyItem("alice", 250),
      ]),
    ).toEqual([
      { nickname: "alice", amount: 350 },
      { nickname: "bob", amount: 300 },
    ]);
  });

  it("skips items without a nickname", () => {
    expect(
      aggregateDonaters([historyItem("alice", 100), historyItem("", 500)]),
    ).toEqual([{ nickname: "alice", amount: 100 }]);
  });

  it("treats a missing amount as zero", () => {
    expect(aggregateDonaters([{ nickname: "alice" } as HistoryItem])).toEqual([
      { nickname: "alice", amount: 0 },
    ]);
  });
});

describe("DonatersListStore", () => {
  it("recomputes the list when the history changes", () => {
    const history = new TestHistory([historyItem("alice", 100)]);
    const store = new DonatersListStore(history);
    expect(store.list).toEqual([{ nickname: "alice", amount: 100 }]);

    history.items = [...history.items, historyItem("bob", 300)];

    expect(store.list).toEqual([
      { nickname: "bob", amount: 300 },
      { nickname: "alice", amount: 100 },
    ]);
  });
});
