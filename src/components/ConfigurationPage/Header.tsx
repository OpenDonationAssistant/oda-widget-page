import { Dropdown } from "antd";
import { useLoaderData } from "react-router";
import { WidgetData } from "../../types/WidgetData";
import classes from "./Header.module.css";
import { useTranslation } from "react-i18next";
import TelegramIcon from "../../icons/TelegramIcon";
import NewsIcon from "../../icons/NewsIcon";
import LanguageIcon from "../../icons/LanguageIcon";
import PersonIcon from "../../icons/PersonIcon";
import SubActionButton from "../Button/SubActionButton";

function logout() {
  localStorage.removeItem("login");
  localStorage.removeItem("password");
  localStorage.removeItem("access-token");
  localStorage.removeItem("refresh-token");
  window.location.replace("/");
}

export default function Header() {
  const { recipientId } = useLoaderData() as WidgetData;
  const { t, i18n } = useTranslation();

  const changeLang = (l: string) => {
    i18n.changeLanguage(l);
  };

  return (
    <div className={`${classes.headercontainer}`}>
      <div className={`${classes.buttons}`}>
        <div className={classes.support}>
          <SubActionButton
            onClick={() =>
              window.open("https://yoomoney.ru/to/4100118300145014")
            }
          >
            {t("footer-support")}
          </SubActionButton>
          <SubActionButton
            onClick={() => window.open("https://t.me/+mM61pLIJkZM2Y2E6")}
          >
            {t("footer-feedback")}
          </SubActionButton>
        </div>
        <a onClick={(e) => window.open("https://t.me/+mM61pLIJkZM2Y2E6")}>
          <TelegramIcon/>
        </a>
        <a onClick={(e) => window.open("https://oda.digital/news")}>
          <NewsIcon/>
        </a>
        <Dropdown
          trigger={["click"]}
          menu={{
            items: [
              {
                key: "en",
                label: t("language-en"),
                onClick: () => changeLang("en"),
              },
              {
                key: "ru",
                label: t("language-ru"),
                onClick: () => changeLang("ru"),
              },
            ],
          }}
        >
          <a onClick={(e) => e.preventDefault()}>
            <LanguageIcon/>
          </a>
        </Dropdown>
        <Dropdown
          trigger={["click"]}
          className={`${classes.account}`}
          menu={{
            items: [
              {
                key: "logout",
                label: t("button-logout"),
                onClick: logout,
              },
            ],
          }}
        >
          <a onClick={(e) => e.preventDefault()}>
            <PersonIcon/>
            {recipientId}
          </a>
        </Dropdown>
      </div>
    </div>
  );
}
