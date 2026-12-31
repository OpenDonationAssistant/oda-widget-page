import { useContext, useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
  linkDiscord,
  linkDonationAlerts,
  linkKick,
  linkTwitch,
  linkVKlive,
} from "@opendonationassistant/recipient-service";
import { useAuth } from "../../contexts/AuthContext";
import { WidgetConfiguration } from "./WidgetConfiguration";
import { useNavigate } from "react-router";
import { WidgetStoreContext } from "../../stores/WidgetStore";
import { observer } from "mobx-react-lite";
import { Flex } from "antd";
import {
  DragDropContext,
  Draggable,
  Droppable,
  DropResult,
} from "react-beautiful-dnd";
import classes from "./ConfigurationPage.module.css";
import AddIcon from "../../icons/AddIcon";
import { NotBorderedIconButton } from "../IconButton/IconButton";
import LinesIcon from "../../icons/LinesIcon";
import CardsIcon from "../../icons/CardsIcon";
import { CardButton, CardList } from "../Cards/CardsComponent";
import {
  Dialog,
  ModalState,
  ModalStateContext,
  Overlay,
  Title,
} from "../Overlay/Overlay";
import PrimaryButton from "../Button/PrimaryButton";
import { AddListItemButton, List } from "../List/List";
import {
  DefaultPresetStore,
  PresetStore,
  PresetStoreContext,
} from "../../stores/PresetStore";
import { Wizard, WizardConfigurationStore } from "../Wizard/WizardComponent";
import {
  AddWidgetWizardStoreContext,
  SelectPresetComponent,
  SelectWidgetComponent,
} from "./AddWidgetWizard";
import { reaction } from "mobx";
import { log } from "../../logging";
import SubActionButton from "../Button/SubActionButton";

const Widgets = observer(({ asCards }: { asCards: boolean }) => {
  const { t } = useTranslation();
  const widgetStore = useContext(WidgetStoreContext);
  const presetStore = useContext(PresetStoreContext);
  const [selection, setSelection] = useState<string>("");
  const wizardStore = useContext(AddWidgetWizardStoreContext);
  const [wizardConfiguration] = useState<WizardConfigurationStore>(
    () =>
      new WizardConfigurationStore({
        steps: [
          {
            title: <Trans i18nKey="button-addwidget" />,
            subtitle: "",
            content: <SelectWidgetComponent />,
            handler: () => {
              return Promise.resolve(true);
            },
          },
          {
            title: <Trans i18nKey="wizard-select-preset-title" />,
            subtitle: "",
            content: <SelectPresetComponent />,
            condition: async () => {
              const presets = await presetStore.for(wizardStore.type);
              return presets.length > 0;
            },
            handler: () => {
              if (!wizardStore.preset || !wizardStore.type) {
                log.debug(
                  { preset: wizardStore.preset, type: wizardStore.type },
                  "no preset selected",
                );
                return Promise.resolve(false);
              }
              return Promise.resolve(true);
            },
          },
        ],
        dynamicStepAmount: true,
        reset: () => {
          wizardStore.reset();
        },
        finish: () => {
          if (!wizardStore.type) {
            return Promise.resolve();
          }
          return widgetStore.addWidget(wizardStore.type).then((widget) => {
            if (!widget) {
              return;
            }
            log.debug(
              { preset: wizardStore.preset, type: widget.type },
              "applying preset to created widget",
            );
            return wizardStore.preset
              ?.applyTo(widget.config, widget.type)
              .then(() => widget.save())
              .then(() => {
                setSelection(widget.id);
              });
          });
        },
      }),
  );

  useEffect(() => {
    reaction(
      () => wizardStore.type,
      () => {
        wizardConfiguration.canContinue = !!wizardStore.type;
      },
    );
  }, [wizardStore, wizardConfiguration]);

  useEffect(() => {
    reaction(
      () => wizardStore.preset,
      () => {
        wizardConfiguration.canContinue = !!wizardStore.preset;
      },
    );
  }, [wizardStore, wizardConfiguration]);

  useEffect(() => {
    reaction(
      () => wizardConfiguration.index,
      () => {
        wizardConfiguration.canContinue = false;
      },
    );
  }, [wizardStore, wizardConfiguration]);

  return (
    <>
      <Wizard configurationStore={wizardConfiguration} />
      {!asCards && (
        <List>
          {widgetStore.list.map((data, index) => (
            <Draggable key={data.id} draggableId={data.id} index={index}>
              {(draggable) => (
                <div
                  className={`${classes.widgetdraggablecontainer}`}
                  ref={draggable.innerRef}
                  {...draggable.draggableProps}
                  {...draggable.dragHandleProps}
                >
                  <WidgetConfiguration
                    widget={data}
                    asCards={asCards}
                    open={data.id === selection}
                  />
                </div>
              )}
            </Draggable>
          ))}
          <AddListItemButton
            onClick={() => {
              wizardConfiguration.next();
            }}
            label="button-addwidget"
          />
        </List>
      )}
      {asCards && (
        <CardList>
          {widgetStore.list.map((data) => (
            <WidgetConfiguration
              key={data.id}
              widget={data}
              asCards={asCards}
              open={data.id === selection}
            />
          ))}
          <CardButton onClick={() => wizardConfiguration.next()}>
            <AddIcon color="var(--oda-primary-color)" />
            <div>{t("button-addwidget")}</div>
          </CardButton>
        </CardList>
      )}
    </>
  );
});

