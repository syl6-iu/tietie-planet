import { GameLoop } from "./engine";
import { Input } from "./input";
import { AudioSystem, type SfxId } from "./audio";
import { GameRenderer } from "./render";
import { NetworkManager } from "./network";
import { World } from "./world";
import { WORLD } from "./config";
import { highScore } from "./storage";
import type { GameController, GameHooks, GameMode, InputState, NetworkMessage, UIState } from "./types";

declare global {
  interface Window {
    __gameProbe?: () => { x: number; y: number; z: number };
    __GAME_READY__?: boolean;
    __gameMetrics?: () => ReturnType<GameRenderer["stats"]>;
    __gameTest?: {
      startLocal(): void;
      snapshot(): unknown;
      controller: GameController;
      forceClear(): void;
      forceGameOver(): void;
      forceBoss(): void;
    };
  }
}

let session: { dispose: () => void } | null = null;

export function startGame(canvas: HTMLCanvasElement, hooks: GameHooks): GameController {
  stopGame();
  const world = new World();
  const renderer = new GameRenderer(canvas, world);
  const input = new Input();
  const audio = new AudioSystem();
  let mode: GameMode | null = null;
  let currentRoom = "";
  let connected = false;
  let connecting = false;
  let networkStatus = "";
  let ping = 0;
  let localPlayer: 0 | 1 = 0;
  let remoteInput: InputState = { x: 0, z: 0, action: false };
  let networkTimer = 0;
  let uiTimer = 0;
  let pingTimer = 0;
  let lastContact = performance.now();
  let lastRender = performance.now();
  let savedEndScore = false;
  let disposed = false;

  const uiState = (): UIState => ({
    ...world.snapshot(), mode, room: currentRoom, connected, connecting, networkStatus, ping,
    muted: audio.muted, highScore: highScore.get(), localPlayer,
  });
  const emitUI = () => { if (!disposed) hooks.onUI(uiState()); };

  const sendSnapshot = () => {
    if (mode === "host" && connected) network.send({ type: "snapshot", snapshot: world.snapshot() });
  };

  const handleCommand = (message: Extract<NetworkMessage, { type: "command" }>) => {
    if (mode !== "host") return;
    if (message.command === "upgrade" && message.value) world.chooseUpgrade(1, message.value);
    if (message.command === "restart" && ["gameover", "victory"].includes(world.phase)) controller.restart();
    if (message.command === "pause") {
      if (world.phase === "playing") controller.pause();
      else if (world.phase === "paused") controller.resume();
    }
    sendSnapshot();
    emitUI();
  };

  function handleDisconnect(): void {
    connected = false;
    networkStatus = "对方已断开，当前进度已暂停；可以重新创建房间";
    if (world.phase === "playing") world.phase = "paused";
    remoteInput = { x: 0, z: 0, action: false };
    emitUI();
  }

  const network = new NetworkManager({
    onConnected: () => {
      connected = true;
      connecting = false;
      lastContact = performance.now();
      networkStatus = "贴贴成功！两台手机已直连";
      world.phase = "lobby";
      audio.sfx("combo");
      sendSnapshot();
      emitUI();
    },
    onData: (message) => {
      lastContact = performance.now();
      if (message.type === "input" && mode === "host") remoteInput = { ...message.input };
      if (message.type === "command") handleCommand(message);
      if (message.type === "snapshot" && mode === "client") {
        world.applySnapshot(message.snapshot);
        if (["victory", "gameover"].includes(world.phase)) saveScore();
      }
      if (message.type === "ping" && mode === "host") network.send({ type: "pong", time: message.time });
      if (message.type === "pong" && mode === "client") ping = Math.max(0, Math.round(performance.now() - message.time));
    },
    onClose: handleDisconnect,
    onStatus: (status) => { networkStatus = status; emitUI(); },
  });

  function saveScore(): void {
    if (savedEndScore) return;
    savedEndScore = true;
    if (world.score > highScore.get()) highScore.set(world.score);
  }

  function handleEvents(): void {
    for (const event of world.drainEvents()) {
      const map: Record<string, SfxId> = {
        dash: "dash", pulse: "pulse", combo: "combo", hurt: "hurt", pickup: "pickup",
        ui: "ui", hit: "hit", shield: "shield", win: "win", lose: "lose", bossDown: "combo",
      };
      const sound = map[event];
      if (sound) audio.sfx(sound);
      else if (event === "enemyDown") audio.sfx("hit");
      else if (event === "bossDown") audio.sfx("combo");
    }
  }

  const controller: GameController = {
    startLocal: () => {
      network.close();
      mode = "local";
      localPlayer = 0;
      currentRoom = "";
      connected = false;
      savedEndScore = false;
      world.startRun();
      audio.startMusic();
      audio.sfx("ui");
      emitUI();
    },
    host: async () => {
      mode = "host";
      localPlayer = 0;
      connecting = true;
      connected = false;
      world.phase = "lobby";
      networkStatus = "正在创建房间…";
      emitUI();
      try {
        currentRoom = await network.host();
        connecting = false;
        networkStatus = "房间已创建，等 TA 加入";
        audio.sfx("ui");
        emitUI();
        return currentRoom;
      } catch (error) {
        connecting = false;
        mode = null;
        world.phase = "title";
        networkStatus = "";
        emitUI();
        throw error;
      }
    },
    join: async (room) => {
      mode = "client";
      localPlayer = 1;
      currentRoom = room.trim().toUpperCase();
      connecting = true;
      connected = false;
      world.phase = "lobby";
      networkStatus = "正在寻找房间…";
      emitUI();
      try {
        await network.join(currentRoom);
        connecting = false;
        audio.sfx("ui");
        emitUI();
      } catch (error) {
        connecting = false;
        mode = null;
        connected = false;
        world.phase = "title";
        networkStatus = "";
        emitUI();
        throw error;
      }
    },
    startOnline: () => {
      if (mode !== "host" || !connected) return;
      savedEndScore = false;
      world.startRun();
      audio.startMusic();
      audio.sfx("ui");
      sendSnapshot();
      emitUI();
    },
    cancelNetwork: () => {
      network.close();
      mode = null;
      currentRoom = "";
      connected = false;
      connecting = false;
      networkStatus = "";
      world.phase = "title";
      input.reset();
      emitUI();
    },
    pause: () => {
      if (mode === "client") { network.send({ type: "command", command: "pause" }); return; }
      if (world.phase !== "playing") return;
      world.phase = "paused";
      input.reset();
      audio.sfx("ui");
      sendSnapshot();
      emitUI();
    },
    resume: () => {
      if (mode === "client") { network.send({ type: "command", command: "pause" }); return; }
      if (world.phase !== "paused" || (mode === "host" && !connected)) return;
      world.phase = "playing";
      audio.sfx("ui");
      sendSnapshot();
      emitUI();
    },
    restart: () => {
      if (mode === "client") { network.send({ type: "command", command: "restart" }); return; }
      if (mode === "host" && !connected) return;
      savedEndScore = false;
      world.startRun();
      audio.startMusic();
      sendSnapshot();
      emitUI();
    },
    toTitle: () => controller.cancelNetwork(),
    setTouch: (player, x, z) => input.setTouch(player, x, z),
    triggerAction: (player) => input.triggerAction(player),
    chooseUpgrade: (player, id) => {
      if (mode === "client") {
        network.send({ type: "command", command: "upgrade", value: id });
        return;
      }
      world.chooseUpgrade(player, id);
      sendSnapshot();
      emitUI();
    },
    toggleMute: () => {
      const muted = audio.toggleMute();
      emitUI();
      return muted;
    },
  };

  const loop = new GameLoop({
    update: (dt) => {
      if (world.phase === "title" && input.consumeAction("Space")) controller.startLocal();
      else if (world.phase === "playing" && mode === "local" && input.consumeAction("Space")) input.triggerAction(0);
      if (input.consumeAction("Escape")) {
        if (world.phase === "playing") controller.pause();
        else if (world.phase === "paused") controller.resume();
      }
      if (connected && mode !== "local" && performance.now() - lastContact > 7000) {
        network.close();
        handleDisconnect();
      }
      if (world.phase === "playing" && mode !== "client") {
        const p0Axes = input.axes(0);
        const p1Axes = mode === "local" ? input.axes(1) : { x: 0, z: 0 };
        const inputs: [InputState, InputState] = [
          { ...p0Axes, action: input.consumePlayerAction(0, "Space") },
          mode === "local"
            ? { ...p1Axes, action: input.consumePlayerAction(1, "Enter") }
            : { ...remoteInput },
        ];
        world.update(dt, inputs);
        remoteInput.action = false;
        if (["victory", "gameover"].includes(world.phase)) saveScore();
      } else if (mode === "client") {
        world.netUpdate(dt);
        networkTimer += dt;
        if (connected && networkTimer >= 1 / 30) {
          networkTimer = 0;
          const a = input.axes(0);
          const b = input.axes(1);
          network.send({ type: "input", input: {
            x: Math.max(-1, Math.min(1, a.x + b.x)), z: Math.max(-1, Math.min(1, a.z + b.z)),
            action: input.consumePlayerAction(1, "Space") || input.consumePlayerAction(1, "Enter"),
          } });
        }
      } else {
        world.netUpdate(dt);
      }
      handleEvents();
      networkTimer += mode === "host" ? dt : 0;
      if (mode === "host" && connected && networkTimer >= WORLD.SNAPSHOT_RATE) {
        networkTimer = 0;
        sendSnapshot();
      }
      if (mode === "client" && connected) {
        pingTimer += dt;
        if (pingTimer >= 2) { pingTimer = 0; network.send({ type: "ping", time: performance.now() }); }
      }
      uiTimer += dt;
      if (uiTimer >= WORLD.UI_RATE) { uiTimer = 0; emitUI(); }
    },
    render: () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastRender) / 1000));
      lastRender = now;
      renderer.render(dt);
      window.__GAME_READY__ = true;
    },
  });

  const onResize = () => renderer.resize();
  const onVisibility = () => {
    if (document.hidden && world.phase === "playing" && mode !== "client") controller.pause();
  };
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  window.__gameProbe = () => ({ x: world.players[0].x, y: 0, z: world.players[0].z });
  window.__gameMetrics = () => renderer.stats();
  window.__gameTest = {
    startLocal: controller.startLocal,
    snapshot: () => world.snapshot(),
    controller,
    forceClear: () => {
      if (world.phase !== "playing") return;
      for (const enemy of world.enemies) enemy.dead = true;
      for (const shard of world.shards) shard.collected = true;
      world.collected = world.quota;
    },
    forceGameOver: () => { if (world.phase === "playing") { world.hp = 0; world.phase = "gameover"; saveScore(); } },
    forceBoss: () => { world.startLevel(2); },
  };
  loop.start();
  emitUI();

  session = {
    dispose: () => {
      disposed = true;
      loop.stop();
      network.close();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      input.dispose();
      audio.dispose();
      renderer.dispose();
      delete window.__gameProbe;
      delete window.__gameMetrics;
      delete window.__gameTest;
      window.__GAME_READY__ = false;
    },
  };
  return controller;
}

export function stopGame(): void {
  session?.dispose();
  session = null;
}
