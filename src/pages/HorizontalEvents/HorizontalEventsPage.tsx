import WidgetWrapper from "../../WidgetWrapper";
import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";
import { Widget } from "../../types/Widget";
import { HorizontalEventsWidget } from "./HorizontalEventsWidget";
import { HorizontalEventsWidgetSettings } from "./HorizontalEventsWidgetSettings";
import { AllHistory, useHistoryStore } from "../../stores/history";
import { useState } from "react";
import { useRequest } from "ahooks";

export default function HorizontalEventsPage() {
  const { settings } = useLoaderData() as WidgetData;

  const [widgetSettings] = useState<HorizontalEventsWidgetSettings>(
    () => Widget.configFromJson(settings) as HorizontalEventsWidgetSettings,
  );

  const { store } = useHistoryStore();

  const { data } = useRequest(() => {
    const filters = widgetSettings.historyFilters.value;
    const period =
      (filters.period ? filters.period : filters.customPeriod) ?? "week";
    return store.get({ period: period });
  });

  const [emptyHistory] = useState(() => new AllHistory([]));

  return (
    <WidgetWrapper>
      <HorizontalEventsWidget
        settings={widgetSettings}
        history={data ?? emptyHistory}
      />
    </WidgetWrapper>
  );
}
