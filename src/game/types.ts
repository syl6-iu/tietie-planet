export type Phase = "title" | "lobby" | "playing" | "paused" | "levelclear" | "victory" | "gameover";
export type GameMode = "local" | "host" | "client";
export type EnemyKind = "chaser" | "shooter" | "tank" | "boss";

export interface InputState {
  x: number;
  z: number;
  action: boolean;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingX: number;
  facingZ: number;
  cooldown: number;
  actionTime: number;
  invulnerable: number;
  hurtTime: number;
  upgrade: string;
  tx?: number;
  tz?: number;
}

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  touchCooldown: number;
  stun: number;
  armor: number;
  hitTime: number;
  phase: number;
  dead: boolean;
  tx?: number;
  tz?: number;
}

export interface ShardState {
  id: number;
  owner: 0 | 1;
  x: number;
  z: number;
  phase: number;
  collected: boolean;
  tx?: number;
  tz?: number;
}

export interface ProjectileState {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  dead: boolean;
  tx?: number;
  tz?: number;
}

export interface ParticleState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: number;
}

export interface RingState {
  x: number;
  z: number;
  life: number;
  maxLife: number;
  color: number;
  size: number;
}

export interface UpgradeOption {
  id: string;
  icon: string;
  title: string;
  description: string;
}

export interface WorldSnapshot {
  phase: Phase;
  level: number;
  levelName: string;
  players: PlayerState[];
  enemies: EnemyState[];
  shards: ShardState[];
  projectiles: ProjectileState[];
  hp: number;
  maxHp: number;
  bond: number;
  score: number;
  combo: number;
  collected: number;
  quota: number;
  elapsed: number;
  levelElapsed: number;
  picks: [string | null, string | null];
  eventSeq: number;
  lastEvent: string;
  seed: number;
}

export interface UIState extends WorldSnapshot {
  mode: GameMode | null;
  room: string;
  connected: boolean;
  connecting: boolean;
  networkStatus: string;
  ping: number;
  muted: boolean;
  highScore: number;
  localPlayer: 0 | 1;
}

export interface NetworkInputMessage {
  type: "input";
  input: InputState;
}

export interface NetworkCommandMessage {
  type: "command";
  command: "upgrade" | "restart" | "pause";
  value?: string;
}

export interface NetworkPingMessage {
  type: "ping" | "pong";
  time: number;
}

export type NetworkMessage = NetworkInputMessage | NetworkCommandMessage | NetworkPingMessage | {
  type: "snapshot";
  snapshot: WorldSnapshot;
};

export interface GameController {
  startLocal(): void;
  host(): Promise<string>;
  join(room: string): Promise<void>;
  startOnline(): void;
  cancelNetwork(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  toTitle(): void;
  setTouch(player: 0 | 1, x: number, z: number): void;
  triggerAction(player: 0 | 1): void;
  chooseUpgrade(player: 0 | 1, id: string): void;
  toggleMute(): boolean;
}

export interface GameHooks {
  onUI(state: UIState): void;
}
