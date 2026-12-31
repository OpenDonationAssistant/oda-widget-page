import {
  Provider,
  ProviderKind,
  RutubeProvider,
  VkProvider,
  YoutubeProvider,
} from "./provider";

const videoId = "0123456789abcdef0123456789abcdef";

test("RutubeProvider parses video page links", () => {
  expect(RutubeProvider.parseVideoId(`https://rutube.ru/video/${videoId}/`)).toBe(
    videoId,
  );
  expect(
    RutubeProvider.parseVideoId(`http://www.rutube.ru/video/${videoId}`),
  ).toBe(videoId);
  expect(RutubeProvider.parseVideoId(`rutube.ru/video/${videoId}`)).toBe(
    videoId,
  );
  expect(
    RutubeProvider.parseVideoId(`  HTTPS://RUTUBE.RU/VIDEO/${videoId}  `),
  ).toBe(videoId);
});

test("RutubeProvider parses embed and shorts links with query or fragment", () => {
  expect(
    RutubeProvider.parseVideoId(
      `https://rutube.ru/play/embed/${videoId}/?autoplay=true`,
    ),
  ).toBe(videoId);
  expect(
    RutubeProvider.parseVideoId(
      `https://rutube.ru/shorts/${videoId}?utm_source=test`,
    ),
  ).toBe(videoId);
  expect(
    RutubeProvider.parseVideoId(`https://rutube.ru/video/${videoId}#t=10`),
  ).toBe(videoId);
});

test("RutubeProvider rejects other hosts and malformed ids", () => {
  expect(
    RutubeProvider.parseVideoId("https://youtube.com/watch?v=abcdefghijk"),
  ).toBe(null);
  expect(
    RutubeProvider.parseVideoId(`https://rutube.ru.evil.com/video/${videoId}`),
  ).toBe(null);
  expect(
    RutubeProvider.parseVideoId(`https://notrutube.ru/video/${videoId}`),
  ).toBe(null);
  expect(
    RutubeProvider.parseVideoId(
      `https://rutube.ru/video/${videoId.slice(0, 31)}`,
    ),
  ).toBe(null);
  expect(
    RutubeProvider.parseVideoId(`https://rutube.ru/video/${videoId}0`),
  ).toBe(null);
  expect(
    RutubeProvider.parseVideoId(
      "https://rutube.ru/video/zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz",
    ),
  ).toBe(null);
  expect(RutubeProvider.parseVideoId("")).toBe(null);
  expect(
    RutubeProvider.parseVideoId(`https://rutube.ru/embed/${videoId}`),
  ).toBe(null);
});

test("RutubeProvider builds embed url with autoplay flag", () => {
  const provider = new RutubeProvider(videoId);
  expect(provider.embedUrl()).toBe(
    `https://rutube.ru/play/embed/${videoId}/?autoplay=true`,
  );
  expect(provider.embedUrl(false)).toBe(
    `https://rutube.ru/play/embed/${videoId}/?autoplay=false`,
  );
});

test("Provider.fromName maps backend provider names", () => {
  expect(Provider.fromName("vk").kind).toBe(ProviderKind.VK);
  expect(Provider.fromName(" VK ").kind).toBe(ProviderKind.VK);
  expect(Provider.fromName("rutube").kind).toBe(ProviderKind.RUTUBE);
  expect(Provider.fromName("RUTUBE").kind).toBe(ProviderKind.RUTUBE);
  expect(Provider.fromName("youtube").kind).toBe(ProviderKind.YOUTUBE);
  expect(Provider.fromName("unknown").kind).toBe(ProviderKind.YOUTUBE);
  expect(Provider.fromName(null).kind).toBe(ProviderKind.YOUTUBE);
  expect(Provider.fromName(undefined).kind).toBe(ProviderKind.YOUTUBE);
  expect(Provider.fromName("rutube", videoId).videoId()).toBe(videoId);
});

