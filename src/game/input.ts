const P0_KEYS: Record<string, [0 | 1, number, number]> = {
  KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyA: [0, -1, 0], KeyD: [0, 1, 0],
};
const P1_KEYS: Record<string, [0 | 1, number, number]> = {
  ArrowUp: [1, 0, 1], ArrowDown: [1, 0, -1], ArrowLeft: [1, -1, 0], ArrowRight: [1, 1, 0],
};

/** Keyboard + DOM-joystick input. Positive z means forward; the world maps it to negative world-z. */
export class Input {
  private held = new Set<string>();
  private unsubscribe: Array<() => void> = [];
  readonly actions = new Set<string>();
  private touch = [{ x: 0, z: 0 }, { x: 0, z: 0 }];
  private touchAction = [false, false];

  constructor() {
    const on = <T extends Event>(el: Window | Document, type: string, fn: (event: T) => void) => {
      const handler = fn as EventListener;
      el.addEventListener(type, handler);
      this.unsubscribe.push(() => el.removeEventListener(type, handler));
    };
    on<KeyboardEvent>(window, "keydown", (event) => {
      if (P0_KEYS[event.code] || P1_KEYS[event.code] || ["Space", "Enter", "Escape"].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.actions.add(event.code);
      this.held.add(event.code);
    });
    on<KeyboardEvent>(window, "keyup", (event) => this.held.delete(event.code));
    on(window, "blur", () => this.reset());
    on(document, "visibilitychange", () => { if (document.hidden) this.reset(); });
  }

  axes(player: 0 | 1): { x: number; z: number } {
    let x = this.touch[player].x;
    let z = this.touch[player].z;
    const map = player === 0 ? P0_KEYS : P1_KEYS;
    for (const code of this.held) {
      const value = map[code];
      if (value) { x += value[1]; z += value[2]; }
    }
    const length = Math.hypot(x, z);
    if (length > 1) { x /= length; z /= length; }
    return { x, z };
  }

  setTouch(player: 0 | 1, x: number, z: number): void {
    this.touch[player].x = x;
    this.touch[player].z = z;
  }

  triggerAction(player: 0 | 1): void {
    this.touchAction[player] = true;
  }

  consumePlayerAction(player: 0 | 1, keyboard: string): boolean {
    const key = this.actions.has(keyboard);
    if (key) this.actions.delete(keyboard);
    const touch = this.touchAction[player];
    this.touchAction[player] = false;
    return key || touch;
  }

  consumeAction(code: string): boolean {
    const result = this.actions.has(code);
    if (result) this.actions.delete(code);
    return result;
  }

  reset(): void {
    this.held.clear();
    this.touch[0].x = this.touch[0].z = this.touch[1].x = this.touch[1].z = 0;
    this.touchAction[0] = this.touchAction[1] = false;
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe = [];
    this.reset();
    this.actions.clear();
  }
}
