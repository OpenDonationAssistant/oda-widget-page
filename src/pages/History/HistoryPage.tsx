import { Button, Flex, Spin, Switch, Typography } from "antd";
import classes from "./HistoryPage.module.css";
import AddHistoryItemModal from "./AddHistoryItemModal";
import {
  BorderedIconButton,
  NotBorderedIconButton,
} from "../../components/IconButton/IconButton";
import {
  CloseOverlayButton,
  ModalStateContext,
  Overlay,
  Panel,
  Subtitle,
} from "../../components/Overlay/Overlay";
import { useContext, useEffect, useRef, useState } from "react";
import {
  FilteredHistory,
  History,
  HistoryItem,
  useHistoryStore,
} from "../../stores/history/HistoryStoreV2";
import {
  historyPeriodStart,
  historyQueryFilters,
  type HistoryCustomPeriod,
} from "../../stores/history/HistoryFilters";
import { observer } from "mobx-react-lite";
import { HistoryItemComponent } from "./HistoryItem";
import CloseIcon from "../../icons/CloseIcon";
import { WidgetStoreContext } from "../../stores/WidgetStore";
import { log } from "../../logging";
import { PremoderationProperty } from "../../components/ConfigurationPage/widgetsettings/alerts/PremoderationProperty";
import { produce } from "immer";
import { toJS } from "mobx";
import ConnectedServices from "../../components/ConnectedServices/ConnectedServices";
import ConnectionErrorsPanel from "../../components/ConnectionErrorsPanel/ConnectionErrorsPanel";
import { DefaultNewsStore, NewsStore } from "../../stores/NewsStore";
import Marquee from "react-fast-marquee";
import { useTranslation } from "react-i18next";
import SubActionButton from "../../components/Button/SubActionButton";
import {
  HistoryWidgetSettings,
  HistoryWidgetSettingsContenxt,
} from "./HistoryWidgetSettings";
import { useAuth } from "../../contexts/AuthContext";
import {
  EmoteCacheExport,
  exportEmoteCache,
  importEmoteCache,
} from "../../emoteCacheWorker";
import { useModal } from "../../components/Overlay/UseModal";
import { useRequest } from "ahooks";

const HISTORY_PAGE_PERIOD: HistoryCustomPeriod = {
  amount: 7,
  unit: "day",
};

const GROUPABLE_COMBINATIONS: { event: string; system: string }[] = [
  { event: "follow", system: "Boosty" },
  { event: "follow", system: "Twitch" },
  { event: "follow", system: "Kick" },
  { event: "follow", system: "VKLive" },
  { event: "raid", system: "Twitch" },
  { event: "subscription", system: "Twitch" },
  { event: "subscription", system: "VKLive" },
];

function isGroupable(item: HistoryItem): boolean {
  return GROUPABLE_COMBINATIONS.some(
    (combo) => combo.event === item.event && combo.system === item.system,
  );
}

interface HistoryItemGroup {
  type: "single" | "group";
  items: HistoryItem[];
}

function groupConsecutiveItems(items: HistoryItem[]): HistoryItemGroup[] {
  const groups: HistoryItemGroup[] = [];
  let i = 0;

  while (i < items.length) {
    const currentItem = items[i];

    if (!isGroupable(currentItem)) {
      groups.push({ type: "single", items: [currentItem] });
      i++;
      continue;
    }

    const groupItems: HistoryItem[] = [currentItem];
    let j = i + 1;

    while (j < items.length) {
      const nextItem = items[j];
      if (
        isGroupable(nextItem) &&
        nextItem.event === currentItem.event &&
        nextItem.system === currentItem.system
      ) {
        groupItems.push(nextItem);
        j++;
      } else {
        break;
      }
    }

    groups.push({
      type: groupItems.length > 1 ? "group" : "single",
      items: groupItems,
    });
    i = j;
  }

  return groups;
}

