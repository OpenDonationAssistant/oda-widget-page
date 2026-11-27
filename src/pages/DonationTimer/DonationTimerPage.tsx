import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";
import { DonationTimer } from "./DonationTimer";
import WidgetWrapper from "../../WidgetWrapper";
import { Widget } from "../../types/Widget";
import { DonationTimerWidgetSettings } from "../../components/ConfigurationPage/widgetsettings/DonationTimerWidgetSettings";
import {
  AllHistory,
  DONATION_ONLY_FLAGS,
  FilteredHistory,
  useHistoryStore,
} from "../../stores/history";
import { useState } from "react";
import { useRequest } from "ahooks";

export default function DonationTimerPage() {
  const { widgetId, settings } = useLoaderData() as WidgetData;

  const widgetSettings = Widget.configFromJson(
    settings,
  ) as DonationTimerWidgetSettings;
  const { store } = useHistoryStore();

  const { data } = useRequest(() =>
    store
      .get({ period: { unit: "day", amount: 7}})
      .then(
        (history) =>
          new FilteredHistory(widgetId, history, DONATION_ONLY_FLAGS),
      ),
  );

  const [emptyHistory] = useState(() => new AllHistory([]));

  return (
    <WidgetWrapper>
      <DonationTimer settings={widgetSettings} history={data ?? emptyHistory} />
    </WidgetWrapper>
  );
}
