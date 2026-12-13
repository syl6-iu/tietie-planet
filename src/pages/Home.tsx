import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, Check, Copy, Gamepad2, Heart, Home as HomeIcon, Link2,
  Pause, Play, RotateCcw, Share2, Sparkles, Users, Volume2, VolumeX, Wifi,
} from "lucide-react";
import QRCode from "qrcode";
import { startGame, stopGame } from "@/game/boot";
import { upgradeOptions } from "@/game/config";
import type { GameController, UIState } from "@/game/types";

const initialUI: UIState = {
  phase: "title", level: 0, levelName: "初遇 · 星光草坡", players: [], enemies: [], shards: [], projectiles: [],
  hp: 100, maxHp: 100, bond: 25, score: 0, combo: 1, collected: 0, quota: 6,
  elapsed: 0, levelElapsed: 0, picks: [null, null], eventSeq: 0, lastEvent: "", seed: 0,
  mode: null, room: "", connected: false, connecting: false, networkStatus: "", ping: 0,
  muted: false, highScore: 0, localPlayer: 0,
};

function Joystick({ player, controller, color }: { player: 0 | 1; controller: GameController; color: string }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const move = (clientX: number, clientY: number) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const radius = rect.width * 0.34;
    let x = (clientX - (rect.left + rect.width / 2)) / radius;
    let y = (clientY - (rect.top + rect.height / 2)) / radius;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    setKnob({ x, y });
    controller.setTouch(player, x, -y);
  };
  const release = () => {
    pointerRef.current = null;
    setKnob({ x: 0, y: 0 });
    controller.setTouch(player, 0, 0);
  };

  return (
    <div
      ref={baseRef}
      className="joystick"
      style={{ "--player-color": color } as React.CSSProperties}
      onPointerDown={(event) => {
        event.preventDefault();
        pointerRef.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => { if (pointerRef.current === event.pointerId) move(event.clientX, event.clientY); }}
      onPointerUp={release}
      onPointerCancel={release}
      aria-label={player === 0 ? "粉面菜蛋移动摇杆" : "缺牙齿移动摇杆"}
    >
      <div className="joystick-arrows">✦</div>
      <div className="joystick-knob" style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
    </div>
  );
}