const HistoryItemList = observer(
  ({ today, history }: { today: string; history: History }) => {
    const { t } = useTranslation();
    const settings = new HistoryWidgetSettings();
    settings.set("showRequests", true);
    settings.set("showGoals", true);

    const items = history.items ?? [];

    if (items.length === 0) {
      return (
        <HistoryWidgetSettingsContenxt.Provider value={settings}>
          <Flex justify="center" style={{ padding: "24px 0" }}>
            <Typography.Text type="secondary">
              {t("history-empty")}
            </Typography.Text>
          </Flex>
        </HistoryWidgetSettingsContenxt.Provider>
      );
    }

    const groups = groupConsecutiveItems(items);

    return (
      <HistoryWidgetSettingsContenxt.Provider value={settings}>
        <Flex vertical gap={3}>
          {groups.map((group, groupIndex) => {
            const isFirstItem = groupIndex === 0;
            const firstGroupItem = group.items[0];
            const firstGroupItemDate = firstGroupItem.date;
            const prevGroup = groups[groupIndex - 1];
            const prevGroupFirstItemDate = prevGroup?.items[0]?.date;

            return (
              <div key={`group-${groupIndex}`}>
                {isFirstItem && firstGroupItemDate === today && (
                  <div className={`${classes.historyday}`}>
                    {t("history-today", { date: firstGroupItemDate })}
                  </div>
                )}
                {isFirstItem && firstGroupItemDate !== today && (
                  <div className={`${classes.historyday}`}>
                    {firstGroupItemDate}
                  </div>
                )}
                {!isFirstItem &&
                  firstGroupItemDate !== prevGroupFirstItemDate && (
                    <div className={`${classes.historyday}`}>
                      {firstGroupItemDate}
                    </div>
                  )}
                <HistoryItemComponent groupedItems={group.items} />
              </div>
            );
          })}
        </Flex>
      </HistoryWidgetSettingsContenxt.Provider>
    );
  },
);

const NewsLineComponent = observer(({}) => {
  const { t } = useTranslation();
  const { accessToken } = useAuth();
  const [newsStore] = useState<NewsStore>(
    () => new DefaultNewsStore(accessToken ?? ""),
  );
  return (
    <>
      {newsStore.news && newsStore.news.length > 0 && (
        <Flex className={`${classes.newscontainer}`} align="center">
          <div className={`${classes.newsprefix}`}>
            {t("history-news-badge")}
          </div>
          <Marquee
            className={`${classes.newsline}`}
            style={{ marginRight: "36px" }}
          >
            {newsStore.news.at(newsStore.news.length - 1)?.title}
          </Marquee>
          <NotBorderedIconButton
            onClick={() => {
              window.open("https://oda.digital/news/", undefined, "popup=true");
            }}
          >
            <span className={`material-symbols-sharp ${classes.openicon}`}>
              open_in_new
            </span>
          </NotBorderedIconButton>
          <NotBorderedIconButton onClick={() => newsStore.markAsRead()}>
            <CloseIcon color="var(--oda-color-950)" />
          </NotBorderedIconButton>
        </Flex>
      )}
    </>
  );
});

const SwitchComponent = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (update: any) => void;
}) => {
  const { t } = useTranslation();

  return (
    <Flex justify="space-between" align="center" gap={21}>
      <div className={`${classes.switchlabel}`}>{t(label)}</div>
      <Switch value={value} onChange={onChange} />
    </Flex>
  );
};

