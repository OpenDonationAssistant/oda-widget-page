import WidgetWrapper from "../../WidgetWrapper";
import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";
import { Widget } from "../../types/Widget";
import { HorizontalEventsWidget } from "./HorizontalEventsWidget";
import { HorizontalEventsWidgetSettings } from "./HorizontalEventsWidgetSettings";
import {
  AllHistory,
  historyPeriodStart,
  useHistoryStore,
} from "../../stores/history";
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
    // Use the same sliding window as `matchesHistoryFilters` in the widget:
    // a calendar start (`asDate`) used to fetch fewer rows than the display
    // filter expected, dropping events at the beginning of day/week/month.
    const after = historyPeriodStart(filters.period, filters.customPeriod);
    return store.get({ period: after ?? new Date(0) });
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
