import { useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import axios from "axios";
import { useLoaderData } from "react-router";
import { publish } from "../../socket";
import { v4 as uuidv4 } from "uuid";
import { PLAYLIST_TYPE } from "../../logic/playlist/Playlist";
import { WidgetData } from "../../types/WidgetData";
import { useTranslation } from "react-i18next";
import { Provider, ProviderKind } from "../MediaWidget/provider";

export default function PlayerControl({}: {}) {
  const { t } = useTranslation();
  const [url, setUrl] = useState("");
  const [volume, setVolume] = useState<string>("0.5");
  const { recipientId, conf } = useLoaderData() as WidgetData;

  function add() {
    if (url.includes("playlist")) {
      const index = url.lastIndexOf("list=");
      const id = url.substring(index + 5);
      axios
        .get(
          `${process.env.REACT_APP_MEDIA_API_ENDPOINT}/media/available?playlistId=${id}`,
        )
        .then((data) => data.data)
        .then((videos) => {
          videos.map((video) => {
            let id = uuidv4();
            publish(conf.topic.media, {
              id: id,
              originId: video.id,
              url: `https://www.youtube.com/watch?v=${video.id}`,
              recipientId: recipientId,
              title: video.snippet.title,
              playlist: PLAYLIST_TYPE.toString(PLAYLIST_TYPE.PERSONAL),
            });
          });
        });
    } else {
      let id = uuidv4();
      const provider = Provider.fromUrl(url);
      if (provider.is(ProviderKind.VK)) {
        publish(conf.topic.media, {
          id: id,
          url: url,
          originId: provider.videoId(),
          recipientId: recipientId,
          title: "Unknown",
          provider: provider.name(),
          playlist: PLAYLIST_TYPE.toString(PLAYLIST_TYPE.PERSONAL),
        });
      } else if (provider.is(ProviderKind.RUTUBE) && provider.videoId()) {
        publish(conf.topic.media, {
          id: id,
          url: url,
          originId: provider.videoId(),
          recipientId: recipientId,
          title: "Unknown",
          provider: provider.name(),
          playlist: PLAYLIST_TYPE.toString(PLAYLIST_TYPE.PERSONAL),
        });
      } else {
        const videoId = provider.videoId();
        if (videoId) {
          axios
            .get(
              `${process.env.REACT_APP_API_ENDPOINT}/media/available?videoId=${videoId}`,
            )
            .then((json) => json.data)
            .then((list) => {
              list.forEach((item) =>
                publish(conf.topic.media, {
                  id: id,
                  url: url,
                  originId: videoId,
                  recipientId: recipientId,
                  title: item.snippet.title,
                  provider: provider.name(),
                  playlist: PLAYLIST_TYPE.toString(PLAYLIST_TYPE.PERSONAL),
                }),
              );
            });
        }
      }
    }
  }

  function pause() {
    publish(conf.topic.playerCommands, { command: "pause" });
  }

  function play() {
    publish(conf.topic.playerCommands, { command: "play" });
  }

  function changeVolume() {
    publish(conf.topic.playerCommands, {
      command: "volume",
      value: volume,
    });
  }

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `html, body {background-color: rgb(25,27,27);}`,
        }}
      />
      <div>
        <input
          value={url}
          onChange={(e) => {
            let value = e.target.value;
            setUrl(value);
          }}
          style={{ width: "600px", marginRight: "10px" }}
        />
        <button
          className="btn btn-primary"
          onClick={() => add()}
          style={{ marginRight: "10px" }}
        >
          {t("widget-player-add")}
        </button>
        <button
          className="btn btn-primary"
          onClick={() => play()}
          style={{ marginRight: "10px" }}
        >
          {t("widget-player-play")}
        </button>
        <button
          className="btn btn-primary"
          onClick={() => pause()}
          style={{ marginRight: "10px" }}
        >
          {t("widget-player-pause")}
        </button>
      </div>
      <div>
        <input
          value={volume}
          onChange={(e) => {
            let value = e.target.value;
            setVolume(value);
          }}
        />
        <button className="btn btn-primary" onClick={() => changeVolume()}>
          {t("widget-player-set-volume")}
        </button>
      </div>
    </>
  );
}
