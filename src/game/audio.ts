export type SfxId = "dash" | "pulse" | "combo" | "hurt" | "pickup" | "ui" | "hit" | "win" | "lose" | "shield";

const MUTE_KEY = "tietie.muted";

function readMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; }
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;
  private disposed = false;
  muted = readMuted();
  private readonly unlock = () => { this.ensureCtx(); this.detachUnlock(); };

  constructor() {
    window.addEventListener("pointerdown", this.unlock);
    window.addEventListener("keydown", this.unlock);
  }

  private detachUnlock(): void {
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
  }

  private ensureCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0"); } catch { /* memory fallback */ }
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.42;
    return this.muted;
  }

  private tone(type: OscillatorType, f0: number, f1: number, duration: number, gain: number, delay = 0): void {
    if (this.disposed || this.muted) return;
    const ctx = this.ensureCtx();
    if (!this.master) return;
    const time = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(f0, time);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, f1), time + duration);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(gain, time + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    oscillator.connect(envelope).connect(this.master);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.02);
  }

  sfx(id: SfxId): void {
    const specs: Record<SfxId, [OscillatorType, number, number, number, number]> = {
      dash: ["sawtooth", 180, 520, 0.16, 0.13], pulse: ["sine", 340, 880, 0.32, 0.18],
      combo: ["triangle", 440, 1320, 0.48, 0.2], hurt: ["square", 150, 65, 0.18, 0.16],
      pickup: ["sine", 660, 990, 0.14, 0.16], ui: ["sine", 440, 540, 0.07, 0.1],
      hit: ["triangle", 190, 90, 0.1, 0.12], win: ["sine", 523, 1046, 0.65, 0.2],
      lose: ["sawtooth", 220, 55, 0.7, 0.14], shield: ["sine", 240, 160, 0.2, 0.12],
    };
    this.tone(...specs[id]);
    if (id === "pickup") this.tone("sine", 880, 1320, 0.16, 0.09, 0.07);
    if (id === "win") { this.tone("sine", 659, 1318, 0.6, 0.13, 0.13); this.tone("sine", 784, 1568, 0.7, 0.12, 0.26); }
    if (id === "combo") this.tone("triangle", 660, 1760, 0.4, 0.12, 0.1);
  }

  startMusic(): void {
    if (this.musicTimer || this.disposed) return;
    const notes = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 392];
    this.musicTimer = setInterval(() => {
      if (this.muted || document.hidden) return;
      const note = notes[this.beat++ % notes.length];
      this.tone("sine", note, note * 0.998, 0.42, 0.025);
      if (this.beat % 2 === 1) this.tone("triangle", note / 2, note / 2, 0.35, 0.018);
    }, 430);
  }

  stopMusic(): void {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachUnlock();
    this.stopMusic();
    this.master?.disconnect();
    this.master = null;
    if (this.ctx && this.ctx.state !== "closed") void this.ctx.close();
    this.ctx = null;
  }
}
