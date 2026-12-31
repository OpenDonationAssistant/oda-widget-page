import { v4 as uuidv4 } from "uuid";
import { Provider } from "./provider";
import type { SerializedSong } from "./provider";

export interface SongData {
  url: string;
  type: string;
  id: string;
  owner: string;
  title: string;
}

export interface SongSource {
  url: string;
  id?: string;
  type?: string;
  originId?: string | null;
  owner?: string;
  title?: string;
  provider?: string | null;
}

export class Song {
  constructor(
    readonly data: SongData,
    readonly provider: Provider,
  ) {}

  toJSON(): SerializedSong {
    return {
      data: this.data,
      provider: this.provider.toJSON(),
    };
  }
}

export class SongFactory {
  static create(source: SongSource): Song {
    const provider = SongFactory.resolveProvider(source);
    return new Song(
      {
        url: source.url,
        type: source.type ?? provider.type(),
        id: source.id ?? uuidv4(),
        owner: source.owner ?? "",
        title: source.title ?? "Unknown",
      },
      provider,
    );
  }

  static fromJSON(value: Song | SerializedSong): Song {
    if (value instanceof Song) {
      return value;
    }
    return new Song({ ...value.data }, Provider.fromJSON(value.provider));
  }

  private static resolveProvider(source: SongSource): Provider {
    if (source.provider && source.originId) {
      return Provider.fromName(source.provider, source.originId);
    }
    return Provider.fromUrl(source.url);
  }
}
