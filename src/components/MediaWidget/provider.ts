import type { SongData } from "./song";

export enum ProviderKind {
  YOUTUBE,
  VK,
  RUTUBE,
}

export interface SerializedProvider {
  kind: ProviderKind;
  videoId: string | null;
}

export interface SerializedSong {
  data: SongData;
  provider: SerializedProvider;
}

const rutubeUrlPattern =
  /^(?:https?:\/\/)?(?:www\.)?rutube\.ru\/(?:video|shorts|play\/embed)\/([0-9a-f]{32})\/?(?:[?#].*)?$/i;

const youtubeUrlPattern =
  /^(?:https?:\/\/)?(?:(?:www|m)\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([\w-]+)/i;

const vkVideoPattern = /\/video(-?\d+_\d+)(?:[/?#]|$)/i;

function vkEmbedIds(url: string): { oid: string; id: string } | null {
  const oid = /[?&]oid=(-?\d+)/i.exec(url);
  const id = /[?&]id=(\d+)/i.exec(url);
  if (!oid || !id) {
    return null;
  }
  return { oid: oid[1], id: id[1] };
}

export abstract class Provider {
  protected constructor(
    readonly kind: ProviderKind,
    private readonly _videoId: string | null,
  ) {}

  abstract name(): string;
  abstract icon(): string;
  abstract type(): string;
  abstract providerUrl(): string;
  abstract embedUrl(autoplay?: boolean): string;

  videoId(): string | null {
    return this._videoId;
  }

  is(kind: ProviderKind): boolean {
    return this.kind === kind;
  }

  equals(other: Provider | null | undefined): boolean {
    return (
      other != null &&
      this.kind === other.kind &&
      this._videoId === other._videoId
    );
  }

  toJSON(): SerializedProvider {
    return { kind: this.kind, videoId: this._videoId };
  }

  static fromKind(
    kind: ProviderKind,
    videoId: string | null = null,
  ): Provider {
    switch (kind) {
      case ProviderKind.VK:
        return new VkProvider(videoId);
      case ProviderKind.RUTUBE:
        return new RutubeProvider(videoId);
      case ProviderKind.YOUTUBE:
      default:
        return new YoutubeProvider(videoId);
    }
  }

  static fromName(
    name: string | null | undefined,
    videoId: string | null = null,
  ): Provider {
    const normalized = (name ?? "").trim().toLowerCase();
    if (normalized === "vk") {
      return new VkProvider(videoId);
    }
    if (normalized === "rutube") {
      return new RutubeProvider(videoId);
    }
    return new YoutubeProvider(videoId);
  }

  static fromUrl(url: string): Provider {
    if (RutubeProvider.matches(url)) {
      return new RutubeProvider(RutubeProvider.parseVideoId(url));
    }
    if (VkProvider.matches(url)) {
      return new VkProvider(VkProvider.parseVideoId(url));
    }
    return new YoutubeProvider(YoutubeProvider.parseVideoId(url));
  }

  static fromJSON(serialized: SerializedProvider): Provider {
    return Provider.fromKind(serialized.kind, serialized.videoId ?? null);
  }
}

export class YoutubeProvider extends Provider {
  constructor(videoId: string | null = null) {
    super(ProviderKind.YOUTUBE, videoId);
  }

  static matches(url: string): boolean {
    const normalized = url.toLowerCase();
    return (
      normalized.includes("youtube.com") || normalized.includes("youtu.be")
    );
  }

  static parseVideoId(url: string): string | null {
    const match = youtubeUrlPattern.exec(url.trim());
    return match ? match[1] : null;
  }

  name(): string {
    return "youtube";
  }

  icon(): string {
    return "/icons/youtube.png";
  }

  type(): string {
    return "video/youtube";
  }

  providerUrl(): string {
    const videoId = this.videoId();
    return videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : "https://www.youtube.com";
  }

  embedUrl(autoplay = true): string {
    const videoId = this.videoId();
    return videoId
      ? `https://www.youtube.com/embed/${videoId}?autoplay=${
          autoplay ? 1 : 0
        }`
      : this.providerUrl();
  }
}

export class VkProvider extends Provider {
  constructor(videoId: string | null = null) {
    super(ProviderKind.VK, videoId);
  }

  static matches(url: string): boolean {
    const normalized = url.toLowerCase();
    return (
      normalized.includes("vkvideo.ru") ||
      normalized.includes("vk.ru/video_ext") ||
      normalized.includes("vk.com/video")
    );
  }

  static parseVideoId(url: string): string | null {
    const trimmed = url.trim();
    const embed = vkEmbedIds(trimmed);
    if (embed) {
      return `${embed.oid}_${embed.id}`;
    }
    const match = vkVideoPattern.exec(trimmed);
    return match ? match[1] : null;
  }

  name(): string {
    return "vk";
  }

  icon(): string {
    return "/icons/vkontakte.png";
  }

  type(): string {
    return "vk";
  }

  providerUrl(): string {
    const videoId = this.videoId();
    return videoId ? `https://vk.com/video${videoId}` : "https://vk.com";
  }

  embedUrl(autoplay = true): string {
    const parts = this.videoId()?.split("_");
    if (!parts || parts.length !== 2) {
      return this.providerUrl();
    }
    const [oid, id] = parts;
    return `https://vk.com/video_ext.php?oid=${oid}&id=${id}&hd=2&autoplay=${
      autoplay ? 1 : 0
    }&js_api=1`;
  }
}

export class RutubeProvider extends Provider {
  constructor(videoId: string | null = null) {
    super(ProviderKind.RUTUBE, videoId);
  }

  static matches(url: string): boolean {
    return url.toLowerCase().includes("rutube.ru");
  }

  static parseVideoId(url: string): string | null {
    const match = rutubeUrlPattern.exec(url.trim());
    return match ? match[1] : null;
  }

  name(): string {
    return "rutube";
  }

  icon(): string {
    return "/icons/rutube.png";
  }

  type(): string {
    return "video/rutube";
  }

  providerUrl(): string {
    const videoId = this.videoId();
    return videoId
      ? `https://rutube.ru/video/${videoId}/`
      : "https://rutube.ru";
  }

  embedUrl(autoplay = true): string {
    const videoId = this.videoId();
    return videoId
      ? `https://rutube.ru/play/embed/${videoId}/?autoplay=${
          autoplay ? "true" : "false"
        }`
      : this.providerUrl();
  }
}
