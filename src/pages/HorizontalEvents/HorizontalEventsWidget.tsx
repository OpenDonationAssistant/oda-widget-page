import { HorizontalEventsWidgetSettings } from "./HorizontalEventsWidgetSettings";
import Marquee from "react-fast-marquee";
import { Flex } from "antd";
import { observer } from "mobx-react-lite";
import { History, matchesHistoryFilters } from "../../stores/history";
import { TextRenderer } from "../../components/Renderer/TextRenderer";
import { useTranslation } from "react-i18next";

export const HorizontalEventsWidget = observer(
  ({
    settings,
    history,
  }: {
    settings: HorizontalEventsWidgetSettings;
    history: History;
  }) => {
    const { t } = useTranslation();
    const now = new Date();
    const filters = settings.historyFilters.value;
    const events = history.items.filter((it) =>
      matchesHistoryFilters(it, filters, now),
    );

    return (
      <Flex
        style={{
          ...settings.lineBorder.calcCss(),
          ...settings.lineBackgroundColor.calcCss(),
          ...settings.linePadding.calcCss(),
          ...settings.lineRounding.calcCss(),
        }}
      >
        {settings.showHeader.value && (
          <div
            style={{
              ...settings.headerBackgroundColor.calcCss(),
              ...settings.headerPadding.calcCss(),
              ...settings.headerBorder.calcCss(),
              ...settings.headerRounding.calcCss(),
              ...{ flexGrow: "1" },
            }}
          >
            <TextRenderer
              text={settings.headerText.value}
              font={settings.headerFont}
            />
          </div>
        )}
        <Marquee speed={settings.speed.value}>
          {events.map((it) => (
            <Flex
              key={it.id}
              style={{
                ...settings.eventsBorder.calcCss(),
                ...settings.eventsBackgroundColor.calcCss(),
                ...settings.eventsPadding.calcCss(),
                ...settings.eventsRounding.calcCss(),
                ...{ marginRight: `${settings.eventGap.value}px` },
                ...{ gap: `12px` },
              }}
            >
              <TextRenderer
                text={it.nickname ?? t("common-anonymous")}
                font={settings.eventsNicknameFont}
              />{" "}
              {settings.showAmount.value && (
                <TextRenderer
                  text={`- ${it.amount?.major}RUB`}
                  font={settings.eventsAmountFont}
                />
              )}
              {settings.showMessage.value && (
                <TextRenderer
                  text={it.message ? ` - ${it.message}` : ""}
                  font={settings.eventsMessageFont}
                />
              )}
            </Flex>
          ))}
        </Marquee>
      </Flex>
    );
  },
);