function PlayerControls({ player, ui, controller, compact = false }: { player: 0 | 1; ui: UIState; controller: GameController; compact?: boolean }) {
  const color = player === 0 ? "#ff7697" : "#ffc54f";
  const cooldown = ui.players[player]?.cooldown ?? 0;
  const otherReady = ui.players[1 - player]?.actionTime ?? 0;
  const comboReady = ui.bond >= 50 && otherReady > 0;
  return (
    <div className={`control-cluster ${compact ? "compact" : ""}`}>
      <div className="player-control-label" style={{ color }}>{player === 0 ? "粉面菜蛋" : "缺牙齿"}</div>
      <Joystick player={player} controller={controller} color={color} />
      <button
        className={`skill-button ${comboReady ? "combo-ready" : ""}`}
        style={{ "--player-color": color } as React.CSSProperties}
        onPointerDown={(event) => { event.preventDefault(); controller.triggerAction(player); }}
        disabled={cooldown > 0.02 || ui.phase !== "playing"}
        aria-label={player === 0 ? "释放冲撞" : "释放净化"}
      >
        <span>{cooldown > 0.02 ? cooldown.toFixed(1) : player === 0 ? "⚡" : "🫧"}</span>
        <small>{comboReady ? "合体！" : player === 0 ? "冲撞" : "净化"}</small>
      </button>
    </div>
  );
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<GameController | null>(null);
  const [ui, setUI] = useState<UIState>(initialUI);
  const [menu, setMenu] = useState<"main" | "remote">("main");
  const [roomInput, setRoomInput] = useState(() => new URLSearchParams(window.location.search).get("room")?.toUpperCase() ?? "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [qr, setQr] = useState("");

  useEffect(() => {
    if (!canvasRef.current) return;
    controllerRef.current = startGame(canvasRef.current, { onUI: setUI });
    return () => { controllerRef.current = null; stopGame(); };
  }, []);

  useEffect(() => {
    if (!ui.room || ui.mode !== "host" || ui.phase !== "lobby") { setQr(""); return; }
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("room", ui.room);
    void QRCode.toDataURL(url.toString(), { width: 280, margin: 1, color: { dark: "#302b50", light: "#fffaf5" } }).then(setQr).catch(() => setQr(""));
  }, [ui.room, ui.mode, ui.phase]);

  const run = async (action: () => Promise<unknown>) => {
    setError(""); setNotice("");
    try { await action(); } catch (reason) { setError(reason instanceof Error ? reason.message : "操作失败，请重试"); }
  };
  const inviteUrl = () => {
    const url = new URL(window.location.href);
    url.search = ""; url.hash = ""; url.searchParams.set("room", ui.room);
    return url.toString();
  };
  const copyInvite = async () => {
    const text = `来《贴贴星球》和我一起玩！房间码 ${ui.room}\n${inviteUrl()}`;
    try {
      await navigator.clipboard.writeText(text);
      setNotice("房间码和邀请链接已复制");
    } catch { setNotice(`房间码：${ui.room}，把它发给 TA 吧`); }
  };
  const shareInvite = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: "贴贴星球", text: `房间码 ${ui.room}，来和我一起玩！`, url: inviteUrl() }); return; } catch { /* user cancelled */ }
    }
    await copyInvite();
  };
  const backToMain = () => {
    controllerRef.current?.cancelNetwork();
    setMenu("main"); setError(""); setNotice("");
  };

  const inGame = !["title", "lobby"].includes(ui.phase);
  const boss = ui.enemies.find((enemy) => enemy.kind === "boss");
  const aliveEnemies = ui.enemies.length;
  const tutorial = ui.levelElapsed < 5 ? "拖动摇杆移动，点技能键出招"
    : ui.levelElapsed < 10 ? "星星要由同颜色的角色拾取"
    : ui.levelElapsed < 16 ? "靠近蓄能，同时放技能触发贴贴合体"
    : "";

  return (
    <div id="game-root">
      <canvas id="game-canvas" ref={canvasRef} />
      <div id="ui-overlay">
        {ui.phase === "title" && menu === "main" && (
          <main className="menu-shell">
            <section className="hero-card">
              <div className="eyebrow"><Sparkles size={14} /> 为两个人做的小冒险</div>
              <div className="game-logo"><span>贴贴</span><Heart fill="currentColor" /><span>星球</span></div>
              <p className="hero-copy">一个负责勇敢冲撞，一个负责温柔净化。<br />隔着很远，也能一起守住小星球。</p>
              <div className="menu-actions">
                <button className="primary-button" onClick={() => controllerRef.current?.startLocal()}>
                  <Users size={21} /><span><strong>同屏双人</strong><small>见面时，一部手机就能玩</small></span><span className="button-arrow">→</span>
                </button>
                <button className="secondary-button" onClick={() => { setMenu("remote"); setError(""); }}>
                  <Wifi size={21} /><span><strong>异地联机</strong><small>房间码直连，两台手机远程玩</small></span><span className="button-arrow">→</span>
                </button>
              </div>
              <div className="menu-footer"><span>无需下载</span><i /> <span>3 个短关卡</span><i /> <span>最高分 {ui.highScore.toLocaleString()}</span></div>
            </section>
            <div className="character-note note-coral"><b>粉面菜蛋</b><span>冲撞 · 破甲</span></div>
            <div className="character-note note-mint"><b>缺牙齿</b><span>净化 · 消弹</span></div>
          </main>
        )}

        {ui.phase === "title" && menu === "remote" && (
          <main className="menu-shell remote-shell">
            <section className="hero-card remote-card">
              <button className="icon-button back-button" onClick={backToMain} aria-label="返回"><ArrowLeft /></button>
              <div className="eyebrow"><Wifi size={14} /> 异地也能贴贴</div>
              <h1>今晚，星球见。</h1>
              <p className="hero-copy">一人创建房间，另一人输入 6 位房间码。<br />两台手机都需要保持页面打开。</p>
              <button className="primary-button" disabled={ui.connecting} onClick={() => void run(() => controllerRef.current!.host())}>
                <Link2 size={20} /><span><strong>{ui.connecting && ui.mode === "host" ? "正在创建…" : "创建我们的房间"}</strong><small>我来做房主，粉面菜蛋</small></span>
              </button>
              <div className="divider"><span>或者加入 TA</span></div>
              <label className="room-label" htmlFor="room-code">输入房间码</label>
              <input
                id="room-code" className="room-input" value={roomInput} maxLength={6} autoCapitalize="characters"
                placeholder="例如 A7K9Q2" onChange={(event) => setRoomInput(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                onKeyDown={(event) => { if (event.key === "Enter") void run(() => controllerRef.current!.join(roomInput)); }}
              />
              <button className="secondary-button join-button" disabled={ui.connecting || roomInput.length !== 6} onClick={() => void run(() => controllerRef.current!.join(roomInput))}>
                <Gamepad2 size={20} /><span><strong>{ui.connecting && ui.mode === "client" ? "正在连接…" : "加入房间"}</strong><small>我是缺牙齿，准备贴贴</small></span>
              </button>
              {error && <div className="error-box" role="alert">{error}</div>}
              <p className="privacy-note">点对点加密直连 · 不注册 · 不保存聊天记录<br />公共信令仅用于牵线，网络受限时可改玩同屏模式</p>
            </section>
          </main>
        )}

        {ui.phase === "lobby" && (
          <main className="menu-shell remote-shell">
            <section className="hero-card lobby-card">
              <div className="live-dot"><span /> {ui.connected ? "贴贴成功" : "房间已准备好"}</div>
              <h1>{ui.connected ? "两个人都到啦" : "把房间码发给 TA"}</h1>
              <div className="room-code" aria-label={`房间码 ${ui.room}`}>{ui.room.split("").map((char, index) => <span key={index}>{char}</span>)}</div>
              {ui.mode === "host" && qr && <img className="invite-qr" src={qr} alt="扫码加入贴贴星球房间" />}
              <div className="invite-actions">
                <button className="small-button" onClick={() => void copyInvite()}><Copy size={16} /> 复制邀请</button>
                <button className="small-button" onClick={() => void shareInvite()}><Share2 size={16} /> 发给 TA</button>
              </div>
              <div className="connection-status"><span className={ui.connected ? "status-ok" : "status-wait"} />{ui.networkStatus}</div>
              {ui.mode === "host" ? (
                <button className="primary-button" disabled={!ui.connected} onClick={() => controllerRef.current?.startOnline()}>
                  <Play size={20} fill="currentColor" /><span><strong>{ui.connected ? "开始我们的冒险" : "等待 TA 加入…"}</strong><small>准备好就出发</small></span>
                </button>
              ) : <div className="waiting-host"><span className="loading-hearts">♥ ♥</span> 等房主开始，马上就能玩</div>}
              {ui.mode === "client" && ui.connected && <div className="ping-label">当前延迟约 {ui.ping || "…"} ms</div>}
              {notice && <div className="notice-box">{notice}</div>}
              {error && <div className="error-box">{error}</div>}
              <button className="text-button" onClick={backToMain}><ArrowLeft size={15} /> 离开房间</button>
            </section>
          </main>
        )}

        {inGame && (
          <>
            <header className="game-hud">
              <div className="level-pill"><span>第 {ui.level + 1} 关</span><b>{ui.levelName.split(" · ")[1]}</b></div>
              <div className="hud-right">
                <div className="score-pill"><small>分数</small><b>{ui.score.toLocaleString()}</b>{ui.combo > 1 && <em>×{ui.combo}</em>}</div>
                <button className="icon-button hud-button" onClick={() => controllerRef.current?.toggleMute()} aria-label={ui.muted ? "打开声音" : "静音"}>{ui.muted ? <VolumeX /> : <Volume2 />}</button>
                <button className="icon-button hud-button" onClick={() => controllerRef.current?.pause()} aria-label="暂停"><Pause /></button>
              </div>
            </header>
            <div className="status-stack">
              <div className="hearts-row"><Heart fill="currentColor" /><div className="health-track"><div style={{ width: `${ui.hp / ui.maxHp * 100}%` }} /></div><b>{Math.ceil(ui.hp)}</b></div>
              <div className="bond-row"><span>贴贴能量</span><div className="bond-track"><div className={ui.bond >= 50 ? "charged" : ""} style={{ width: `${ui.bond}%` }} /></div><b>{Math.floor(ui.bond)}</b></div>
              <div className="objective-pill">{ui.level === 2 && boss ? `净化大 Emo · ${Math.ceil(boss.hp)} / ${boss.maxHp}` : `同色回忆 ${ui.collected}/${ui.quota} · 坏心情 ${aliveEnemies}`}</div>
              {tutorial && ui.phase === "playing" && <div className="tutorial-toast">{tutorial}</div>}
            </div>
            {ui.phase === "playing" && (
              <div className={`controls ${ui.mode === "local" ? "local" : "remote"}`}>
                {ui.mode === "local" ? (
                  <><PlayerControls player={0} ui={ui} controller={controllerRef.current!} /><PlayerControls player={1} ui={ui} controller={controllerRef.current!} /></>
                ) : <PlayerControls player={ui.localPlayer} ui={ui} controller={controllerRef.current!} compact />}
              </div>
            )}
            {ui.phase === "playing" && <div className="keyboard-hint">{ui.mode === "local" ? "WASD + 空格　/　方向键 + 回车" : "摇杆移动 · 技能键出招 · 靠近同时出招可合体"}</div>}
          </>
        )}

        {ui.phase === "levelclear" && (
          <div className="modal-backdrop">
            <section className="modal-card upgrade-modal">
              <div className="modal-icon">🌟</div><div className="eyebrow">第 {ui.level + 1} 关完成</div>
              <h2>配合得不错，各选一个祝福</h2><p>两边都选好，就会一起前往下一站</p>
              <div className="upgrade-columns">
                {([0, 1] as const).map((player) => {
                  const canPick = ui.mode === "local" || ui.localPlayer === player;
                  return <div className="upgrade-column" key={player}>
                    <h3 style={{ color: player === 0 ? "#e95980" : "#c77a18" }}>{player === 0 ? "⚡ 粉面菜蛋" : "🫧 缺牙齿"}</h3>
                    {upgradeOptions(player, ui.level).map((option) => <button
                      key={option.id} className={`upgrade-option ${ui.picks[player] === option.id ? "selected" : ""}`}
                      disabled={!canPick || !!ui.picks[player]} onClick={() => controllerRef.current?.chooseUpgrade(player, option.id)}>
                      <span className="upgrade-icon">{option.icon}</span><span><b>{option.title}</b><small>{option.description}</small></span>{ui.picks[player] === option.id && <Check size={17} />}
                    </button>)}
                    {!canPick && <small className="waiting-pick">{ui.picks[player] ? "TA 已选好" : "等 TA 选择…"}</small>}
                  </div>;
                })}
              </div>
            </section>
          </div>
        )}

        {(ui.phase === "paused" || ui.phase === "gameover" || ui.phase === "victory") && (
          <div className="modal-backdrop">
            <section className="modal-card result-card">
              <div className="modal-icon">{ui.phase === "victory" ? "💞" : ui.phase === "gameover" ? "🌧️" : "🌙"}</div>
              <div className="eyebrow">{ui.phase === "victory" ? "星球又亮起来了" : ui.phase === "gameover" ? "休息一下吧" : "暂停时间"}</div>
              <h2>{ui.phase === "victory" ? "你们守住了贴贴星球！" : ui.phase === "gameover" ? "再牵一次手，就能走得更远" : ui.connected === false && ui.mode !== "local" ? "TA 暂时走丢了" : "星球在等你们"}</h2>
              <p>{ui.phase === "victory" ? "异地有距离，默契没有。" : ui.phase === "gameover" ? "试试一人引开敌人，另一人拾取星星。" : ui.networkStatus || "喝口水，准备好再继续。"}</p>
              {ui.phase !== "paused" && <div className="result-score"><span>本次得分</span><b>{ui.score.toLocaleString()}</b><small>最高 {Math.max(ui.highScore, ui.score).toLocaleString()}</small></div>}
              {ui.phase === "paused" && ui.connected === false && ui.mode !== "local" ? (
                <button className="primary-button" onClick={backToMain}><HomeIcon size={19} /><span><strong>返回首页重新联机</strong></span></button>
              ) : <>
                <button className="primary-button" onClick={() => ui.phase === "paused" ? controllerRef.current?.resume() : controllerRef.current?.restart()}>
                  {ui.phase === "paused" ? <Play size={19} fill="currentColor" /> : <RotateCcw size={19} />}<span><strong>{ui.phase === "paused" ? "继续贴贴" : ui.mode === "client" ? "请房主再来一局" : "再来一局"}</strong></span>
                </button>
                <button className="small-button result-home" onClick={backToMain}><HomeIcon size={16} /> 返回首页</button>
              </>}
            </section>
          </div>
        )}

        {!inGame && <button className="global-mute icon-button" onClick={() => controllerRef.current?.toggleMute()} aria-label={ui.muted ? "打开声音" : "静音"}>
          {ui.muted ? <VolumeX /> : <Volume2 />}
        </button>}
      </div>
    </div>
  );
}
