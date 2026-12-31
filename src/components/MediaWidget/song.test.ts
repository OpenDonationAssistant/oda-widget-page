import { ProviderKind } from "./provider";
import { Song, SongFactory } from "./song";

const rutubeVideoId = "0123456789abcdef0123456789abcdef";

test("SongFactory.create parses provider and video id from url", () => {
  const song = SongFactory.create({
    url: `https://rutube.ru/video/${rutubeVideoId}/`,
    owner: "user-1",
    title: "Rutube song",
    id: "song-1",
  });

  expect(song).toBeInstanceOf(Song);
  expect(song.provider.kind).toBe(ProviderKind.RUTUBE);
  expect(song.provider.videoId()).toBe(rutubeVideoId);
  expect(song.data).toEqual({
    url: `https://rutube.ru/video/${rutubeVideoId}/`,
    type: "video/rutube",
    id: "song-1",
    owner: "user-1",
    title: "Rutube song",
  });
});

test("SongFactory.create extracts youtube video id and fills defaults", () => {
  const song = SongFactory.create({
    url: "https://www.youtube.com/watch?v=T2QZpy07j4s",
  });

  expect(song.provider.kind).toBe(ProviderKind.YOUTUBE);
  expect(song.provider.videoId()).toBe("T2QZpy07j4s");
  expect(song.data.type).toBe("video/youtube");
  expect(song.data.title).toBe("Unknown");
  expect(song.data.owner).toBe("");
  expect(song.data.id).toBeTruthy();
});

test("SongFactory.create maps backend media payloads", () => {
  const song = SongFactory.create({
    url: "https://vk.com/video-1_2",
    id: "song-1",
    originId: "-1_2",
    owner: "user-1",
    title: "VK song",
    provider: "vk",
  });

  expect(song.provider.kind).toBe(ProviderKind.VK);
  expect(song.provider.videoId()).toBe("-1_2");
  expect(song.data.url).toBe("https://vk.com/video-1_2");
  expect(song.data.id).toBe("song-1");
  expect(song.data.owner).toBe("user-1");
  expect(song.data.title).toBe("VK song");
});

test("SongFactory.create parses video id from url when originId is missing", () => {
  const song = SongFactory.create({
    url: `https://rutube.ru/video/${rutubeVideoId}/`,
    provider: "rutube",
  });

  expect(song.provider.kind).toBe(ProviderKind.RUTUBE);
  expect(song.provider.videoId()).toBe(rutubeVideoId);
});

test("Song survives JSON serialization roundtrip through SongFactory", () => {
  const song = SongFactory.create({
    url: "https://vkvideo.ru/video-123_456",
    id: "song-1",
    owner: "owner-1",
    title: "VK song",
  });

  const serialized = JSON.parse(JSON.stringify(song));

  expect(serialized).toEqual({
    data: song.data,
    provider: { kind: ProviderKind.VK, videoId: "-123_456" },
  });

  const restored = SongFactory.fromJSON(serialized);
  expect(restored).toBeInstanceOf(Song);
  expect(restored.data).toEqual(song.data);
  expect(restored.provider.kind).toBe(ProviderKind.VK);
  expect(restored.provider.videoId()).toBe("-123_456");
  expect(restored.provider.embedUrl()).toBe(song.provider.embedUrl());
});

test("SongFactory.fromJSON returns existing Song instances as is", () => {
  const existing = SongFactory.create({
    url: "https://www.youtube.com/watch?v=abc",
  });
  expect(SongFactory.fromJSON(existing)).toBe(existing);
});
