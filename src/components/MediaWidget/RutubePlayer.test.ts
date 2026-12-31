import { RutubePlayer } from "./RutubePlayer";

const videoId = "0123456789abcdef0123456789abcdef";

const parents: HTMLElement[] = [];
const players: RutubePlayer[] = [];

function createPlayer(options?: { autoplay?: boolean }): RutubePlayer {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  parents.push(parent);
  const player = new RutubePlayer(videoId, parent, options);
  players.push(player);
  return player;
}

function iframeWindow(player: RutubePlayer): WindowProxy {
  const contentWindow = player.iframe.contentWindow;
  if (!contentWindow) {
    throw new Error("iframe has no content window");
  }
  return contentWindow;
}

function dispatchMessage(
  player: RutubePlayer,
  data: unknown,
  source: WindowProxy | null = iframeWindow(player),
): void {
  window.dispatchEvent(
    new MessageEvent("message", {
      data: typeof data === "string" ? data : JSON.stringify(data),
      source,
    }),
  );
}

afterEach(() => {
  players.splice(0).forEach((player) => player.dispose());
  parents.splice(0).forEach((parent) => parent.remove());
});

test("creates a rutube embed iframe inside the parent", () => {
  const player = createPlayer({ autoplay: false });
  expect(player.iframe.parentElement).not.toBeNull();
  expect(player.iframe.src).toBe(
    `https://rutube.ru/play/embed/${videoId}/?autoplay=false`,
  );
  expect(player.iframe.allow).toBe(
    "autoplay; encrypted-media; picture-in-picture; fullscreen",
  );
  expect(player.iframe.allowFullscreen).toBe(true);
  expect(player.iframe.frameBorder).toBe("0");
});

test("queues commands until the player is ready", () => {
  const player = createPlayer();
  const ready = jest.fn();
  player.on("ready", ready);
  const postMessage = jest
    .spyOn(iframeWindow(player), "postMessage")
    .mockImplementation(() => undefined);

  player.play();
  player.volume(2);
  expect(postMessage).not.toHaveBeenCalled();

  dispatchMessage(player, { type: "player:ready", data: {} });

  expect(ready).toHaveBeenCalledTimes(1);
  expect(postMessage).toHaveBeenCalledTimes(2);
  expect(postMessage.mock.calls[0][0]).toBe(
    JSON.stringify({ type: "player:play", data: {} }),
  );
  expect(postMessage.mock.calls[0][1]).toBe("*");
  expect(postMessage.mock.calls[1][0]).toBe(
    JSON.stringify({ type: "player:setVolume", data: { volume: 1 } }),
  );
});

test("tracks playing, paused and ended transitions", () => {
  const player = createPlayer();
  const playing = jest.fn();
  const paused = jest.fn();
  const ended = jest.fn();
  player.on("playing", playing);
  player.on("paused", paused);
  player.on("ended", ended);

  expect(player.paused()).toBe(true);

  dispatchMessage(player, { type: "player:playStart" });
  expect(playing).toHaveBeenCalledTimes(1);
  expect(player.paused()).toBe(false);

  dispatchMessage(player, {
    type: "player:changeState",
    data: { state: "playing" },
  });
  expect(playing).toHaveBeenCalledTimes(1);

  dispatchMessage(player, {
    type: "player:changeState",
    data: { state: "paused" },
  });
  expect(paused).toHaveBeenCalledTimes(1);
  expect(player.paused()).toBe(true);

  dispatchMessage(player, {
    type: "player:changeState",
    data: { state: "completed" },
  });
  dispatchMessage(player, { type: "player:playComplete" });
  expect(ended).toHaveBeenCalledTimes(1);

  dispatchMessage(player, {
    type: "player:changeState",
    data: { state: "playing" },
  });
  expect(playing).toHaveBeenCalledTimes(2);

  dispatchMessage(player, { type: "player:playComplete" });
  expect(ended).toHaveBeenCalledTimes(2);
});

test("accepts stringified messages and ignores other sources", () => {
  const player = createPlayer();
  const playing = jest.fn();
  player.on("playing", playing);

  window.dispatchEvent(
    new MessageEvent("message", {
      data: JSON.stringify({ type: "player:playStart", data: {} }),
      source: window,
    }),
  );
  expect(playing).not.toHaveBeenCalled();

  window.dispatchEvent(
    new MessageEvent("message", {
      data: "{not json",
      source: iframeWindow(player),
    }),
  );
  dispatchMessage(player, { type: "unknown:event" });

  window.dispatchEvent(
    new MessageEvent("message", {
      data: JSON.stringify({ type: "player:playStart", data: {} }),
      source: iframeWindow(player),
    }),
  );
  expect(playing).toHaveBeenCalledTimes(1);
});

test("tracks duration, current time and errors", () => {
  const player = createPlayer();
  const errors: Array<string | undefined> = [];
  player.on("error", (message) => errors.push(message));

  dispatchMessage(player, {
    type: "player:durationChange",
    data: { duration: 120 },
  });
  expect(player.duration()).toBe(120);

  dispatchMessage(player, {
    type: "player:currentTime",
    data: { currentTime: 30 },
  });
  expect(player.currentTime()).toBe(30);

  dispatchMessage(player, { type: "player:currentTime", data: { time: 45 } });
  expect(player.currentTime()).toBe(45);

  dispatchMessage(player, {
    type: "player:error",
    data: { message: "boom" },
  });
  dispatchMessage(player, { type: "player:error", data: {} });
  expect(errors).toEqual(["boom", "Rutube player error"]);
});

test("dispose removes the iframe and ignores later messages and commands", () => {
  const player = createPlayer();
  const playing = jest.fn();
  player.on("playing", playing);
  const contentWindow = iframeWindow(player);
  const postMessage = jest
    .spyOn(contentWindow, "postMessage")
    .mockImplementation(() => undefined);

  player.dispose();

  expect(player.iframe.parentElement).toBeNull();
  dispatchMessage(player, { type: "player:playStart" }, contentWindow);
  player.play();
  expect(playing).not.toHaveBeenCalled();
  expect(postMessage).not.toHaveBeenCalled();
});