export const HistoryComponent = observer(
  ({
    today,
    history,
    showHeader,
    onExport,
  }: {
    today: string;
    history: FilteredHistory;
    showHeader: boolean;
    onExport?: () => void;
  }) => {
    const { modalState } = useModal();
    const { t } = useTranslation();

    const emoteImportInputRef = useRef<HTMLInputElement>(null);
    const handleExportEmotes = async () => {
      try {
        const data = await exportEmoteCache();
        if (!data) return;
        const blob = new Blob([JSON.stringify(data)], {
          type: "application/json",
        });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "emote-cache.json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      } catch (error) {
        log.error(error, "Failed to export emote cache");
      }
    };
    const handleImportEmotes = async (file: File) => {
      try {
        const text = await file.text();
        const data = JSON.parse(text) as EmoteCacheExport;
        if (!Array.isArray(data.entries)) {
          throw new Error("Invalid emote cache file");
        }
        await importEmoteCache(data);
      } catch (error) {
        log.error(error, "Failed to import emote cache");
      }
    };

    const widgetStore = useContext(WidgetStoreContext);
    const [premoderation, setPremoderation] = useState<boolean>(() => false);
    useEffect(() => {
      const alerts = widgetStore.search({ type: "payment-alerts" });
      if (!alerts) {
        setPremoderation(false);
        return;
      }
      log.debug({ alerts: alerts }, "setting premoderation to true as default");
      setPremoderation(true);
      alerts.forEach((alert) => {
        const property = alert.config.get(
          "premoderation",
        ) as PremoderationProperty;
        if (!property) {
          log.debug("set premoderation false because of missing property");
          setPremoderation(false);
          return;
        }
        log.debug(
          { enabled: property.value.enabled },
          "checking value of premoderation property",
        );
        if (!property.value.enabled) {
          log.debug("set premoderation false because of property value");
          setPremoderation(false);
          return;
        }
      });
    }, [widgetStore.list]);

    return (
      <ModalStateContext.Provider value={modalState}>
        <Overlay>
          <Panel>
            <Flex justify="space-between" className="full-width">
              <div className={`${classes.title}`}>
                {t("history-display-settings")}
              </div>
              <CloseOverlayButton />
            </Flex>
            <Subtitle>{t("history-display-settings-description")}</Subtitle>
            <div className={`${classes.filters}`}>
              <Flex className={`${classes.filterpanel}`} vertical>
                <div className={`${classes.filtersection}`}>
                  {t("history-group-donations")}
                </div>
                <div className={`${classes.filterlist}`}>
                  <SwitchComponent
                    value={history.flags.showODA}
                    label="ODA"
                    onChange={(update) => {
                      history.setFlag("showODA", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showDonationAlerts}
                    label="DonationAlerts"
                    onChange={(update) =>
                      history.setFlag("showDonationAlerts", update)
                    }
                  />
                  <SwitchComponent
                    value={history.flags.showDonatePay}
                    label="DonatePay.ru"
                    onChange={(update) =>
                      history.setFlag("showDonatePay", update)
                    }
                  />
                  <SwitchComponent
                    value={history.flags.showDonatePayEu}
                    label="DonatePay.eu"
                    onChange={(update) =>
                      history.setFlag("showDonatePayEu", update)
                    }
                  />
                  <SwitchComponent
                    value={history.flags.showDonateX}
                    label="DonateX"
                    onChange={(update) =>
                      history.setFlag("showDonateX", update)
                    }
                  />
                  <SwitchComponent
                    value={history.flags.showTribute}
                    label="Tribute"
                    onChange={(update) =>
                      history.setFlag("showTribute", update)
                    }
                  />
                </div>
              </Flex>
              <Flex className={`${classes.filterpanel}`} vertical>
                <div className={`${classes.filtersection}`}>Boosty</div>
                <div className={`${classes.filterlist}`}>
                  <SwitchComponent
                    value={history.flags.showBoostySubs}
                    label="history-toggle-boosty-subs"
                    onChange={(update) => {
                      history.setFlag("showBoostySubs", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showBoostyFollows}
                    label="history-toggle-boosty-follows"
                    onChange={(update) => {
                      history.setFlag("showBoostyFollows", update);
                    }}
                  />
                </div>
              </Flex>
              <Flex className={`${classes.filterpanel}`} vertical>
                <div className={`${classes.filtersection}`}>Meme Alerts</div>
                <div className={`${classes.filterlist}`}>
                  <SwitchComponent
                    value={history.flags.showMemeAlertsCoins}
                    label="history-toggle-meme-alerts-purchases"
                    onChange={(update) => {
                      history.setFlag("showMemeAlertsCoins", update);
                    }}
                  />
                </div>
              </Flex>
              <Flex className={`${classes.filterpanel}`} vertical>
                <div className={`${classes.filtersection}`}>Twitch</div>
                <div className={`${classes.filterlist}`}>
                  <SwitchComponent
                    value={history.flags.showTwitchFollows}
                    label="history-toggle-twitch-followers"
                    onChange={(update) => {
                      history.setFlag("showTwitchFollows", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showTwitchRaids}
                    label="history-toggle-twitch-raids"
                    onChange={(update) => {
                      history.setFlag("showTwitchRaids", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showTwitchCheers}
                    label="history-toggle-twitch-cheers"
                    onChange={(update) => {
                      history.setFlag("showTwitchCheers", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showTwitchSubs}
                    label="history-toggle-twitch-subs"
                    onChange={(update) => {
                      history.setFlag("showTwitchSubs", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showTwitchSubGifts}
                    label="history-toggle-twitch-sub-gifts"
                    onChange={(update) => {
                      history.setFlag("showTwitchSubGifts", update);
                    }}
                  />
                </div>
              </Flex>
              <Flex className={`${classes.filterpanel}`} vertical>
                <div className={`${classes.filtersection}`}>Kick</div>
                <div className={`${classes.filterlist}`}>
                  <SwitchComponent
                    value={history.flags.showKickFollows}
                    label="history-toggle-kick-follows"
                    onChange={(update) => {
                      history.setFlag("showKickFollows", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showKickGifts}
                    label="history-toggle-kick-gifts"
                    onChange={(update) => {
                      history.setFlag("showKickGifts", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showKickSubs}
                    label="history-toggle-kick-subs"
                    onChange={(update) => {
                      history.setFlag("showKickSubs", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showKickSubGifts}
                    label="history-toggle-kick-sub-gifts"
                    onChange={(update) => {
                      history.setFlag("showKickSubGifts", update);
                    }}
                  />
                </div>
              </Flex>
              <Flex className={`${classes.filterpanel}`} vertical>
                <div className={`${classes.filtersection}`}>VK Live</div>
                <div className={`${classes.filterlist}`}>
                  <SwitchComponent
                    value={history.flags.showVKLiveFollows}
                    label="history-toggle-vklive-follows"
                    onChange={(update) => {
                      history.setFlag("showVKLiveFollows", update);
                    }}
                  />
                  <SwitchComponent
                    value={history.flags.showVKLiveSubs}
                    label="history-toggle-vklive-subs"
                    onChange={(update) => {
                      history.setFlag("showVKLiveSubs", update);
                    }}
                  />
                </div>
              </Flex>
            </div>
          </Panel>
        </Overlay>
        <Flex justify="space-between" align="center" gap={12} wrap>
          {showHeader && (
            <h1 className={`${classes.header}`}>{t("menu-history")}</h1>
          )}
          {!showHeader && <ConnectedServices />}
          <Flex gap={3} className={`${classes.headerbuttons}`}>
            {!showHeader &&
              widgetStore.search({
                type: "chat",
              }).length > 0 && (
                <>
                  <BorderedIconButton onClick={handleExportEmotes}>
                    <span
                      className={`material-symbols-sharp ${classes.iconbutton}`}
                    >
                      archive
                    </span>
                  </BorderedIconButton>
                  <input
                    ref={emoteImportInputRef}
                    type="file"
                    accept="application/json"
                    style={{ display: "none" }}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) {
                        handleImportEmotes(file);
                      }
                      event.target.value = "";
                    }}
                  />
                  <BorderedIconButton
                    onClick={() => emoteImportInputRef.current?.click()}
                  >
                    <span
                      className={`material-symbols-sharp ${classes.iconbutton}`}
                    >
                      restore_from_trash
                    </span>
                  </BorderedIconButton>
                </>
              )}
            {!showHeader &&
              widgetStore.list.filter(
                (widget) => widget.type === "payment-alerts",
              ).length > 0 && (
                <Flex
                  align="center"
                  justify="center"
                  gap={6}
                  className={`${classes.premoderationbutton}`}
                >
                  <Flex align="center">
                    <span
                      className={`material-symbols-sharp ${classes.iconbutton}`}
                    >
                      local_police
                    </span>
                    <div className={`${classes.moderationlabel}`}>
                      {t("history-premoderation")}
                    </div>
                  </Flex>
                  <Switch
                    value={premoderation}
                    onChange={(update) => {
                      widgetStore
                        .search({ type: "payment-alerts" })
                        .forEach((widget) => {
                          const property = widget.config.get(
                            "premoderation",
                          ) as PremoderationProperty | undefined;
                          if (!property) {
                            return;
                          }
                          property.value = produce(
                            toJS(property.value),
                            (draft) => {
                              draft.enabled = update;
                            },
                          );
                          widget.save().then(() => setPremoderation(update));
                        });
                    }}
                  />
                </Flex>
              )}
            <AddHistoryItemModal compact={!showHeader} />
            {showHeader && onExport && (
              <SubActionButton
                onClick={onExport}
                icon={
                  <span className={`material-symbols-sharp`}>download</span>
                }
              >
                {t("button-export")}
              </SubActionButton>
            )}
            <BorderedIconButton
              onClick={() => {
                modalState.show = true;
              }}
            >
              <span className={`material-symbols-sharp ${classes.iconbutton}`}>
                tune
              </span>
            </BorderedIconButton>
          </Flex>
        </Flex>
        {!showHeader && <ConnectionErrorsPanel />}
        {!showHeader && <NewsLineComponent />}
        <HistoryItemList today={today} history={history} />
      </ModalStateContext.Provider>
    );
  },
);

export const HistoryPage = observer(({}) => {
  const { t } = useTranslation();
  const { store } = useHistoryStore();

  const { data, loading, error, refresh } = useRequest(() =>
    store
      .get({ period: HISTORY_PAGE_PERIOD, amount: 50 })
      .then((history) => new FilteredHistory("history-page", history)),
  );

  const handleExport = async () => {
    if (!data) {
      return;
    }
    const { events, systems } = historyQueryFilters(data.flags);
    const after = historyPeriodStart(
      data.flags.period,
      data.flags.customPeriod,
    );
    try {
      await store.export({
        after: after?.toISOString(),
        events,
        systems,
      });
    } catch (error) {
      log.error(error, "failed to export history");
    }
  };

  if (data) {
    return (
      <HistoryComponent
        today={store.today}
        history={data}
        showHeader={true}
        onExport={handleExport}
      />
    );
  }
  if (error) {
    return (
      <Flex
        vertical
        align="center"
        justify="center"
        gap={12}
        style={{ minHeight: 240 }}
      >
        <Typography.Text type="danger">
          {t("history-load-error")}
        </Typography.Text>
        <Button onClick={refresh}>{t("common-retry")}</Button>
      </Flex>
    );
  }
  if (loading) {
    return (
      <Flex justify="center" align="center" style={{ minHeight: 240 }}>
        <Spin size="large" />
      </Flex>
    );
  }
  return null;
});
