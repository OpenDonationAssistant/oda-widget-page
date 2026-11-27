import WidgetWrapper from "../../WidgetWrapper";
import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";
import { Widget } from "../../types/Widget";
import { DonatersTopList } from "./DonatersTopList";
import { DonatersTopListWidgetSettings } from "../../components/ConfigurationPage/widgetsettings/DonatersTopListWidgetSettings";
import { DonatersListStore } from "./DonatersListStore";
import {
  AllHistory,
  DONATION_ONLY_FLAGS,
  FilteredHistory,
  useHistoryStore,
} from "../../stores/history";
import { useState } from "react";
import { useRequest } from "ahooks";

export default function DonatersTopListPage() {
  const { widgetId, recipientId, settings, conf } =
    useLoaderData() as WidgetData;

  const widgetSettings = Widget.configFromJson(
    settings,
  ) as DonatersTopListWidgetSettings;
  const { store: historyStore } = useHistoryStore();

  const store = new DonatersListStore(
    widgetId,
    recipientId,
    widgetSettings.period,
    widgetSettings.type,
    conf.topic.donaterstoplist,
  );

  const [emptyHistory] = useState(() => new AllHistory([]));
  const { data } = useRequest(async () => {
    return widgetSettings.type === "Last"
      ? historyStore
          .get({ period: widgetSettings.period })
          .then(
            (history) =>
              new FilteredHistory(widgetId, history, {
                ...DONATION_ONLY_FLAGS,
                period: widgetSettings.period,
              }),
          )
      : emptyHistory;
  });

  return (
    <WidgetWrapper>
      <DonatersTopList
        settings={widgetSettings}
        topListStore={store}
        history={data ?? emptyHistory}
      />
    </WidgetWrapper>
  );
}
