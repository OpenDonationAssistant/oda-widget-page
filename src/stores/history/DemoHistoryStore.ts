import { History, HistoryItem, HistoryStore } from "./HistoryStoreV2";

export class DemoHistoryStore implements HistoryStore {
  today: string = "";
  isLoading: boolean = false;
  items: HistoryItem[] = [
    {
      recipientId: "recipient",
      id: "id",
      actions: [],
      originId: "id",
      amount: { major: 100, minor: 0, currency: "RUB" },
      nickname: "donater",
      system: "ODA",
      event: "payment",
      count: 0,
      levelName: "",
      goals: [],
      rouletteResults: [],
      message: "some comment about your wife",
      attachments: [],
      timestamp: new Date(),
      date: "",
      time: "",
      active: false,
      lastModified: "",
    },
    {
      recipientId: "recipient",
      id: "id-2",
      originId: "id-2",
      amount: { major: 200, minor: 0, currency: "RUB" },
      nickname: "streamer",
      system: "ODA",
      event: "payment",
      count: 0,
      levelName: "",
      goals: [],
      rouletteResults: [],
      message: "another great comment",
      attachments: [],
      actions: [],
      timestamp: new Date(),
      date: "",
      time: "",
      active: false,
      lastModified: "",
    },
  ];
  export = () => Promise.resolve();
  alert = (item: HistoryItem) => Promise.resolve();
  get = (): Promise<History> => Promise.resolve(this);
}