const WidgetList = observer(({ asCards }: { asCards: boolean }) => {
  const widgetStore = useContext(WidgetStoreContext);

  function onDragEnd(result: DropResult) {
    if (!result.destination) {
      return;
    }
    const { destination, source } = result;
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }
    widgetStore.moveWidget(source.index, destination.index);
  }

  return widgetStore?.list ? (
    <div className={`${classes.widgetlist}`}>
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="widgetlist">
          {(provided) => (
            <div id="widgetlistholder" ref={provided.innerRef}>
              <div {...provided.droppableProps}>
                <Widgets asCards={asCards} />
              </div>
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  ) : (
    <></>
  );
});

export default function ConfigurationPage() {
  const { t } = useTranslation();
  const [asCards, setAsCards] = useState<boolean>(() => {
    const value = localStorage.getItem("asCards");
    if (value === null || value === undefined) {
      return false;
    }
    return JSON.parse(value);
  });
  const parentModalState = useContext(ModalStateContext);
  const [state] = useState<ModalState>(() => new ModalState(parentModalState));
  const navigate = useNavigate();
  const [presetStore] = useState<PresetStore>(() => new DefaultPresetStore());
  const { accessToken } = useAuth();

  const code = localStorage.getItem("code");
  const authState = localStorage.getItem("state");

  if (code) {
    console.log({ code, authState }, "code and state");
    localStorage.removeItem("code");
    if (authState) {
      localStorage.removeItem("state");
      const platform = localStorage.getItem(authState);
      localStorage.removeItem(authState);
      if (platform === "twitch" && code) {
        linkTwitch({
          body: { authorizationCode: code },
          baseURL: process.env.REACT_APP_RECIPIENT_API_ENDPOINT,
          headers: { Authorization: `Bearer ${accessToken}` },
          throwOnError: true,
        });
      }
      if (platform === "vklive" && code) {
        linkVKlive({
          body: { authorizationCode: code },
          baseURL: process.env.REACT_APP_HISTORY_API_ENDPOINT,
          headers: { Authorization: `Bearer ${accessToken}` },
          throwOnError: true,
        }).then(() => {
          state.show = true;
        });
      }
      if (platform === "discord" && code) {
        linkDiscord({
          body: { authorizationCode: code },
          baseURL: process.env.REACT_APP_RECIPIENT_API_ENDPOINT,
          headers: { Authorization: `Bearer ${accessToken}` },
          throwOnError: true,
        }).then(() => {
          state.show = true;
        });
      }
      if (platform === "kick" && code) {
        const code_challenge = localStorage.getItem("code_challenge");
        if (code_challenge) {
          linkKick({
            body: {
              authorizationCode: code,
              codeVerifier: code_challenge,
            },
            baseURL: process.env.REACT_APP_RECIPIENT_API_ENDPOINT,
            headers: { Authorization: `Bearer ${accessToken}` },
            throwOnError: true,
          }).then(() => {
            state.show = true;
          });
        }
      }
    } else {
      linkDonationAlerts({
        body: { authorizationCode: code },
        baseURL: process.env.REACT_APP_HISTORY_API_ENDPOINT,
        headers: { Authorization: `Bearer ${accessToken}` },
        throwOnError: true,
      }).then((response) => {
        state.show = true;
      });
    }
  }

  return (
    <PresetStoreContext.Provider value={presetStore}>
      <ModalStateContext.Provider value={state}>
        <Overlay>
          <Dialog>
            <Title>{t("widget-connected-title")}</Title>
            <div style={{ height: "200px" }}></div>
            <Flex className="full-width" justify="flex-end">
              <PrimaryButton
                onClick={() => {
                  navigate(0);
                }}
              >
                {t("button-ok")}
              </PrimaryButton>
            </Flex>
          </Dialog>
        </Overlay>
      </ModalStateContext.Provider>
      <Flex align="center" gap={21}>
        <h1 className={`${classes.header}`}>{t("menu-widgets")}</h1>
        <Flex align="center" gap={9} style={{ marginBottom: "6px" }}>
          <SubActionButton
            icon={<LinesIcon />}
            onClick={() => {
              setAsCards(false);
              localStorage.setItem("asCards", JSON.stringify(false));
            }}
          >
            Списком
          </SubActionButton>
          <SubActionButton
            icon={<CardsIcon />}
            onClick={() => {
              setAsCards(true);
              localStorage.setItem("asCards", JSON.stringify(true));
            }}
          >
            Карточками
          </SubActionButton>
        </Flex>
      </Flex>
      <WidgetList asCards={asCards} />
    </PresetStoreContext.Provider>
  );
}
