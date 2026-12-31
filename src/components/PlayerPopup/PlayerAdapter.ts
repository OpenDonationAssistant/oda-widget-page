import "https://widgets.oda.digital/vkplayer.js";
import { log } from "../../logging";
import { ProviderKind } from "../MediaWidget/provider";
import { Song } from "../MediaWidget/song";
import videojs from "video.js";
import { RutubePlayer } from "../MediaWidget/RutubePlayer";

export enum PlayerAdapterEvent {
  PLAY,
  PAUSED,
  ENDED,
  ERROR,
}

export interface PlayerAdapter {
  play(): void;
  pause(): void;
  paused(): boolean;
  show(show: boolean): void;
  volume(value: number): void;
  duration(): number | undefined;
  currentTime(): number | undefined;
  on(event: PlayerAdapterEvent, callback: () => void): void;
  dispose(): void;
}

const vkplayer = (
  parent: HTMLElement,
  song: Song,
  muted: boolean,
): PlayerAdapter => {
  log.debug({ song: song }, "creating vk  player for song");
  const videoElement = document.createElement("iframe");
  videoElement.id = "vkplayer";
  videoElement.setAttribute("src", song.provider.embedUrl());
  videoElement.setAttribute(
    "allow",
    "autoplay; encrypted-media; picture-in-picture",
  );
  parent.appendChild(videoElement);
  const player = VK.VideoPlayer(videoElement);
  log.debug({ vkPlayer: player });
  const playerAdapter = {
    play: () => player.play(),
    pause: () => player.pause(),
    paused: () => player.getState() !== "playing",
    show: (show: boolean) => {
      videoElement.hidden = !show;
    },
    volume: (value: number) => {
      player.setVolume(value);
    },
    currentTime: (time?: number | undefined): number => {
      if (!time) {
        return player.getCurrentTime();
      }
      player.seek(time);
      return time;
    },
    duration: () => player.getDuration(),
    on: (event: PlayerAdapterEvent, callback: () => void) => {
      switch (event) {
        case PlayerAdapterEvent.PLAY:
          player.on("started", callback);
          player.on("resumed", callback);
          break;
        case PlayerAdapterEvent.PAUSED:
          player.on("paused", callback);
          break;
        case PlayerAdapterEvent.ENDED:
          player.on("ended", callback);
          break;
        case PlayerAdapterEvent.ERROR:
          player.on("error", callback);
          break;
      }
    },
    dispose: () => {
      parent.removeChild(videoElement);
    }
  };
  return playerAdapter;
};

const rutube = (
  parent: HTMLElement,
  song: Song,
  muted: boolean,
): PlayerAdapter => {
  log.debug({ song: song }, "creating rutube player for song");
  const player = new RutubePlayer(song.provider.videoId() ?? "", parent);
  return {
    play: () => player.play(),
    pause: () => player.pause(),
    paused: () => player.paused(),
    show: (show: boolean) => player.show(show),
    volume: (value: number) => player.volume(value),
    currentTime: () => player.currentTime(),
    duration: () => player.duration(),
    on: (event: PlayerAdapterEvent, callback: () => void) => {
      switch (event) {
        case PlayerAdapterEvent.PLAY:
          player.on("playing", callback);
          break;
        case PlayerAdapterEvent.PAUSED:
          player.on("paused", callback);
          break;
        case PlayerAdapterEvent.ENDED:
          player.on("ended", callback);
          break;
        case PlayerAdapterEvent.ERROR:
          player.on("error", callback);
          break;
      }
    },
    dispose: () => player.dispose(),
  };
};

const youtube = (
  parent: HTMLElement,
  song: Song,
  muted: boolean,
): PlayerAdapter => {
  const options = {
    autoplay: true,
    muted: muted,
    controls: false,
    responsive: false,
    fluid: false,
    preload: "none",
    techOrder: ["youtube"],
    youtube: { ytControls: 0, rel: 0 },
    sources: [{ src: song.data.url, type: song.data.type }],
  };
  const holder = document.createElement("div");
  holder.id = "holder";
  parent.appendChild(holder);
  const player = videojs(holder, options);
  return {
    play: () => player.play(),
    pause: () => player.pause(),
    paused: () => player.paused(),
    show: (show: boolean) => {
      parent.style.display = show ? "initial" : "none";
    },
    volume: (value: number) => player.volume(value),
    currentTime: () => player.currentTime(),
    duration: () => player.duration(),
    on: (event: PlayerAdapterEvent, callback: () => void) => {
      switch (event) {
        case PlayerAdapterEvent.PLAY:
          player.on("play", callback);
          break;
        case PlayerAdapterEvent.PAUSED:
          player.on("pause", callback);
          break;
        case PlayerAdapterEvent.ENDED:
          player.on("ended", callback);
          break;
        case PlayerAdapterEvent.ERROR:
          player.on("error", callback);
          break;
      }
    },
    dispose: () => player.dispose()
  };
};

export function createPlayerAdapter(
  song: Song,
  muted = false,
): PlayerAdapter | null {
  const playerHolder = document.getElementById("mediaplayer");
  if (!playerHolder) {
    log.debug("can't find #mediaplayer");
    return null;
  }
  switch (song.provider.kind) {
    case ProviderKind.VK:
      return vkplayer(playerHolder, song, muted);
    case ProviderKind.RUTUBE:
      return rutube(playerHolder, song, muted);
    case ProviderKind.YOUTUBE:
    default:
      return youtube(playerHolder, song, muted);
  }
}
