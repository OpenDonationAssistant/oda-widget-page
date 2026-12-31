import { useState } from "react";
import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";
import { Tabs } from "antd";
import { useTranslation } from "react-i18next";
import ActionsSection from "./actions/ActionsSection";
import AppearanceTab from "./appearance/AppearanceTab";

export default function PaymentPageConfigPage() {
  const { t } = useTranslation();
  const { recipientId } = useLoaderData() as WidgetData;
  const [activeTab, setActiveTab] = useState<string>("appearance");

  return (
    <>
      <h1>{t("menu-payment-page-config")}</h1>
      <Tabs
        type="card"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: "appearance",
            label: t("payment-page-tab-appearance"),
            children: <AppearanceTab recipientId={recipientId} />,
          },
          {
            key: "actions",
            label: t("payment-page-actions"),
            children: <ActionsSection />,
          },
        ]}
      />
    </>
  );
}
