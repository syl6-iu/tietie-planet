import { describe, expect, it } from "vitest";
import { World } from "./world";
import type { InputState } from "./types";

const idle: InputState = { x: 0, z: 0, action: false };
const inputs = (a: InputState = idle, b: InputState = idle): [InputState, InputState] => [a, b];

describe("贴贴星球核心规则", () => {
  it("开始游戏后生成两人、同色回忆和敌人", () => {
    const world = new World(42);
    world.startRun();
    expect(world.phase).toBe("playing");
    expect(world.players).toHaveLength(2);
    expect(world.shards.filter((item) => !item.collected)).toHaveLength(6);
    expect(world.enemies.filter((item) => !item.dead)).toHaveLength(3);
  });

  it("W/摇杆向上对应世界 z 负方向", () => {
    const world = new World(42);
    world.startRun();
    const before = world.players[0].z;
    world.update(1 / 60, inputs({ x: 0, z: 1, action: false }));
    expect(world.players[0].z).toBeLessThan(before);
  });

  it("回忆只能由对应颜色的玩家拾取", () => {
    const world = new World(42);
    world.startRun();
    const shard = world.shards.find((item) => !item.collected)!;
    const wrong = world.players[1 - shard.owner];
    wrong.x = shard.x; wrong.z = shard.z;
    world.update(1 / 60, inputs());
    expect(shard.collected).toBe(false);
    const owner = world.players[shard.owner];
    owner.x = shard.x; owner.z = shard.z;
    world.update(1 / 60, inputs());
    expect(shard.collected).toBe(true);
    expect(world.collected).toBe(1);
  });

  it("冲撞和净化都有冷却，净化可以消除弹体", () => {
    const world = new World(42);
    world.startRun();
    world.update(1 / 60, inputs({ x: 0, z: 0, action: true }));
    expect(world.players[0].cooldown).toBeGreaterThan(1);
    expect(world.players[0].actionTime).toBeGreaterThan(0);
    const projectile = world.projectiles[0];
    Object.assign(projectile, { dead: false, x: world.players[1].x, z: world.players[1].z, life: 5 });
    world.update(1 / 60, inputs(idle, { x: 0, z: 0, action: true }));
    expect(projectile.dead).toBe(true);
    expect(world.players[1].cooldown).toBeGreaterThan(2);
  });

  it("两人靠近、能量足够且同时出招会触发合体", () => {
    const world = new World(42);
    world.startRun();
    world.bond = 100;
    world.players[0].x = 0; world.players[0].z = 0;
    world.players[1].x = 1; world.players[1].z = 0;
    const score = world.score;
    world.update(1 / 60, inputs({ x: 0, z: 0, action: true }, { x: 0, z: 0, action: true }));
    expect(world.bond).toBeLessThanOrEqual(51);
    expect(world.score).toBeGreaterThanOrEqual(score + 150);
    expect(world.lastEvent).toBe("combo");
  });

  it("双方各选一次祝福后进入下一关", () => {
    const world = new World(42);
    world.startRun();
    for (const enemy of world.enemies) enemy.dead = true;
    for (const shard of world.shards) shard.collected = true;
    world.collected = world.quota;
    world.update(1 / 60, inputs());
    expect(world.phase).toBe("levelclear");
    expect(world.chooseUpgrade(0, "dash-cooldown")).toBe(true);
    expect(world.phase).toBe("levelclear");
    world.chooseUpgrade(1, "pulse-radius");
    expect(world.phase).toBe("playing");
    expect(world.level).toBe(1);
  });

  it("Boss 被净化后进入胜利结算", () => {
    const world = new World(42);
    world.startRun();
    world.startLevel(2);
    const boss = world.enemies.find((item) => item.kind === "boss")!;
    boss.dead = true;
    world.update(1 / 60, inputs());
    expect(world.phase).toBe("victory");
    expect(world.score).toBeGreaterThan(0);
  });

  it("联机快照保留实体 ID 并同步关键状态", () => {
    const host = new World(42);
    host.startRun();
    host.update(1 / 60, inputs({ x: 1, z: 0, action: false }));
    const guest = new World(99);
    guest.applySnapshot(host.snapshot());
    expect(guest.phase).toBe("playing");
    expect(guest.level).toBe(0);
    expect(guest.players[0].tx).toBe(host.players[0].x);
    expect(guest.enemies.filter((item) => !item.dead).map((item) => item.id).sort((a, b) => a - b)).toEqual(host.enemies.filter((item) => !item.dead).map((item) => item.id).sort((a, b) => a - b));
  });
});
