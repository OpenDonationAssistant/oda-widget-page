import { useContext, useRef, useEffect, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import { useLoaderData, useNavigate } from "react-router";
import "./MediaWidget.css";
import { PlaylistController } from "./PlaylistController";
import {
  cleanupCommandListener,
  setupCommandListener,
} from "../../socket";
import Menu from "../Menu/Menu";
import { PaymentPageConfig } from "./PaymentPageConfig";
import RequestsDisabledWarning from "./RequestsDisabledWarning";
import MenuEventButton from "../Menu/MenuEventButton";
import MenuButton from "../Menu/MenuButton";
import { PLAYLIST_TYPE, Playlist } from "../../logic/playlist/Playlist";
import PlaylistComponent from "./PlaylistComponent";
import VideoJSComponent from "./VideoJSComponent";
import { Song } from "./song";
import { log } from "../../logging";
import { WidgetData } from "../../types/WidgetData";
import { useTranslation } from "react-i18next";
import { ErrorStoreContext } from "../../stores/ErrorStore";
import PlaylistActionPanel from "./PlaylistActionPanel";

export default function MediaWidget() {
  const { t } = useTranslation();
  const errorStore = useContext(ErrorStoreContext);
  const { recipientId, conf, widgetId } = useLoaderData() as WidgetData;

  const [playlist, setPlaylist] = useState<Playlist>(
    () => new Playlist(PLAYLIST_TYPE.REQUESTED, conf.topic.player),
  );
  const [playlistSize, setPlaylistSize] = useState<number>(0);
  const [index, setIndex] = useState<number | null>(null);
  const paymentPageConfig = useRef<PaymentPageConfig>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(PLAYLIST_TYPE.REQUESTED);
  const playlistController = useRef<PlaylistController>();
  const [song, setSong] = useState<Song | null>(null);

  useEffect(() => {
    const playlistListener = {
      id: widgetId,
      trigger(playlist: Playlist) {
        log.debug(
          `updating MediaWidget because of changes in Playlist, index: ${playlist.index()}`,
        );
        setPlaylistSize(playlist.songs().length);
        const index = playlist.index();
        setIndex(index != null ? index + 1 : null);
        setActiveTab(playlist.type());
        setSong(playlist.song());
      },
    };
    setupCommandListener(widgetId, () => navigate(0));
    paymentPageConfig.current = new PaymentPageConfig(recipientId);
    playlistController.current = new PlaylistController(
      recipientId,
      widgetId,
      conf,
    );
    playlistController.current.addPlaylistRenderer({
      id: widgetId,
      bind: (playlist: Playlist) => {
        setPlaylist(playlist);
        playlist.addListener(playlistListener);
      },
      unbind: (playlist: Playlist) => {
        playlist.removeListener(widgetId);
      },
      playlistController: playlistController.current,
    });
    return () => {
      cleanupCommandListener(widgetId);
    };
  }, [recipientId, widgetId, conf, navigate]);

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `html, body {background-color: var(--oda-main-background-color);height:100%;}`,
        }}
      />
      <div className="video-container" data-vjs-player>
        <RequestsDisabledWarning />
        <div className="player-header">
          <div className="song-title-container">{song?.data.title ?? ""}</div>
        </div>
        {playlistController.current && (
          <VideoJSComponent
            playlistController={playlistController.current}
            song={song}
          />
        )}
        <div className="playlist-controls">
          <Menu>
            <MenuEventButton
              text={t("media-menu-hide-show-video")}
              event="toggleVideo"
            />
            <MenuButton
              text={t("media-menu-toggle-requests")}
              handler={() => {
                paymentPageConfig.current?.toggleMediaRequests();
                paymentPageConfig.current?.save().catch(() =>
                  errorStore.setError(t("payment-page-save-error")),
                );
              }}
            />
          </Menu>
          <ul className="playlist-tabs nav nav-underline">
            <li className="nav-item">
              <a
                className={`nav-link ${
                  activeTab === PLAYLIST_TYPE.REQUESTED ? "active" : ""
                }`}
                onClick={() => {
                  setActiveTab(PLAYLIST_TYPE.REQUESTED);
                  playlistController.current?.switchTo(PLAYLIST_TYPE.REQUESTED);
                }}
              >
                {t("media-tab-requested")}
              </a>
            </li>
            <li className="nav-item">
              <a
                className={`nav-link ${
                  activeTab === PLAYLIST_TYPE.PERSONAL ? "active" : ""
                }`}
                onClick={() => {
                  setActiveTab(PLAYLIST_TYPE.PERSONAL);
                  playlistController.current?.switchTo(PLAYLIST_TYPE.PERSONAL);
                }}
              >
                {t("media-tab-personal")}
              </a>
            </li>
          </ul>
          <div className="video-counter">
            {`${index ? index : "-"} / ${playlistSize}`}
          </div>
          {playlistController.current && (
            <PlaylistActionPanel
              controller={playlistController.current}
              type={playlist.type()}
            />
          )}
        </div>
        {playlist && <PlaylistComponent playlist={playlist} />}
      </div>
    </>
  );
}