test("Provider.fromUrl detects provider and video id by source url", () => {
  const rutube = Provider.fromUrl(`https://rutube.ru/video/${videoId}/`);
  expect(rutube.kind).toBe(ProviderKind.RUTUBE);
  expect(rutube.videoId()).toBe(videoId);

  const vk = Provider.fromUrl("https://vkvideo.ru/video-123_456");
  expect(vk.kind).toBe(ProviderKind.VK);
  expect(vk.videoId()).toBe("-123_456");

  const vkEmbed = Provider.fromUrl(
    "https://vk.com/video_ext.php?oid=1&id=2",
  );
  expect(vkEmbed.kind).toBe(ProviderKind.VK);
  expect(vkEmbed.videoId()).toBe("1_2");

  expect(
    Provider.fromUrl("https://vk.ru/video_ext.php?oid=1&id=2").kind,
  ).toBe(ProviderKind.VK);

  const youtube = Provider.fromUrl("https://www.youtube.com/watch?v=abc");
  expect(youtube.kind).toBe(ProviderKind.YOUTUBE);
  expect(youtube.videoId()).toBe("abc");
});

test("YoutubeProvider parses common youtube urls", () => {
  expect(
    YoutubeProvider.parseVideoId("https://youtu.be/T2QZpy07j4s"),
  ).toBe("T2QZpy07j4s");
  expect(
    YoutubeProvider.parseVideoId(
      "https://m.youtube.com/watch?feature=share&v=T2QZpy07j4s&t=10",
    ),
  ).toBe("T2QZpy07j4s");
  expect(
    YoutubeProvider.parseVideoId("https://www.youtube.com/shorts/T2QZpy07j4s"),
  ).toBe("T2QZpy07j4s");
  expect(YoutubeProvider.parseVideoId("https://example.com/video")).toBe(null);
});

test("VkProvider builds embed url", () => {
  expect(new VkProvider("-123_456").embedUrl()).toBe(
    "https://vk.com/video_ext.php?oid=-123&id=456&hd=2&autoplay=1&js_api=1",
  );
  expect(new VkProvider("1_2").embedUrl(false)).toBe(
    "https://vk.com/video_ext.php?oid=1&id=2&hd=2&autoplay=0&js_api=1",
  );
});

test("Provider exposes icon, name, type and canonical url", () => {
  expect(new VkProvider("1_2").icon()).toBe("/icons/vkontakte.png");
  expect(new RutubeProvider(videoId).icon()).toBe("/icons/rutube.png");
  expect(new YoutubeProvider("abc").icon()).toBe("/icons/youtube.png");

  expect(new VkProvider("1_2").name()).toBe("vk");
  expect(new RutubeProvider(videoId).name()).toBe("rutube");
  expect(new YoutubeProvider("abc").name()).toBe("youtube");

  expect(new VkProvider("1_2").type()).toBe("vk");
  expect(new RutubeProvider(videoId).type()).toBe("video/rutube");
  expect(new YoutubeProvider("abc").type()).toBe("video/youtube");

  expect(new VkProvider("1_2").providerUrl()).toBe(
    "https://vk.com/video1_2",
  );
  expect(new RutubeProvider(videoId).providerUrl()).toBe(
    `https://rutube.ru/video/${videoId}/`,
  );
  expect(new YoutubeProvider("abc").providerUrl()).toBe(
    "https://www.youtube.com/watch?v=abc",
  );
});

test("Provider serializes and deserializes", () => {
  const provider = new VkProvider("-123_456");
  expect(provider.toJSON()).toEqual({
    kind: ProviderKind.VK,
    videoId: "-123_456",
  });
  const restored = Provider.fromJSON(
    JSON.parse(JSON.stringify(provider)),
  );
  expect(restored).toBeInstanceOf(VkProvider);
  expect(restored.equals(provider)).toBe(true);
  expect(restored.embedUrl()).toBe(provider.embedUrl());
});
