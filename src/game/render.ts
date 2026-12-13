import * as THREE from "three";
import { COLORS, WORLD } from "./config";
import type { World } from "./world";

const PLAYER_COLORS = [COLORS.coral, COLORS.mint] as const;
const PLAYER_DARK = [COLORS.coralDark, COLORS.mintDark] as const;

function seeded(seed: number): () => number {
  return () => {
    let value = seed += 0x6d2b79f5;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function material(color: number, roughness = 0.72, emissive = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.03, emissive, emissiveIntensity: emissive ? 0.22 : 0 });
}

function blobShadow(radius: number): THREE.Mesh {
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 24),
    new THREE.MeshBasicMaterial({ color: 0x292441, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.035;
  return shadow;
}

function createCharacter(index: 0 | 1): THREE.Group {
  const group = new THREE.Group();
  const color = PLAYER_COLORS[index];
  const dark = PLAYER_DARK[index];
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.53, 20, 14), material(color));
  body.scale.set(1, 1.08, 0.9);
  body.position.y = 0.78;
  body.name = "body";
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), material(color));
  head.position.set(0, 1.38, 0.03);
  group.add(head);
  const earGeometry = index === 0 ? new THREE.ConeGeometry(0.2, 0.45, 4) : new THREE.SphereGeometry(0.2, 12, 8);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeometry, material(dark));
    ear.position.set(side * 0.31, index === 0 ? 1.78 : 1.62, 0);
    if (index === 1) ear.scale.set(0.8, 1.5, 0.75);
    if (index === 0) ear.rotation.z = side * -0.18;
    group.add(ear);
  }
  const eyeMaterial = material(COLORS.ink, 0.45);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), eyeMaterial);
    eye.position.set(side * 0.18, 1.43, 0.46);
    eye.scale.set(0.85, 1.25, 0.65);
    group.add(eye);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), material(dark));
    foot.position.set(side * 0.26, 0.3, 0.1);
    foot.scale.set(1.1, 0.55, 1.3);
    foot.name = side < 0 ? "footL" : "footR";
    group.add(foot);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 6), new THREE.MeshBasicMaterial({ color: 0xffb0b9 }));
    cheek.position.set(side * 0.31, 1.29, 0.43);
    cheek.scale.set(1.25, 0.65, 0.4);
    group.add(cheek);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12, Math.PI), eyeMaterial);
  mouth.position.set(0, 1.29, 0.48);
  mouth.rotation.z = Math.PI;
  group.add(mouth);
  const badge = new THREE.Mesh(
    index === 0 ? new THREE.OctahedronGeometry(0.13, 0) : new THREE.TorusGeometry(0.12, 0.035, 8, 16),
    material(COLORS.white, 0.4, COLORS.white),
  );
  badge.position.set(0, 0.84, 0.48);
  if (index === 1) badge.rotation.x = Math.PI / 2;
  group.add(badge);
  group.add(blobShadow(0.63));
  return group;
}

function createEnemy(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 1), material(COLORS.gloom));
  body.position.y = 0.7;
  body.name = "body";
  group.add(body);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), material(0xffe9f2));
    eye.position.set(side * 0.18, 0.78, 0.5);
    eye.name = side < 0 ? "eyeL" : "eyeR";
    group.add(eye);
  }
  const armor = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.1, 8, 20), material(COLORS.gold, 0.35));
  armor.position.y = 0.72;
  armor.rotation.x = Math.PI / 2;
  armor.name = "armor";
  group.add(armor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.055, 8, 24), new THREE.MeshBasicMaterial({ color: 0xc6a5ff, transparent: true, opacity: 0.7 }));
  ring.position.y = 0.16;
  ring.rotation.x = Math.PI / 2;
  ring.name = "ring";
  group.add(ring);
  group.add(blobShadow(0.63));
  return group;
}

function createHeart(): THREE.Mesh {
  const points: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40 * Math.PI * 2;
    points.push(new THREE.Vector2(16 * Math.sin(t) ** 3 / 18, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 18));
  }
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  geometry.center();
  return new THREE.Mesh(geometry, material(COLORS.coral, 0.4, COLORS.coral));
}

