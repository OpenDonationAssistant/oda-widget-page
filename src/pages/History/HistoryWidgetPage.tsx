import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";
import WidgetWrapper from "../../WidgetWrapper";
import { HistoryComponent } from "./HistoryPage";
import { useState } from "react";
import {
  FilteredHistory,
  useHistoryStore,
  type HistoryCustomPeriod,
} from "../../stores/history";
import {
  DefaultWidgetStore,
  WidgetStore,
  WidgetStoreContext,
} from "../../stores/WidgetStore";
import { Widget } from "../../types/Widget";
import {
  HistoryWidgetSettings,
  HistoryWidgetSettingsContenxt,
} from "./HistoryWidgetSettings";
import { Button, Flex, Spin, Typography } from "antd";
import { useRequest } from "ahooks";
import { useTranslation } from "react-i18next";

const HISTORY_WIDGET_PERIOD: HistoryCustomPeriod = {
  amount: 7,
  unit: "day",
};

export default function HistoryWidgetPage() {
  const { t } = useTranslation();
  const { widgetId, settings } = useLoaderData() as WidgetData;
  const { store } = useHistoryStore();

  const widgetSettings = Widget.configFromJson(
    settings,
  ) as HistoryWidgetSettings;

  const { data, loading, error, refresh } = useRequest(() =>
    store
      .get({ period: HISTORY_WIDGET_PERIOD })
      .then(
        (history) =>
          new FilteredHistory(widgetId, history, {
            customPeriod: HISTORY_WIDGET_PERIOD,
          }),
      ),
  );

  const [widgetStore] = useState<WidgetStore>(() => new DefaultWidgetStore());

  return (
    <WidgetWrapper>
      <style
        dangerouslySetInnerHTML={{
          __html: `#root {overflow: auto; background-color: var(--oda-color-100);}`,
        }}
      />
      <style
        dangerouslySetInnerHTML={{
          __html: `@media(min-width: 450px){#root {padding: 12px 15px;}`,
        }}
      />
      <style
        dangerouslySetInnerHTML={{
          __html: `@media(max-width: 450px){#root {padding: 6px 3px;}`,
        }}
      />
      <WidgetStoreContext.Provider value={widgetStore}>
        <HistoryWidgetSettingsContenxt.Provider value={widgetSettings}>
          {data && (
            <HistoryComponent
              today={store.today}
              history={data}
              showHeader={false}
            />
          )}
          {!data && error && (
            <Flex
              vertical
              align="center"
              justify="center"
              gap={8}
              style={{ minHeight: 120 }}
            >
              <Typography.Text type="danger">
                {t("history-load-error")}
              </Typography.Text>
              <Button size="small" onClick={refresh}>
                {t("common-retry")}
              </Button>
            </Flex>
          )}
          {!data && !error && loading && (
            <Flex justify="center" align="center" style={{ minHeight: 120 }}>
              <Spin size="large" />
            </Flex>
          )}
        </HistoryWidgetSettingsContenxt.Provider>
      </WidgetStoreContext.Provider>
    </WidgetWrapper>
  );
}
