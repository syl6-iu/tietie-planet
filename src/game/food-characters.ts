import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const INK = 0x351c25;
const RED = 0xb9182d;
const BRIGHT_RED = 0xeb3344;
const GOLD = 0xffc54f;
const CREAM = 0xfff6dd;

function mat(color: number, roughness = 0.68): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function texture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const result = new THREE.CanvasTexture(canvas);
  result.colorSpace = THREE.SRGBColorSpace;
  result.anisotropy = 4;
  return result;
}

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const context = element.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable");
  return [element, context];
}

function centeredText(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, weight = 900): void {
  context.fillStyle = color;
  context.font = `${weight} ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, x, y);
}

function flame(context: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string): void {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, 48);
  context.bezierCurveTo(-40, 24, -25, -6, -7, -26);
  context.bezierCurveTo(-8, -4, 5, 2, 9, -48);
  context.bezierCurveTo(42, -8, 37, 30, 0, 48);
  context.fill();
  context.restore();
}

function chili(context: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.strokeStyle = "#4d8c42";
  context.lineWidth = 7;
  context.lineCap = "round";
  context.beginPath(); context.moveTo(0, -25); context.quadraticCurveTo(8, -36, 18, -31); context.stroke();
  context.fillStyle = "#ef3c36";
  context.beginPath();
  context.moveTo(0, -24);
  context.bezierCurveTo(26, -15, 19, 24, -15, 45);
  context.bezierCurveTo(4, 17, -4, -4, 0, -24);
  context.fill();
  context.restore();
}

function cupLabel(): THREE.CanvasTexture {
  const [element, context] = canvas(1024, 512);
  context.fillStyle = "#b9182d"; context.fillRect(0, 0, 1024, 512);
  const gradient = context.createLinearGradient(0, 0, 1024, 512);
  gradient.addColorStop(0, "rgba(255,255,255,.12)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0)");
  gradient.addColorStop(1, "rgba(70,0,10,.25)");
  context.fillStyle = gradient; context.fillRect(0, 0, 1024, 512);
  context.fillStyle = "#fff9e9"; context.fillRect(0, 0, 1024, 116);
  context.fillStyle = "#e6b744"; context.fillRect(0, 108, 1024, 8);
  centeredText(context, "杨掌柜", 512, 58, 68, "#b9182d");
  flame(context, 182, 208, 0.85, "#ffca4f");
  flame(context, 850, 205, 0.72, "#ffca4f");
  centeredText(context, "粉面菜蛋", 512, 188, 108, "#ffd55e");
  centeredText(context, "重庆火锅味", 512, 283, 55, "#fff9e9");
  context.strokeStyle = "#f7bf43"; context.lineWidth = 5;
  context.beginPath(); context.moveTo(260, 330); context.lineTo(764, 330); context.stroke();
  centeredText(context, "爆辣巨上头", 512, 391, 62, "#ffd55e");
  centeredText(context, "粉 · 面 · 菜 · 蛋  一桶满足", 512, 464, 28, "#fff4d4", 700);
  chili(context, 90, 382, 1.05);
  chili(context, 916, 376, -1.05);
  return texture(element);
}

function lidLabel(): THREE.CanvasTexture {
  const [element, context] = canvas(512, 512);
  context.fillStyle = "#a91529"; context.fillRect(0, 0, 512, 512);
  context.strokeStyle = "#ffd05a"; context.lineWidth = 18;
  context.beginPath(); context.arc(256, 256, 225, 0, Math.PI * 2); context.stroke();
  centeredText(context, "杨掌柜", 256, 100, 48, "#fff7e6");
  centeredText(context, "粉面菜蛋", 256, 225, 75, "#ffd45e");
  centeredText(context, "重庆火锅味", 256, 315, 43, "#fff7e6");
  flame(context, 256, 395, 0.65, "#ffca4f");
  return texture(element);
}

function pouchLabel(): THREE.CanvasTexture {
  const [element, context] = canvas(640, 880);
  context.fillStyle = "#fff9e8"; context.fillRect(0, 0, 640, 880);
  context.fillStyle = "#d51f32"; context.fillRect(18, 18, 604, 220);
  context.fillStyle = "#b61528"; context.fillRect(18, 716, 604, 146);
  context.strokeStyle = "#db3440"; context.lineWidth = 12;
  context.strokeRect(20, 20, 600, 840);
  centeredText(context, "缺牙齿", 320, 105, 94, "#fff8e8");
  centeredText(context, "爆辣挑战", 320, 192, 38, "#ffd052");
  context.fillStyle = "#f6cf58";
  context.beginPath();
  context.moveTo(56, 270); context.lineTo(584, 254); context.lineTo(574, 666); context.lineTo(66, 690); context.closePath(); context.fill();
  centeredText(context, "SU NIU DU", 320, 306, 27, "#a62427", 800);
  centeredText(context, "素牛肚", 320, 400, 95, "#3a2020");
  centeredText(context, "湖南特产 · 香辣味", 320, 478, 31, "#a62427", 800);
  for (let i = 0; i < 8; i++) {
    context.save();
    context.translate(190 + (i % 4) * 85, 555 + Math.floor(i / 4) * 48);
    context.rotate((i % 3 - 1) * 0.16);
    context.fillStyle = i % 2 ? "#df542c" : "#f47a35";
    context.beginPath();
    context.roundRect(-36, -13, 72, 26, 10);
    context.fill();
    context.restore();
  }
  chili(context, 106, 750, 0.8);
  chili(context, 535, 750, -0.8);
  centeredText(context, "辣到怀疑人生", 320, 785, 49, "#ffd45e");
  return texture(element);
}

function addEyes(group: THREE.Group, y: number, z: number, spacing = 0.19): void {
  const eyeMaterial = mat(INK, 0.35);
  const glintMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), eyeMaterial);
    eye.position.set(side * spacing, y, z);
    eye.scale.set(0.85, 1.15, 0.55);
    group.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), glintMaterial);
    glint.position.set(side * spacing - 0.014, y + 0.023, z + 0.04);
    group.add(glint);
  }
}

function addLimbs(group: THREE.Group, color: number, shoeColor: number, width: number): void {
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.35, 4, 8), mat(color));
    arm.position.set(side * width, 0.86, 0);
    arm.rotation.z = side * -0.65;
    group.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 8), mat(GOLD));
    hand.position.set(side * (width + 0.12), 0.66, 0.02);
    group.add(hand);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.22, 4, 8), mat(shoeColor));
    foot.position.set(side * 0.26, 0.19, 0.09);
    foot.rotation.x = Math.PI / 2;
    foot.name = side < 0 ? "footL" : "footR";
    group.add(foot);
  }
}

function addChili(group: THREE.Group, x: number, y: number, z: number, scale: number): void {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0.06, 0.02, 0),
    new THREE.Vector3(0.02, -0.16, 0), new THREE.Vector3(-0.1, -0.25, 0),
  ]);
  const pepper = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.055, 8, false), mat(BRIGHT_RED, 0.45));
  pepper.position.set(x, y, z);
  pepper.scale.setScalar(scale);
  group.add(pepper);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.16, 7), mat(0x4c8b45));
  stem.position.set(x, y + 0.22 * scale, z);
  stem.rotation.z = -0.35;
  group.add(stem);
}

function createCup(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.5, 1.18, 32, 1, true),
    new THREE.MeshStandardMaterial({ map: cupLabel(), roughness: 0.6 }),
  );
  body.position.y = 0.8;
  body.rotation.y = Math.PI;
  body.name = "body";
  group.add(body);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 32), mat(CREAM));
  bottom.position.y = 0.22;
  group.add(bottom);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.7, 0.12, 32), mat(CREAM, 0.45));
  lid.position.y = 1.43;
  group.add(lid);
  const lidTop = new THREE.Mesh(new THREE.CircleGeometry(0.68, 32), new THREE.MeshStandardMaterial({ map: lidLabel(), roughness: 0.55 }));
  lidTop.rotation.x = -Math.PI / 2;
  lidTop.position.y = 1.495;
  group.add(lidTop);
  addEyes(group, 1.16, 0.67);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.025, 8, 18, Math.PI), mat(INK));
  mouth.position.set(0, 1.01, 0.675);
  mouth.rotation.z = Math.PI;
  group.add(mouth);
  addLimbs(group, RED, GOLD, 0.65);
  addChili(group, -0.23, 1.66, 0.02, 1.05);
  addChili(group, 0.18, 1.65, -0.08, 0.82);
  return group;
}

function createPouch(): THREE.Group {
  const group = new THREE.Group();
  const side = mat(RED);
  const front = new THREE.MeshStandardMaterial({ map: pouchLabel(), roughness: 0.62 });
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(1.08, 1.35, 0.32, 4, 0.12),
    [side, side, side, side, front, side],
  );
  body.position.y = 0.85;
  body.name = "body";
  group.add(body);
  for (const y of [0.15, 1.55]) {
    const crimp = new THREE.Mesh(new THREE.BoxGeometry(1.13, 0.16, 0.35), mat(BRIGHT_RED));
    crimp.position.y = y;
    group.add(crimp);
    for (let i = -3; i <= 3; i++) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.17, 0.365), mat(0xf05b58));
      ridge.position.set(i * 0.14, y, 0);
      group.add(ridge);
    }
  }
  addEyes(group, 1.18, 0.205, 0.18);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), mat(INK));
  mouth.position.set(0, 0.98, 0.21);
  mouth.scale.set(1, 0.7, 0.35);
  group.add(mouth);
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.025), mat(0xffffff));
  tooth.position.set(-0.047, 1.025, 0.255);
  tooth.name = "single-tooth";
  group.add(tooth);
  addLimbs(group, BRIGHT_RED, 0xf29b38, 0.61);
  addChili(group, 0.35, 1.77, 0, 0.9);
  return group;
}

export function createFoodCharacter(index: 0 | 1): THREE.Group {
  const character = index === 0 ? createCup() : createPouch();
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 24),
    new THREE.MeshBasicMaterial({ color: 0x292441, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.035;
  character.add(shadow);
  return character;
}
