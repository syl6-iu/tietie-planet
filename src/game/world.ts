import { COLORS, LEVELS, WORLD } from "./config";
import type {
  EnemyKind, EnemyState, InputState, ParticleState, Phase, PlayerState,
  ProjectileState, RingState, ShardState, WorldSnapshot,
} from "./types";

function mulberry32(seed: number): () => number {
  return () => {
    let value = seed += 0x6d2b79f5;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const distance = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);

function makePlayer(x: number, z: number): PlayerState {
  return { x, z, vx: 0, vz: 0, facingX: 0, facingZ: -1, cooldown: 0, actionTime: 0, invulnerable: 0, hurtTime: 0, upgrade: "" };
}

function makeEnemy(id: number): EnemyState {
  return { id, kind: "chaser", x: 0, z: 0, vx: 0, vz: 0, hp: 1, maxHp: 1, cooldown: 0, touchCooldown: 0, stun: 0, armor: 0, hitTime: 0, phase: 0, dead: true };
}

function makeShard(id: number): ShardState {
  return { id, owner: 0, x: 0, z: 0, phase: 0, collected: true };
}

function makeProjectile(id: number): ProjectileState {
  return { id, x: 0, z: 0, vx: 0, vz: 0, life: 0, dead: true };
}

export class World {
  phase: Phase = "title";
  level = 0;
  players = [makePlayer(-1.5, 1), makePlayer(1.5, 1)];
  enemies = Array.from({ length: WORLD.MAX_ENEMIES }, (_, id) => makeEnemy(id));
  shards = Array.from({ length: WORLD.MAX_SHARDS }, (_, id) => makeShard(id));
  projectiles = Array.from({ length: WORLD.MAX_PROJECTILES }, (_, id) => makeProjectile(id));
  particles: ParticleState[] = Array.from({ length: WORLD.MAX_PARTICLES }, () => ({ x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, color: 0xffffff }));
  rings: RingState[] = Array.from({ length: WORLD.MAX_RINGS }, () => ({ x: 0, z: 0, life: 0, maxLife: 1, color: 0xffffff, size: 1 }));
  hp = 100;
  maxHp = 100;
  bond = 25;
  score = 0;
  combo = 1;
  collected = 0;
  quota: number = LEVELS[0].quota;
  elapsed = 0;
  levelElapsed = 0;
  picks: [string | null, string | null] = [null, null];
  events: string[] = [];
  eventSeq = 0;
  lastEvent = "";
  seed: number;
  highScore = 0;
  private rng: () => number;
  private comboTimer = 0;
  private shake = 0;
  private nextEntityId = 100;
  private dashCooldownScale = 1;
  private dashPower = 1;
  private pulseRadiusScale = 1;
  private linkPower = 1;
  private enemyId = 0;
  private shardId = 0;
  private projectileId = 0;
  private lastComboAt = -10;

  constructor(seed = 20261213) {
    this.seed = seed;
    this.rng = mulberry32(seed);
  }

  get levelName(): string { return LEVELS[this.level]?.name ?? LEVELS[0].name; }
  get cameraShake(): number { return this.shake; }

  startRun(): void {
    this.hp = this.maxHp = 100;
    this.bond = 25;
    this.score = 0;
    this.combo = 1;
    this.elapsed = 0;
    this.dashCooldownScale = this.dashPower = this.pulseRadiusScale = this.linkPower = 1;
    this.startLevel(0);
  }

  startLevel(level: number): void {
    this.level = level;
    this.phase = "playing";
    this.levelElapsed = 0;
    this.collected = 0;
    this.quota = LEVELS[level].quota;
    this.picks = [null, null];
    this.players[0] = makePlayer(-1.5, 1.4);
    this.players[1] = makePlayer(1.5, 1.4);
    for (const enemy of this.enemies) enemy.dead = true;
    for (const shard of this.shards) shard.collected = true;
    for (const projectile of this.projectiles) projectile.dead = true;
    for (const particle of this.particles) particle.life = 0;
    for (const ring of this.rings) ring.life = 0;
    this.rng = mulberry32(this.seed + level * 7919);
    const config = LEVELS[level];
    let index = 0;
    for (const kind of ["chaser", "shooter", "tank", "boss"] as const) {
      for (let count = 0; count < config.enemies[kind]; count++) {
        this.spawnEnemy(kind, index++, config.enemies[kind]);
      }
    }
    for (let i = 0; i < config.shards; i++) {
      const angle = (i / Math.max(1, config.shards)) * Math.PI * 2 + 0.35;
      const radius = 3.3 + (i % 3) * 1.35;
      this.spawnShard((i % 2) as 0 | 1, Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    this.emit("start");
  }

  private spawnEnemy(kind: EnemyKind, index: number, total: number): void {
    const enemy = this.enemies.find((item) => item.dead);
    if (!enemy) return;
    const angle = (index / Math.max(1, total)) * Math.PI * 2 + this.rng() * 0.7 + 2.4;
    const radius = kind === "boss" ? 0 : 5.6 + this.rng() * 1.5;
    enemy.kind = kind;
    enemy.x = Math.cos(angle) * radius;
    enemy.z = kind === "boss" ? -3.2 : Math.sin(angle) * radius;
    enemy.vx = enemy.vz = 0;
    enemy.maxHp = enemy.hp = kind === "chaser" ? 30 : kind === "shooter" ? 42 : kind === "tank" ? 75 : 260;
    enemy.cooldown = 1.4 + this.rng() * 1.4;
    enemy.touchCooldown = 0;
    enemy.stun = enemy.hitTime = 0;
    enemy.armor = kind === "tank" ? 1 : 0;
    enemy.phase = this.rng() * Math.PI * 2;
    enemy.dead = false;
    enemy.id = this.enemyId++;
  }

  private spawnShard(owner: 0 | 1, x: number, z: number): void {
    const shard = this.shards.find((item) => item.collected);
    if (!shard) return;
    shard.id = this.shardId++;
    shard.owner = owner;
    shard.x = x;
    shard.z = z;
    shard.phase = this.rng() * Math.PI * 2;
    shard.collected = false;
  }

  private spawnProjectile(x: number, z: number, vx: number, vz: number): void {
    const projectile = this.projectiles.find((item) => item.dead);
    if (!projectile) return;
    projectile.id = this.projectileId++;
    projectile.x = x;
    projectile.z = z;
    projectile.vx = vx;
    projectile.vz = vz;
    projectile.life = 5;
    projectile.dead = false;
  }

  update(dt: number, inputs: [InputState, InputState]): void {
    this.updateEffects(dt);
    this.shake = Math.max(0, this.shake - dt * 2.8);
    if (this.phase !== "playing") return;
    this.elapsed += dt;
    this.levelElapsed += dt;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 1;

    for (let i = 0; i < 2; i++) this.updatePlayer(i as 0 | 1, inputs[i], dt);
    const playerDistance = distance(this.players[0].x, this.players[0].z, this.players[1].x, this.players[1].z);
    if (playerDistance < WORLD.BOND_RANGE) this.bond = clamp(this.bond + dt * 11, 0, 100);
    this.updateEnemies(dt, playerDistance);
    this.updateProjectiles(dt);
    this.updateShards(dt);
    this.checkEnd();
  }

  netUpdate(dt: number): void {
    this.updateEffects(dt);
    const smoothing = 1 - Math.exp(-dt * 15);
    for (const player of this.players) {
      if (player.tx !== undefined) player.x += (player.tx - player.x) * smoothing;
      if (player.tz !== undefined) player.z += (player.tz - player.z) * smoothing;
    }
    for (const list of [this.enemies, this.shards, this.projectiles]) {
      for (const item of list) {
        if (item.tx !== undefined) item.x += (item.tx - item.x) * smoothing;
        if (item.tz !== undefined) item.z += (item.tz - item.z) * smoothing;
      }
    }
  }

  private updatePlayer(index: 0 | 1, input: InputState, dt: number): void {
    const player = this.players[index];
    player.cooldown = Math.max(0, player.cooldown - dt);
    player.actionTime = Math.max(0, player.actionTime - dt);
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.hurtTime = Math.max(0, player.hurtTime - dt);
    const length = Math.hypot(input.x, input.z);
    if (length > 0.08) {
      player.facingX = input.x / Math.max(1, length);
      player.facingZ = -input.z / Math.max(1, length);
    }
    if (input.action && player.cooldown <= 0) this.useAbility(index);
    if (index === 0 && player.actionTime > 0) {
      player.vx = player.facingX * 14.5;
      player.vz = player.facingZ * 14.5;
    } else {
      const speed = WORLD.PLAYER_SPEED * (player.upgrade.includes("speed") ? 1.15 : 1);
      player.vx = input.x * speed;
      player.vz = -input.z * speed;
    }
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    this.clampToArena(player, WORLD.ARENA_RADIUS - 0.55);
  }

  private useAbility(index: 0 | 1): void {
    const player = this.players[index];
    const other = this.players[1 - index];
    if (index === 0) {
      player.cooldown = WORLD.DASH_COOLDOWN * this.dashCooldownScale;
      player.actionTime = 0.28;
      player.invulnerable = 0.4;
      this.emit("dash");
      this.spawnRing(player.x, player.z, COLORS.coral, 0.8, 0.24);
    } else {
      player.cooldown = WORLD.PULSE_COOLDOWN;
      player.actionTime = 0.32;
      const radius = 2.7 * this.pulseRadiusScale;
      this.emit("pulse");
      this.spawnRing(player.x, player.z, COLORS.mint, radius, 0.42);
      for (const projectile of this.projectiles) {
        if (!projectile.dead && distance(player.x, player.z, projectile.x, projectile.z) < radius) {
          projectile.dead = true;
          this.spawnParticles(projectile.x, 0.5, projectile.z, COLORS.mint, 3);
        }
      }
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.stun > 0 || distance(player.x, player.z, enemy.x, enemy.z) > radius) continue;
        if (enemy.armor > 0) { enemy.hitTime = 0.15; this.emit("shield"); continue; }
        this.damageEnemy(enemy, 20, 0.65);
      }
    }
    const near = distance(player.x, player.z, other.x, other.z) < 3.8;
    if (near && other.actionTime > 0 && this.bond >= 50 && this.elapsed - this.lastComboAt > 1) {
      this.lastComboAt = this.elapsed;
      this.bond -= 50;
      this.hp = Math.min(this.maxHp, this.hp + 6);
      const x = (player.x + other.x) / 2;
      const z = (player.z + other.z) / 2;
      this.spawnRing(x, z, COLORS.gold, 5.2, 0.65);
      this.spawnParticles(x, 0.8, z, COLORS.gold, 22);
      for (const enemy of this.enemies) {
        if (!enemy.dead && distance(x, z, enemy.x, enemy.z) < 5.2) {
          if (enemy.armor > 0) enemy.armor = 0;
          this.damageEnemy(enemy, 48, 1.1);
        }
      }
      for (const projectile of this.projectiles) projectile.dead = true;
      this.score += 150;
      this.shake = 0.55;
      this.emit("combo");
    }
  }

  private updateEnemies(dt: number, playerDistance: number): void {
    const linkActive = this.bond >= 20 && playerDistance <= WORLD.LINK_MAX_RANGE && playerDistance > 0.2;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      enemy.cooldown -= dt;
      enemy.touchCooldown = Math.max(0, enemy.touchCooldown - dt);
      enemy.hitTime = Math.max(0, enemy.hitTime - dt);
      enemy.stun = Math.max(0, enemy.stun - dt);
      enemy.phase += dt;
      const target = this.nearestPlayer(enemy.x, enemy.z);
      const dx = target.x - enemy.x;
      const dz = target.z - enemy.z;
      const length = Math.max(0.001, Math.hypot(dx, dz));
      if (enemy.stun <= 0) {
        if (enemy.kind === "chaser") {
          enemy.vx = dx / length * 1.55;
          enemy.vz = dz / length * 1.55;
        } else if (enemy.kind === "tank") {
          enemy.vx = dx / length * 0.86;
          enemy.vz = dz / length * 0.86;
        } else if (enemy.kind === "shooter") {
          const direction = length < 4.3 ? -1 : length > 6 ? 1 : 0;
          enemy.vx = dx / length * direction * 1.05 + -dz / length * 0.35;
          enemy.vz = dz / length * direction * 1.05 + dx / length * 0.35;
          if (enemy.cooldown <= 0) {
            this.spawnProjectile(enemy.x, enemy.z, dx / length * 3.5, dz / length * 3.5);
            enemy.cooldown = 2.35;
            this.emit("shoot");
          }
        } else {
          const rage = enemy.hp < enemy.maxHp * 0.5 ? 1.3 : 1;
          enemy.vx = dx / length * 0.75 * rage;
          enemy.vz = dz / length * 0.75 * rage;
          if (enemy.cooldown <= 0) {
            const bullets = enemy.hp < enemy.maxHp * 0.5 ? 10 : 8;
            for (let i = 0; i < bullets; i++) {
              const angle = i / bullets * Math.PI * 2 + enemy.phase * 0.35;
              this.spawnProjectile(enemy.x, enemy.z, Math.cos(angle) * 3.0 * rage, Math.sin(angle) * 3.0 * rage);
            }
            enemy.cooldown = 2.6 / rage;
            this.spawnRing(enemy.x, enemy.z, COLORS.boss, 1.4, 0.35);
            this.emit("shoot");
          }
        }
        enemy.x += enemy.vx * dt;
        enemy.z += enemy.vz * dt;
        this.clampToArena(enemy, WORLD.ARENA_RADIUS - 0.3);
      } else {
        enemy.x += enemy.vx * dt * 0.2;
        enemy.z += enemy.vz * dt * 0.2;
      }

      const dasher = this.players[0];
      if (dasher.actionTime > 0 && distance(dasher.x, dasher.z, enemy.x, enemy.z) < (enemy.kind === "boss" ? 1.5 : 1.0) && enemy.stun <= 0) {
        if (enemy.armor > 0) {
          enemy.armor = 0;
          enemy.stun = 0.8;
          this.spawnParticles(enemy.x, 0.7, enemy.z, COLORS.gold, 10);
          this.emit("shield");
        } else {
          this.damageEnemy(enemy, 25 * this.dashPower, enemy.kind === "boss" ? 1.25 : 0.55);
          enemy.vx = dasher.facingX * 7 * this.dashPower;
          enemy.vz = dasher.facingZ * 7 * this.dashPower;
        }
        this.shake = Math.max(this.shake, 0.25);
      }

      if (linkActive && this.pointToSegment(enemy.x, enemy.z, this.players[0], this.players[1]) < 0.42) {
        this.damageEnemy(enemy, 7 * this.linkPower * (enemy.armor > 0 ? 0.2 : 1) * dt, 0);
        this.bond = Math.max(0, this.bond - dt * 0.65);
      }

      for (let i = 0; i < 2; i++) {
        const player = this.players[i];
        if (enemy.touchCooldown <= 0 && player.invulnerable <= 0 && distance(player.x, player.z, enemy.x, enemy.z) < (enemy.kind === "boss" ? 1.35 : 0.82)) {
          enemy.touchCooldown = 0.9;
          player.hurtTime = 0.4;
          player.invulnerable = 0.7;
          this.hurt(enemy.kind === "boss" ? 12 : 8);
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (const projectile of this.projectiles) {
      if (projectile.dead) continue;
      projectile.life -= dt;
      projectile.x += projectile.vx * dt;
      projectile.z += projectile.vz * dt;
      if (projectile.life <= 0 || Math.hypot(projectile.x, projectile.z) > WORLD.ARENA_RADIUS + 1) {
        projectile.dead = true;
        continue;
      }
      for (const player of this.players) {
        if (player.invulnerable <= 0 && distance(player.x, player.z, projectile.x, projectile.z) < 0.55) {
          projectile.dead = true;
          player.hurtTime = 0.4;
          player.invulnerable = 0.7;
          this.hurt(7);
          break;
        }
      }
    }
  }

  private updateShards(dt: number): void {
    for (const shard of this.shards) {
      if (shard.collected) continue;
      shard.phase += dt * 2;
      const player = this.players[shard.owner];
      if (distance(player.x, player.z, shard.x, shard.z) < 0.78) {
        shard.collected = true;
        this.collected++;
        this.score += 100 * this.combo;
        this.bond = clamp(this.bond + 8, 0, 100);
        this.spawnParticles(shard.x, 0.7, shard.z, shard.owner === 0 ? COLORS.coral : COLORS.mint, 9);
        this.emit("pickup");
      }
    }
  }

  private damageEnemy(enemy: EnemyState, amount: number, stun: number): void {
    if (enemy.dead) return;
    enemy.hp -= amount;
    enemy.hitTime = 0.12;
    if (stun > 0) enemy.stun = Math.max(enemy.stun, stun);
    if (amount > 2) this.emit("hit");
    if (enemy.hp <= 0) {
      enemy.dead = true;
      this.combo = Math.min(5, this.combo + 1);
      this.comboTimer = 4;
      this.score += (enemy.kind === "boss" ? 1500 : enemy.kind === "tank" ? 180 : 80) * this.combo;
      this.bond = clamp(this.bond + (enemy.kind === "boss" ? 30 : 4), 0, 100);
      this.spawnParticles(enemy.x, enemy.kind === "boss" ? 1.5 : 0.7, enemy.z, enemy.kind === "boss" ? COLORS.gold : COLORS.gloom, enemy.kind === "boss" ? 40 : 12);
      this.spawnRing(enemy.x, enemy.z, COLORS.gold, enemy.kind === "boss" ? 4 : 1.3, 0.45);
      this.shake = Math.max(this.shake, enemy.kind === "boss" ? 0.8 : 0.2);
      this.emit(enemy.kind === "boss" ? "bossDown" : "enemyDown");
    }
  }

  private hurt(amount: number): void {
    this.hp = Math.max(0, this.hp - amount);
    for (const player of this.players) player.invulnerable = Math.max(player.invulnerable, 0.75);
    this.combo = 1;
    this.shake = Math.max(this.shake, 0.4);
    this.spawnParticles(this.players[0].x, 0.6, this.players[0].z, COLORS.coral, 4);
    this.emit("hurt");
    if (this.hp <= 0) {
      this.phase = "gameover";
      this.emit("lose");
    }
  }

  private checkEnd(): void {
    if (this.phase !== "playing") return;
    if (this.level === 2) {
      const boss = this.enemies.find((enemy) => enemy.kind === "boss");
      if (boss?.dead) {
        this.phase = "victory";
        this.score += Math.round(this.hp * 10 + Math.max(0, 180 - this.elapsed) * 5);
        this.emit("win");
      }
      return;
    }
    const alive = this.enemies.some((enemy) => !enemy.dead);
    if (!alive && this.collected >= this.quota) {
      this.phase = "levelclear";
      this.score += Math.round(this.hp * 2);
      this.emit("win");
    }
  }

  chooseUpgrade(player: 0 | 1, id: string): boolean {
    if (this.phase !== "levelclear" || this.picks[player]) return false;
    this.picks[player] = id;
    if (id === "dash-cooldown") this.dashCooldownScale *= 0.75;
    if (id === "dash-power") this.dashPower *= 1.35;
    if (id === "pulse-radius") this.pulseRadiusScale *= 1.3;
    if (id === "link-power") this.linkPower *= 1.6;
    if (id === "shared-heart") {
      this.maxHp += 20;
      this.hp = Math.min(this.maxHp, this.hp + 30);
    }
    this.players[player].upgrade = id;
    this.emit("ui");
    if (this.picks[0] && this.picks[1]) {
      this.hp = Math.min(this.maxHp, this.hp + 12);
      this.startLevel(this.level + 1);
    }
    return true;
  }

  private nearestPlayer(x: number, z: number): PlayerState {
    return distance(x, z, this.players[0].x, this.players[0].z) < distance(x, z, this.players[1].x, this.players[1].z) ? this.players[0] : this.players[1];
  }

  private clampToArena(entity: { x: number; z: number }, radius: number): void {
    const length = Math.hypot(entity.x, entity.z);
    if (length > radius) {
      entity.x = entity.x / length * radius;
      entity.z = entity.z / length * radius;
    }
  }

  private pointToSegment(x: number, z: number, a: PlayerState, b: PlayerState): number {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSq = dx * dx + dz * dz;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / Math.max(0.001, lengthSq), 0, 1);
    return Math.hypot(x - (a.x + t * dx), z - (a.z + t * dz));
  }

  private emit(event: string): void {
    this.events.push(event);
    this.eventSeq++;
    this.lastEvent = event;
  }

  private spawnParticles(x: number, y: number, z: number, color: number, count: number): void {
    let spawned = 0;
    for (const particle of this.particles) {
      if (particle.life > 0) continue;
      const angle = this.rng() * Math.PI * 2;
      const speed = 1.2 + this.rng() * 3;
      particle.x = x; particle.y = y; particle.z = z;
      particle.vx = Math.cos(angle) * speed;
      particle.vz = Math.sin(angle) * speed;
      particle.vy = 1.5 + this.rng() * 3;
      particle.life = particle.maxLife = 0.35 + this.rng() * 0.55;
      particle.color = color;
      if (++spawned >= count) break;
    }
  }

  private spawnRing(x: number, z: number, color: number, size: number, life: number): void {
    const ring = this.rings.find((item) => item.life <= 0);
    if (!ring) return;
    ring.x = x; ring.z = z; ring.color = color; ring.size = size; ring.life = ring.maxLife = life;
  }

  private updateEffects(dt: number): void {
    for (const particle of this.particles) {
      if (particle.life <= 0) continue;
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.z += particle.vz * dt;
      particle.vy -= 7 * dt;
      if (particle.life <= 0) particle.y = -20;
    }
    for (const ring of this.rings) ring.life = Math.max(0, ring.life - dt);
  }

  drainEvents(): string[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  snapshot(): WorldSnapshot {
    return {
      phase: this.phase, level: this.level, levelName: this.levelName,
      players: this.players.map((player) => ({ ...player })),
      enemies: this.enemies.filter((enemy) => !enemy.dead).map((enemy) => ({ ...enemy })),
      shards: this.shards.filter((shard) => !shard.collected).map((shard) => ({ ...shard })),
      projectiles: this.projectiles.filter((projectile) => !projectile.dead).map((projectile) => ({ ...projectile })),
      hp: this.hp, maxHp: this.maxHp, bond: this.bond, score: this.score, combo: this.combo,
      collected: this.collected, quota: this.quota, elapsed: this.elapsed, levelElapsed: this.levelElapsed,
      picks: [...this.picks], eventSeq: this.eventSeq, lastEvent: this.lastEvent, seed: this.seed,
    };
  }

  applySnapshot(snapshot: WorldSnapshot): void {
    const previousEvent = this.eventSeq;
    this.phase = snapshot.phase;
    this.level = snapshot.level;
    this.hp = snapshot.hp; this.maxHp = snapshot.maxHp; this.bond = snapshot.bond;
    this.score = snapshot.score; this.combo = snapshot.combo; this.collected = snapshot.collected;
    this.quota = snapshot.quota; this.elapsed = snapshot.elapsed; this.levelElapsed = snapshot.levelElapsed;
    this.picks = [...snapshot.picks]; this.eventSeq = snapshot.eventSeq; this.lastEvent = snapshot.lastEvent;
    this.seed = snapshot.seed;
    for (let i = 0; i < 2; i++) {
      const source = snapshot.players[i];
      if (!source) continue;
      const target = this.players[i];
      if (Math.hypot(target.x - source.x, target.z - source.z) > 2 || this.levelElapsed < 0.2) {
        target.x = source.x; target.z = source.z;
      }
      Object.assign(target, source, { x: target.x, z: target.z, tx: source.x, tz: source.z });
    }
    this.mergeNetworkList(this.enemies, snapshot.enemies, (id) => makeEnemy(id));
    this.mergeNetworkList(this.shards, snapshot.shards, (id) => makeShard(id));
    this.mergeNetworkList(this.projectiles, snapshot.projectiles, (id) => makeProjectile(id));
    if (snapshot.eventSeq !== previousEvent && snapshot.lastEvent) this.events.push(snapshot.lastEvent);
  }

  private mergeNetworkList<T extends { id: number; tx?: number; tz?: number; x: number; z: number }>(
    target: T[], source: T[], factory: (id: number) => T,
  ): void {
    const aliveKey = "dead" in target[0]! ? "dead" : "collected";
    for (const item of target) (item as unknown as Record<string, boolean>)[aliveKey] = true;
    for (const incoming of source) {
      let item = target.find((candidate) => candidate.id === incoming.id);
      if (!item) {
        item = target.find((candidate) => (candidate as unknown as Record<string, boolean>)[aliveKey]);
        if (!item) continue;
        item.x = incoming.x; item.z = incoming.z;
      }
      Object.assign(item, incoming, factory(incoming.id), { ...incoming, x: item.x, z: item.z, tx: incoming.x, tz: incoming.z });
      (item as unknown as Record<string, boolean>)[aliveKey] = false;
    }
  }
}
