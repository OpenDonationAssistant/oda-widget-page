import WidgetWrapper from "../../WidgetWrapper";
import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";
import { Widget } from "../../types/Widget";
import { DonatersTopList } from "./DonatersTopList";
import { DonatersTopListWidgetSettings } from "../../components/ConfigurationPage/widgetsettings/DonatersTopListWidgetSettings";
import { DonatersListStore } from "./DonatersListStore";
import {
  AllHistory,
  FilteredHistory,
  historyPeriodStart,
  useHistoryStore,
} from "../../stores/history";
import { useMemo, useState } from "react";
import { useRequest } from "ahooks";

export default function DonatersTopListPage() {
  const { widgetId, settings } = useLoaderData() as WidgetData;

  const [widgetSettings] = useState<DonatersTopListWidgetSettings>(
    () => Widget.configFromJson(settings) as DonatersTopListWidgetSettings,
  );
  const { store: historyStore } = useHistoryStore();
  const filters = widgetSettings.historyFilters.value;

  const { data } = useRequest(() => {
    const after = historyPeriodStart(filters.period, filters.customPeriod);
    return historyStore.get({ period: after ?? new Date(0) });
  });

  const [emptyHistory] = useState(() => new AllHistory([]));
  const history = useMemo(
    () => new FilteredHistory(widgetId, data ?? emptyHistory, filters),
    [widgetId, data, emptyHistory, filters],
  );
  const topListStore = useMemo(() => new DonatersListStore(history), [history]);

  return (
    <WidgetWrapper>
      <DonatersTopList
        settings={widgetSettings}
        topListStore={topListStore}
        history={history}
      />
    </WidgetWrapper>
  );
}
