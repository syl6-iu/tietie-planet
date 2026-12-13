import { Peer } from "peerjs";
import type { DataConnection } from "peerjs";
import type { NetworkMessage } from "./types";

const PREFIX = "tietie-planet-v1-";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

export interface NetworkEvents {
  onConnected(): void;
  onData(message: NetworkMessage): void;
  onClose(): void;
  onStatus(status: string): void;
}

function roomCode(): string {
  const values = new Uint32Array(6);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => ALPHABET[value % ALPHABET.length]).join("");
}

function friendlyError(error: { type?: string }): string {
  const type = String(error.type ?? "");
  if (type === "peer-unavailable") return "没找到这个房间，请确认房主保持页面打开";
  if (type === "network" || type === "server-error" || type === "socket-error") return "信令服务暂时不可用，请稍后重试或玩同屏模式";
  if (type === "webrtc") return "当前网络无法建立直连，可换网络重试或玩同屏模式";
  if (type === "browser-incompatible") return "当前浏览器不支持 WebRTC，请用新版 Safari 或 Chrome";
  return "连接失败，请重试";
}

export class NetworkManager {
  private peer: Peer | null = null;
  private connection: DataConnection | null = null;
  private events: NetworkEvents;
  room = "";
  role: "host" | "client" | null = null;
  private intentionalClose = false;

  constructor(events: NetworkEvents) { this.events = events; }

  get connected(): boolean { return this.connection?.open ?? false; }

  async host(): Promise<string> {
    this.close();
    this.intentionalClose = false;
    this.role = "host";
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = roomCode();
      try {
        await this.openPeer(PREFIX + code.toLowerCase());
        this.room = code;
        return code;
      } catch (error) {
        lastError = error;
        if (!(error instanceof Error) || error.message !== "unavailable-id") break;
      }
    }
    this.close();
    throw lastError instanceof Error ? lastError : new Error("无法创建房间");
  }

  async join(code: string): Promise<void> {
    this.close();
    this.intentionalClose = false;
    this.role = "client";
    this.room = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (this.room.length !== 6) throw new Error("房间码是 6 位字母或数字");
    await this.openPeer();
    await new Promise<void>((resolve, reject) => {
      if (!this.peer) { reject(new Error("连接尚未初始化")); return; }
      const connection = this.peer.connect(PREFIX + this.room.toLowerCase(), { reliable: true });
      this.connection = connection;
      let settled = false;
      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        connection.close();
        reject(new Error("连接超时，请确认房间码和网络"));
      }, 15000);
      connection.on("open", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.bindConnection(connection);
        this.events.onConnected();
        resolve();
      });
      connection.on("close", () => {
        clearTimeout(timeout);
        if (!settled) { settled = true; reject(new Error("房间已关闭")); }
      });
      connection.on("error", (error) => {
        clearTimeout(timeout);
        if (!settled) { settled = true; reject(new Error(friendlyError(error))); }
      });
    });
  }

  private openPeer(id?: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.events.onStatus("正在连接联机服务…");
      const peer = id ? new Peer(id, { debug: 0, config: { iceServers: ICE_SERVERS } }) : new Peer({ debug: 0, config: { iceServers: ICE_SERVERS } });
      this.peer = peer;
      let settled = false;
      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        peer.destroy();
        reject(new Error("联机服务连接超时，请稍后重试"));
      }, 15000);
      peer.on("open", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (this.role === "host") {
          peer.on("connection", (connection) => {
            if (this.connection?.open) { connection.close(); return; }
            this.connection = connection;
            connection.on("open", () => {
              this.bindConnection(connection);
              this.events.onConnected();
            });
          });
        }
        resolve();
      });
      peer.on("error", (error) => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          reject(new Error(String(error.type) === "unavailable-id" ? "unavailable-id" : friendlyError(error)));
        } else {
          this.events.onStatus(friendlyError(error));
        }
      });
      peer.on("disconnected", () => {
        if (!this.intentionalClose && !peer.destroyed) {
          this.events.onStatus("信令连接中断，正在尝试恢复…");
          try { peer.reconnect(); } catch { /* existing P2P connection can remain alive */ }
        }
      });
    });
  }

  private bindConnection(connection: DataConnection): void {
    connection.on("data", (data) => this.events.onData(data as NetworkMessage));
    connection.on("close", () => { if (!this.intentionalClose) this.events.onClose(); });
    connection.on("error", (error) => this.events.onStatus(friendlyError(error)));
    this.events.onStatus("已连接，游戏数据正在两台手机间直连");
  }

  send(message: NetworkMessage): void {
    if (this.connection?.open) {
      try { this.connection.send(message); } catch { this.events.onStatus("发送失败，正在等待连接恢复"); }
    }
  }

  close(): void {
    this.intentionalClose = true;
    try { this.connection?.close(); } catch { /* already closed */ }
    try { this.peer?.destroy(); } catch { /* already destroyed */ }
    this.connection = null;
    this.peer = null;
    this.room = "";
    this.role = null;
  }
}
