import { useContext, useEffect, useState } from "react";
import { Flex, Input, Switch } from "antd";
import { useTranslation } from "react-i18next";
import { observer } from "mobx-react-lite";
import InputNumber from "../../../components/ConfigurationPage/components/InputNumber";
import PrimaryButton from "../../../components/Button/PrimaryButton";
import UtilityButton from "../../../components/Button/UtilityButton";
import {
  BorderedIconButton,
  NotBorderedIconButton,
} from "../../../components/IconButton/IconButton";
import CloseIcon from "../../../icons/CloseIcon";
import CopyIcon from "../../../icons/CopyIcon";
import {
  AddListItemButton,
  CollapsibleListItem,
  List,
} from "../../../components/List/List";
import { EditableString } from "../../../components/RenamableLabel/EditableString";
import { Loading } from "../../../components/Loading/Loading";
import {
  ModalStateContext,
  Overlay,
  Warning,
} from "../../../components/Overlay/Overlay";
import { ErrorStoreContext } from "../../../stores/ErrorStore";
import { useActionsStore } from "../../../stores/ActionsStore";
import classes from "./ActionsSection.module.css";
import { type ActionControllerApiActionDto as CustomAction } from "@opendonationassistant/actions-service";
import Panel from "../../../components/Panel/Panel";
import { useModal } from "../../../components/Overlay/UseModal";

interface DeleteTarget {
  ids: string[];
  group?: string;
  name?: string;
}

function uniqueCategory(base: string, existing: string[]): string {
  if (!existing.includes(base)) {
    return base;
  }
  let index = 2;
  while (existing.includes(`${base} ${index}`)) {
    index++;
  }
  return `${base} ${index}`;
}

