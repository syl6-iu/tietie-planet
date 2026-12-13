import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const DIST = join(ROOT, "dist");
const SHOTS = join(ROOT, "verification-shots");
await mkdir(SHOTS, { recursive: true });
if (!existsSync(join(DIST, "index.html"))) throw new Error("Run npm run build first");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = createServer(async (req, res) => {
  try {
    const raw = decodeURIComponent((req.url || "/").split("?")[0]);
    const file = resolve(DIST, "." + (raw === "/" ? "/index.html" : raw));
    if (file !== DIST && !file.startsWith(DIST + sep)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { "content-type": mime[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = process.env.PUBLIC_URL || `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const errors = [];
const contextOptions = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const context = await browser.newContext(contextOptions);
const page = await context.newPage();
const watch = (target, name) => {
  target.on("console", (message) => { if (message.type() === "error") errors.push(`${name}: ${message.text()}`); });
  target.on("pageerror", (error) => errors.push(`${name}: ${String(error)}`));
  target.on("response", (response) => { if (response.status() === 404) errors.push(`${name}: 404 ${response.url()}`); });
};
watch(page, "local");
const snapshot = (target) => target.evaluate(() => window.__gameTest.snapshot());
const waitPhase = (target, phase) => target.waitForFunction((wanted) => window.__gameTest?.snapshot().phase === wanted, phase, { timeout: 20000 });
const shot = (target, name) => target.screenshot({ path: join(SHOTS, name) });
const assert = (condition, message) => { if (!condition) throw new Error(message); };

try {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__GAME_READY__ === true);
  await shot(page, "full-01-mobile-title.png");
  await page.getByRole("button", { name: /同屏双人/ }).click();
  await waitPhase(page, "playing");
  let before = await snapshot(page);
  await page.keyboard.down("KeyW"); await page.waitForTimeout(350); await page.keyboard.up("KeyW");
  let after = await snapshot(page);
  assert(after.players[0].z < before.players[0].z - 0.1, "W did not move forward");
  before = after;
  await page.keyboard.down("KeyD"); await page.waitForTimeout(350); await page.keyboard.up("KeyD");
  after = await snapshot(page);
  assert(after.players[0].x > before.players[0].x + 0.1, "D did not move right");
  const stick = page.locator(".joystick").first();
  const stickBox = await stick.boundingBox();
  assert(stickBox, "Touch joystick is missing");
  before = await snapshot(page);
  await page.mouse.move(stickBox.x + stickBox.width / 2, stickBox.y + stickBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(stickBox.x + stickBox.width * 0.85, stickBox.y + stickBox.height / 2, { steps: 5 });
  await page.waitForTimeout(350);
  await page.mouse.up();
  after = await snapshot(page);
  assert(after.players[0].x > before.players[0].x + 0.1, "Touch joystick did not move player");
  await page.keyboard.press("Space"); await page.waitForTimeout(100);
  assert((await snapshot(page)).players[0].cooldown > 0, "P0 skill did not trigger");
  await page.keyboard.press("Enter"); await page.waitForTimeout(100);
  assert((await snapshot(page)).players[1].cooldown > 0, "P1 skill did not trigger");
  await shot(page, "full-02-mobile-gameplay.png");
  await page.keyboard.press("Escape"); await waitPhase(page, "paused");
  await shot(page, "full-03-paused.png");
  await page.getByRole("button", { name: /继续贴贴/ }).click(); await waitPhase(page, "playing");

  for (let level = 0; level < 2; level++) {
    await page.evaluate(() => window.__gameTest.forceClear());
    await waitPhase(page, "levelclear");
    const columns = page.locator(".upgrade-column");
    await columns.nth(0).locator("button").first().click();
    await columns.nth(1).locator("button").first().click();
    await waitPhase(page, "playing");
    assert((await snapshot(page)).level === level + 1, `Did not enter level ${level + 2}`);
  }
  await page.waitForTimeout(3200);
  await shot(page, "full-04-boss.png");
  const metrics = await page.evaluate(() => window.__gameMetrics());
  await page.evaluate(() => window.__gameTest.forceClear()); await waitPhase(page, "victory");
  await page.locator(".result-card").waitFor();
  await page.waitForTimeout(450);
  await shot(page, "full-05-victory.png");
  await page.getByRole("button", { name: /再来一局/ }).click(); await waitPhase(page, "playing");
  await page.evaluate(() => window.__gameTest.forceGameOver()); await waitPhase(page, "gameover");
  await page.locator(".result-card").waitFor();
  await page.waitForTimeout(450);
  await shot(page, "full-06-gameover.png");
  await page.getByRole("button", { name: /再来一局/ }).click(); await waitPhase(page, "playing");
  assert((await snapshot(page)).hp === 100, "Restart did not reset HP");
  await page.getByRole("button", { name: "静音" }).click();
  assert(await page.evaluate(() => localStorage.getItem("tietie.muted") === "1"), "Mute was not saved");
  await page.getByRole("button", { name: "打开声音" }).click();
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500);
  await shot(page, "full-07-landscape.png");
  await page.keyboard.press("Escape"); await waitPhase(page, "paused");
  await page.getByRole("button", { name: /返回首页/ }).click(); await waitPhase(page, "title");

  const hostContext = await browser.newContext(contextOptions);
  const guestContext = await browser.newContext(contextOptions);
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  watch(host, "host"); watch(guest, "guest");
  await Promise.all([host.goto(url), guest.goto(url)]);
  await Promise.all([host.waitForFunction(() => window.__GAME_READY__), guest.waitForFunction(() => window.__GAME_READY__)]);
  await host.getByRole("button", { name: /异地联机/ }).click();
  await host.getByRole("button", { name: /创建我们的房间/ }).click();
  await host.waitForFunction(() => window.__gameTest.snapshot().phase === "lobby", null, { timeout: 20000 });
  await host.locator(".room-code span").first().waitFor({ timeout: 25000 });
  const room = (await host.locator(".room-code span").allTextContents()).join("");
  assert(room.length === 6, "Host did not receive a room code");
  await guest.getByRole("button", { name: /异地联机/ }).click();
  await guest.locator("#room-code").fill(room);
  await guest.getByRole("button", { name: /加入房间/ }).click();
  await host.getByRole("button", { name: /开始我们的冒险/ }).waitFor({ timeout: 30000 });
  await host.getByRole("button", { name: /复制邀请/ }).click();
  await host.getByRole("button", { name: /发给 TA/ }).click();
  await shot(host, "full-08-host-lobby.png");
  await host.getByRole("button", { name: /开始我们的冒险/ }).click();
  await Promise.all([waitPhase(host, "playing"), waitPhase(guest, "playing")]);
  const hostBefore = await snapshot(host);
  await guest.keyboard.down("KeyD"); await guest.waitForTimeout(550); await guest.keyboard.up("KeyD");
  await guest.waitForTimeout(400);
  const hostAfter = await snapshot(host);
  assert(hostAfter.players[1].x > hostBefore.players[1].x + 0.2, "Remote guest movement did not reach host");
  await guest.keyboard.press("Space"); await guest.waitForTimeout(400);
  assert((await snapshot(host)).players[1].cooldown > 0, "Remote guest skill did not reach host");
  await host.keyboard.press("Escape");
  await Promise.all([waitPhase(host, "paused"), waitPhase(guest, "paused")]);
  await host.getByRole("button", { name: /继续贴贴/ }).click();
  await Promise.all([waitPhase(host, "playing"), waitPhase(guest, "playing")]);
  await shot(host, "full-09-remote-host.png");
  await shot(guest, "full-10-remote-guest.png");
  await host.evaluate(() => window.__gameTest.forceClear());
  await Promise.all([waitPhase(host, "levelclear"), waitPhase(guest, "levelclear")]);
  await host.locator(".upgrade-column").nth(0).locator("button").first().click();
  await guest.locator(".upgrade-column").nth(1).locator("button").first().click();
  await Promise.all([waitPhase(host, "playing"), waitPhase(guest, "playing")]);
  assert((await snapshot(guest)).level === 1, "Remote upgrade did not advance both players");
  await host.evaluate(() => window.__gameTest.forceGameOver());
  await Promise.all([waitPhase(host, "gameover"), waitPhase(guest, "gameover")]);
  await guest.getByRole("button", { name: /请房主再来一局/ }).click();
  await Promise.all([waitPhase(host, "playing"), waitPhase(guest, "playing")]);
  await guest.close();
  await host.waitForFunction(() => window.__gameTest.snapshot().phase === "paused", null, { timeout: 15000 });
  await hostContext.close(); await guestContext.close();

  if (errors.length) throw new Error(`Browser errors:\n${errors.join("\n")}`);
  console.log(JSON.stringify({ ok: true, room, metrics, checks: [
    "mobile title", "local movement W/D", "both skills", "pause/resume", "two upgrade rounds",
    "boss/victory", "gameover/restart", "mute persistence", "landscape resize", "real PeerJS host/join",
    "remote movement", "remote skill", "remote pause/resume", "disconnect pause", "zero console errors/404s",
  ] }, null, 2));
} finally {
  await context.close();
  await browser.close();
  server.close();
}
