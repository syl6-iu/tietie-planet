import type { UpgradeOption } from "./types";

export const INPUT_CONFIG = {
  MOUSE_SENS_X: 0.0026,
  MOUSE_SENS_Y: 0.0022,
  INVERT_X: false,
  INVERT_Y: false,
} as const;

export const WORLD = {
  ARENA_RADIUS: 8.2,
  PLAYER_RADIUS: 0.48,
  PLAYER_SPEED: 4.4,
  FIXED_STEP: 1 / 60,
  SNAPSHOT_RATE: 1 / 20,
  UI_RATE: 1 / 10,
  MAX_ENEMIES: 24,
  MAX_PROJECTILES: 64,
  MAX_SHARDS: 24,
  MAX_PARTICLES: 180,
  MAX_RINGS: 12,
  DASH_COOLDOWN: 2.2,
  PULSE_COOLDOWN: 3.0,
  BOND_RANGE: 3.4,
  LINK_MAX_RANGE: 5.8,
} as const;

export const COLORS = {
  background: 0x17152f,
  island: 0x8ed7b5,
  islandEdge: 0x6077a8,
  coral: 0xff7697,
  coralDark: 0xd94f7c,
  mint: 0xffc54f,
  mintDark: 0xe58a2d,
  gold: 0xffd66b,
  ink: 0x302b50,
  gloom: 0x51456f,
  boss: 0x7b4d93,
  white: 0xfffbff,
} as const;

export const LEVELS = [
  {
    name: "初遇 · 星光草坡",
    quota: 6,
    shards: 6,
    enemies: { chaser: 3, shooter: 0, tank: 0, boss: 0 },
    tip: "捡起同色星星，一起净化坏心情",
  },
  {
    name: "分担 · 晚风花园",
    quota: 8,
    shards: 8,
    enemies: { chaser: 5, shooter: 2, tank: 1, boss: 0 },
    tip: "冲撞破甲，净化弹体，爱心线也能伤敌",
  },
  {
    name: "守护 · 心动之巅",
    quota: 0,
    shards: 0,
    enemies: { chaser: 2, shooter: 0, tank: 0, boss: 1 },
    tip: "躲开弹幕，抓住 Boss 被撞晕的时机输出",
  },
] as const;

export const UPGRADES: [UpgradeOption[], UpgradeOption[]] = [
  [
    { id: "dash-cooldown", icon: "⚡", title: "勇气加速", description: "冲撞冷却缩短 25%" },
    { id: "dash-power", icon: "💥", title: "大力贴贴", description: "冲撞伤害提高，撞飞更远" },
    { id: "shared-heart", icon: "💗", title: "多一颗心", description: "生命上限 +20，并立即恢复" },
  ],
  [
    { id: "pulse-radius", icon: "🫧", title: "温柔扩散", description: "净化范围扩大 30%" },
    { id: "link-power", icon: "💞", title: "心有灵犀", description: "爱心线伤害提高 60%" },
    { id: "shared-heart", icon: "💗", title: "多一颗心", description: "生命上限 +20，并立即恢复" },
  ],
];

export function upgradeOptions(player: 0 | 1, level: number): UpgradeOption[] {
  const options = UPGRADES[player];
  if (level === 1) return options;
  return [options[1], options[2], options[0]];
}