function ActionsSection() {
  const { t } = useTranslation();
  const errorStore = useContext(ErrorStoreContext);
  const { modalState } = useModal();

  const { store: actionsStore } = useActionsStore();
  const [pendingDelete, setPendingDelete] = useState<DeleteTarget | null>(null);

  const groups = actionsStore.groups;
  const loaded = actionsStore.loaded;
  const busy = actionsStore.loading || actionsStore.saving;
  const hasChanges = actionsStore.hasChanges;

  useEffect(() => {
    if (actionsStore.error) {
      errorStore.setError(t("payment-page-actions-load-error"));
    }
  }, [actionsStore.error]);

  function addAction(category: string) {
    actionsStore.addAction(t("payment-page-actions-default-name"), category);
  }

  function addGroup() {
    if (busy || !loaded) {
      return;
    }
    const existing = actionsStore.actions.map((action) => action.category);
    const category = uniqueCategory(
      t("payment-page-actions-default-group"),
      existing,
    );
    actionsStore.addAction(t("payment-page-actions-default-name"), category);
  }

  function copyGroup(category: string) {
    if (!actionsStore.actions.some((action) => action.category === category)) {
      return;
    }
    const existing = actionsStore.actions.map((action) => action.category);
    const target = uniqueCategory(
      `${category} ${t("payment-page-actions-copy-suffix")}`,
      existing,
    );
    actionsStore.copyGroup(category, target);
  }

  function renameGroup(category: string, nextCategory: string) {
    actionsStore.renameGroup(category, nextCategory);
  }

  function toggle(action: CustomAction, enabled: boolean) {
    actionsStore.setEnabled(action.id, enabled);
  }

  function askDelete(target: DeleteTarget) {
    setPendingDelete(target);
    modalState.show = true;
  }

  function confirmDelete() {
    if (!pendingDelete) {
      return;
    }
    const ids = pendingDelete.ids;
    modalState.show = false;
    setPendingDelete(null);
    actionsStore.removeActions(ids);
  }

  async function load() {
    if (busy) {
      return;
    }
    try {
      await actionsStore.reload();
    } catch {
      // The store exposes load failures through its `error` getter.
    }
  }

  async function save() {
    if (actionsStore.saving) {
      return;
    }
    try {
      await actionsStore.save();
    } catch {
      if (!actionsStore.error) {
        errorStore.setError(t("payment-page-actions-save-error"));
      }
    }
  }

  return (
    <>
      <ModalStateContext.Provider value={modalState}>
        <Overlay>
          {pendingDelete && (
            <Warning
              action={confirmDelete}
              onCancel={() => setPendingDelete(null)}
            >
              {pendingDelete.group !== undefined
                ? t("payment-page-actions-delete-group-confirm", {
                    group: pendingDelete.group,
                  })
                : t("payment-page-actions-delete-action-confirm", {
                    name: pendingDelete.name ?? "",
                  })}
            </Warning>
          )}
        </Overlay>
      </ModalStateContext.Provider>
      <Panel>
        <Loading store={actionsStore}>
          <div className={classes.hint}>{t("payment-page-actions-hint")}</div>
          {!busy && groups.length === 0 && (
            <div className={classes.empty}>
              {t("payment-page-actions-empty")}
            </div>
          )}
          <List>
            {groups.map(([category, categoryActions]) => (
              <CollapsibleListItem
                key={category}
                title={
                  <EditableString
                    label={category}
                    disabled={busy || !loaded}
                    onChange={(value) => renameGroup(category, value)}
                  />
                }
                actions={
                  <Flex align="center" gap={9}>
                    <BorderedIconButton
                      title={t("payment-page-actions-copy-group")}
                      disabled={busy}
                      onClick={() => copyGroup(category)}
                    >
                      <CopyIcon />
                    </BorderedIconButton>
                    <BorderedIconButton
                      title={t("payment-page-actions-delete-group")}
                      disabled={busy}
                      onClick={() =>
                        askDelete({
                          ids: categoryActions.map((action) => action.id),
                          group: category,
                        })
                      }
                    >
                      <CloseIcon color="#FF8888" />
                    </BorderedIconButton>
                  </Flex>
                }
              >
                <Flex vertical gap={9}>
                  {categoryActions.map((action) => (
                    <div key={action.id} className={classes.actionrow}>
                      <Switch
                        checked={action.enabled}
                        disabled={busy}
                        aria-label={t("payment-page-actions-enabled")}
                        onChange={(checked) => toggle(action, checked)}
                      />
                      <div className={classes.actionname}>
                        <Input
                          value={action.name}
                          aria-label={t("payment-page-actions-name")}
                          onChange={(event) =>
                            actionsStore.renameAction(
                              action.id,
                              event.target.value,
                            )
                          }
                          onBlur={() => {
                            const name = action.name.trim();
                            if (name) {
                              actionsStore.renameAction(action.id, name);
                            }
                          }}
                          onPressEnter={(event) => event.currentTarget.blur()}
                        />
                      </div>
                      <div className={classes.actionprice}>
                        <InputNumber
                          value={action.price.major}
                          addon={t("unit-rub")}
                          min={1}
                          ariaLabel={t("payment-page-actions-price")}
                          onChange={(value) =>
                            actionsStore.setPrice(action.id, value)
                          }
                        />
                      </div>
                      <NotBorderedIconButton
                        title={t("payment-page-actions-delete-action")}
                        disabled={busy}
                        onClick={() =>
                          askDelete({ ids: [action.id], name: action.name })
                        }
                      >
                        <CloseIcon color="#FF8888" />
                      </NotBorderedIconButton>
                    </div>
                  ))}
                  <div className={classes.addwrap}>
                    <AddListItemButton
                      label={t("payment-page-actions-add")}
                      disabled={busy}
                      onClick={() => addAction(category)}
                    />
                  </div>
                </Flex>
              </CollapsibleListItem>
            ))}
            <AddListItemButton
              label="payment-page-actions-add-group"
              disabled={busy || !loaded}
              onClick={addGroup}
            />
          </List>
        </Loading>
      </Panel>
      {hasChanges && !actionsStore.loading && (
        <Flex gap={12} justify="flex-end" className={classes.buttons}>
          <UtilityButton
            onClick={() => {
              void load();
            }}
          >
            {t("button-cancel")}
          </UtilityButton>
          <PrimaryButton
            disabled={actionsStore.saving}
            onClick={() => {
              void save();
            }}
          >
            {t("payment-page-save-changes")}
          </PrimaryButton>
        </Flex>
      )}
    </>
  );
}

export default observer(ActionsSection);