export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 120);
  private world: World;
  private playerMeshes = [createCharacter(0), createCharacter(1)];
  private enemyMeshes = Array.from({ length: WORLD.MAX_ENEMIES }, () => createEnemy());
  private shardMeshes: THREE.Mesh[] = [];
  private projectileMeshes: THREE.Mesh[] = [];
  private ringMeshes: THREE.Mesh[] = [];
  private particlePoints: THREE.Points;
  private particlePositions = new Float32Array(WORLD.MAX_PARTICLES * 3);
  private particleColors = new Float32Array(WORLD.MAX_PARTICLES * 3);
  private link: THREE.Mesh;
  private linkGlow: THREE.Mesh;
  private heart = createHeart();
  private cameraTarget = new THREE.Vector3();
  private tempVector = new THREE.Vector3();
  private tempColor = new THREE.Color();
  private up = new THREE.Vector3(0, 1, 0);
  private elapsed = 0;
  private fps = 60;
  private fpsFrames = 0;
  private fpsTime = 0;

  constructor(canvas: HTMLCanvasElement, world: World) {
    this.world = world;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.scene.background = new THREE.Color(COLORS.background);
    this.scene.fog = new THREE.Fog(COLORS.background, 28, 62);
    this.scene.add(new THREE.HemisphereLight(0xfff2e8, 0x4b477a, 2.2));
    const sun = new THREE.DirectionalLight(0xfff3dc, 2.5);
    sun.position.set(-6, 14, 9);
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9d9aff, 1.1);
    rim.position.set(8, 6, -8);
    this.scene.add(rim);
    this.createIsland();
    this.createSky();
    for (const player of this.playerMeshes) this.scene.add(player);
    for (const enemy of this.enemyMeshes) this.scene.add(enemy);
    const shardGeometry = new THREE.OctahedronGeometry(0.34, 0);
    for (let i = 0; i < WORLD.MAX_SHARDS; i++) {
      const shard = new THREE.Mesh(shardGeometry, material(i % 2 === 0 ? COLORS.coral : COLORS.mint, 0.3, i % 2 === 0 ? COLORS.coral : COLORS.mint));
      this.shardMeshes.push(shard);
      this.scene.add(shard);
    }
    const projectileGeometry = new THREE.SphereGeometry(0.18, 10, 8);
    const projectileMaterial = material(0xb78ad8, 0.3, 0x7b4d93);
    for (let i = 0; i < WORLD.MAX_PROJECTILES; i++) {
      const projectile = new THREE.Mesh(projectileGeometry, projectileMaterial);
      this.projectileMeshes.push(projectile);
      this.scene.add(projectile);
    }
    for (let i = 0; i < WORLD.MAX_RINGS; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color: COLORS.white, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.09;
      this.ringMeshes.push(ring);
      this.scene.add(ring);
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(this.particlePositions, 3));
    particleGeometry.setAttribute("color", new THREE.BufferAttribute(this.particleColors, 3));
    this.particlePoints = new THREE.Points(particleGeometry, new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }));
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
    const linkGeometry = new THREE.CylinderGeometry(0.055, 0.055, 1, 8);
    this.link = new THREE.Mesh(linkGeometry, new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0.82, depthWrite: false }));
    this.linkGlow = new THREE.Mesh(linkGeometry, new THREE.MeshBasicMaterial({ color: COLORS.coral, transparent: true, opacity: 0.18, depthWrite: false }));
    this.scene.add(this.linkGlow, this.link, this.heart);
    this.resize();
  }

  private createIsland(): void {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.35, 0.85, 48), material(COLORS.island));
    top.position.y = -0.45;
    this.scene.add(top);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(7.9, 5.6, 14), material(COLORS.islandEdge));
    rock.position.y = -3.45;
    rock.rotation.z = Math.PI;
    this.scene.add(rock);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(8.35, 0.09, 8, 64), material(0xe0f2bd, 0.5));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.025;
    this.scene.add(rim);
    const rng = seeded(7719);
    const count = 34;
    const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.035, 0.38, 5), material(0x4d9c7c), count);
    const flowers = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.12, 0), material(0xfff0ad, 0.55, 0xffd66b), count);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 7.25 + rng() * 0.8;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const scale = 0.75 + rng() * 0.65;
      matrix.compose(new THREE.Vector3(x, 0.2, z), new THREE.Quaternion(), new THREE.Vector3(scale, scale, scale));
      stems.setMatrixAt(i, matrix);
      matrix.compose(new THREE.Vector3(x, 0.43 * scale, z), new THREE.Quaternion().setFromAxisAngle(this.up, rng() * Math.PI), new THREE.Vector3(scale, scale, scale));
      flowers.setMatrixAt(i, matrix);
      flowers.setColorAt(i, new THREE.Color([0xffe39a, 0xffb4ca, 0xd5c2ff][i % 3]));
    }
    this.scene.add(stems, flowers);
  }

  private createSky(): void {
    const rng = seeded(91274);
    const positions = new Float32Array(150 * 3);
    for (let i = 0; i < 150; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 18 + rng() * 35;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = -5 + rng() * 32;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffe8c5, size: 0.13, transparent: true, opacity: 0.72, depthWrite: false })));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffdcae }));
    moon.position.set(-17, 12, -24);
    this.scene.add(moon);
  }

  resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.updateCameraProjection();
  }

  private updateCameraProjection(): void {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const spread = Math.hypot(this.world.players[0].x - this.world.players[1].x, this.world.players[0].z - this.world.players[1].z);
    const halfHeight = aspect < 0.85 ? Math.max(7.8, (spread + 5.2) / (2 * aspect)) : Math.max(7.2, (spread + 5) / (2 * aspect));
    this.camera.left = -halfHeight * aspect;
    this.camera.right = halfHeight * aspect;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();
  }

  render(dt: number): void {
    this.elapsed += dt;
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 1) {
      this.fps = this.fpsFrames / this.fpsTime;
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
    const midX = (this.world.players[0].x + this.world.players[1].x) * 0.5;
    const midZ = (this.world.players[0].z + this.world.players[1].z) * 0.5;
    const portraitTitle = this.world.phase === "title" && window.innerWidth / window.innerHeight < 0.85;
    const desiredZ = portraitTitle ? midZ - 3.2 : midZ;
    const follow = 1 - Math.exp(-dt * 3.5);
    this.cameraTarget.x += (midX - this.cameraTarget.x) * follow;
    this.cameraTarget.z += (desiredZ - this.cameraTarget.z) * follow;
    const shake = this.world.cameraShake;
    const shakeX = shake > 0 ? Math.sin(this.elapsed * 67) * shake * 0.12 : 0;
    const shakeZ = shake > 0 ? Math.cos(this.elapsed * 59) * shake * 0.12 : 0;
    this.camera.position.set(this.cameraTarget.x + shakeX, 16, this.cameraTarget.z + 12 + shakeZ);
    this.camera.lookAt(this.cameraTarget.x, 0, this.cameraTarget.z);
    this.updateCameraProjection();
    for (let i = 0; i < 2; i++) this.updatePlayer(i as 0 | 1);
    this.updateEnemies();
    this.updateShards();
    this.updateProjectiles();
    this.updateEffects();
    this.updateLink();
    this.renderer.render(this.scene, this.camera);
  }

  private updatePlayer(index: 0 | 1): void {
    const state = this.world.players[index];
    const group = this.playerMeshes[index];
    const speed = Math.hypot(state.vx, state.vz);
    const moving = Math.min(1, speed / 3);
    group.position.set(state.x, Math.abs(Math.sin(this.elapsed * 10)) * 0.055 * moving, state.z);
    if (this.world.phase === "title") group.rotation.y = Math.sin(this.elapsed * 0.7 + index) * 0.18;
    else group.rotation.y = Math.atan2(state.facingX, state.facingZ);
    const body = group.getObjectByName("body");
    if (body) {
      const action = state.actionTime > 0 ? 0.16 : 0;
      body.scale.set(1 + action, 1.08 - action, 0.9 + action);
    }
    const left = group.getObjectByName("footL");
    const right = group.getObjectByName("footR");
    if (left && right) {
      left.position.z = 0.1 + Math.sin(this.elapsed * 12) * 0.14 * moving;
      right.position.z = 0.1 - Math.sin(this.elapsed * 12) * 0.14 * moving;
    }
    group.visible = true;
    group.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material.emissiveIntensity = state.hurtTime > 0 ? 0.65 : child.material.emissive.getHex() ? 0.22 : 0;
        if (state.hurtTime > 0) child.material.emissive.setHex(0xff4444);
        else if (child.material.emissive.getHex() === 0xff4444) child.material.emissive.setHex(0x000000);
      }
    });
  }

  private updateEnemies(): void {
    for (let i = 0; i < this.enemyMeshes.length; i++) {
      const state = this.world.enemies[i];
      const mesh = this.enemyMeshes[i];
      mesh.visible = !state.dead;
      if (state.dead) continue;
      const scale = state.kind === "boss" ? 2.35 : state.kind === "tank" ? 1.35 : state.kind === "shooter" ? 0.9 : 1;
      mesh.position.set(state.x, Math.sin(this.elapsed * 3 + state.id) * 0.08, state.z);
      mesh.scale.setScalar(scale * (state.hitTime > 0 ? 1.12 : 1));
      mesh.rotation.y = Math.sin(this.elapsed * 1.8 + state.id) * 0.2;
      const body = mesh.getObjectByName("body") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
      if (body) {
        body.material.color.setHex(state.kind === "boss" ? COLORS.boss : state.kind === "shooter" ? 0x6c5a91 : state.kind === "tank" ? 0x49435e : COLORS.gloom);
        body.material.emissive.setHex(state.hitTime > 0 ? 0xffffff : state.stun > 0 ? 0x554466 : 0x000000);
        body.material.emissiveIntensity = state.hitTime > 0 ? 0.7 : 0.25;
      }
      const armor = mesh.getObjectByName("armor");
      if (armor) armor.visible = state.armor > 0;
      const ring = mesh.getObjectByName("ring");
      if (ring) {
        ring.visible = state.kind === "shooter" || state.kind === "boss" || state.stun > 0;
        ring.rotation.z = this.elapsed * (state.stun > 0 ? 4 : 1);
      }
    }
  }

  private updateShards(): void {
    for (let i = 0; i < this.shardMeshes.length; i++) {
      const state = this.world.shards[i];
      const mesh = this.shardMeshes[i];
      mesh.visible = !state.collected;
      if (state.collected) continue;
      mesh.position.set(state.x, 0.72 + Math.sin(this.elapsed * 3 + state.phase) * 0.18, state.z);
      mesh.rotation.y = this.elapsed * 2 + state.phase;
      mesh.rotation.z = Math.sin(this.elapsed * 1.4 + state.phase) * 0.22;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const color = state.owner === 0 ? COLORS.coral : COLORS.mint;
      mat.color.setHex(color);
      mat.emissive.setHex(color);
    }
  }

  private updateProjectiles(): void {
    for (let i = 0; i < this.projectileMeshes.length; i++) {
      const state = this.world.projectiles[i];
      const mesh = this.projectileMeshes[i];
      mesh.visible = !state.dead;
      if (state.dead) continue;
      mesh.position.set(state.x, 0.55 + Math.sin(this.elapsed * 8 + state.id) * 0.08, state.z);
      mesh.scale.setScalar(0.9 + Math.sin(this.elapsed * 10 + state.id) * 0.16);
    }
  }

  private updateEffects(): void {
    for (let i = 0; i < this.world.particles.length; i++) {
      const particle = this.world.particles[i];
      this.particlePositions[i * 3] = particle.x;
      this.particlePositions[i * 3 + 1] = particle.y;
      this.particlePositions[i * 3 + 2] = particle.z;
      this.tempColor.setHex(particle.color);
      this.particleColors[i * 3] = this.tempColor.r;
      this.particleColors[i * 3 + 1] = this.tempColor.g;
      this.particleColors[i * 3 + 2] = this.tempColor.b;
    }
    (this.particlePoints.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.particlePoints.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    for (let i = 0; i < this.ringMeshes.length; i++) {
      const effect = this.world.rings[i];
      const mesh = this.ringMeshes[i];
      mesh.visible = effect.life > 0;
      if (effect.life <= 0) continue;
      const progress = 1 - effect.life / effect.maxLife;
      mesh.position.x = effect.x;
      mesh.position.z = effect.z;
      mesh.scale.setScalar(Math.max(0.02, effect.size * progress));
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(effect.color);
      mat.opacity = (1 - progress) * 0.75;
    }
  }

  private updateLink(): void {
    const a = this.world.players[0];
    const b = this.world.players[1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const visible = this.world.phase !== "title" && length > 0.1 && length < WORLD.LINK_MAX_RANGE && this.world.bond > 0;
    this.link.visible = this.linkGlow.visible = visible;
    this.heart.visible = visible && this.world.bond >= 45;
    if (!visible) return;
    this.tempVector.set(dx, 0, dz).normalize();
    for (const [mesh, thickness] of [[this.link, 1], [this.linkGlow, 2.8]] as const) {
      mesh.position.set((a.x + b.x) / 2, 0.38, (a.z + b.z) / 2);
      mesh.quaternion.setFromUnitVectors(this.up, this.tempVector);
      mesh.scale.set(thickness, length, thickness);
    }
    this.heart.position.set((a.x + b.x) / 2, 2.2 + Math.sin(this.elapsed * 4) * 0.15, (a.z + b.z) / 2);
    this.heart.quaternion.copy(this.camera.quaternion);
    this.heart.scale.setScalar(0.65 + this.world.bond / 250);
  }

  stats(): { fps: number; calls: number; triangles: number; enemies: number; projectiles: number; renderer: string } {
    const gl = this.renderer.getContext();
    const extension = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = extension ? String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    return {
      fps: Math.round(this.fps), calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles,
      enemies: this.world.enemies.filter((enemy) => !enemy.dead).length,
      projectiles: this.world.projectiles.filter((projectile) => !projectile.dead).length,
      renderer,
    };
  }

  dispose(): void {
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const mat of materials) mat.dispose();
      }
    });
    this.renderer.dispose();
  }
}
