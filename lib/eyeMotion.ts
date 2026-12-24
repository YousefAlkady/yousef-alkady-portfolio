// What makes the eye feel alive. Nothing here is a fixed loop: every value is a spring chasing a target, and the targets
// change at uneven times, the way a real eye fixates, flicks, drifts, blinks and lets its pupil breathe.

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Damped spring, stepped at a fixed 240 Hz so it moves the same on 60, 120 and 144 Hz screens. */
class Spring {
  v = 0; to: number;
  constructor(public x: number, public freq: number, public damp: number) { this.to = x; }
  step(h: number) { this.v += (this.freq * this.freq * (this.to - this.x) - 2 * this.damp * this.freq * this.v) * h; this.x += this.v * h; }
}

const H = 1 / 240;
const BURST = 1.7; // seconds
const smooth = (t: number) => { const k = Math.min(Math.max(t, 0), 1); return k * k * (3 - 2 * k); };

export class EyeMotion {
  time = 0;
  cat = 0;            // 0 human, 1 slit pupil
  burst = 0;
  private gx = new Spring(0, 13, 0.82);
  private gy = new Spring(0, 13, 0.86);
  private pupil = new Spring(0.2, 3.2, 0.9);
  private lid = new Spring(0, 7, 0.95);
  private aim = { x: 0, y: 0 };
  private nextLook = 1.2; private nextBlink = 2.5; private nextPupil = 1; private nextMorph = 11;
  private blinkAt = -1; private burstAt = -1; private from = 0; private target = 0;
  private lastPointer = -99;
  private carry = 0;

  get watching() { return this.time - this.lastPointer < 3; }
  get isCat() { return this.target === 1; }

  /** x, y in -1..1 from the middle of the eye, y up. */
  look(x: number, y: number) { this.aim.x = x; this.aim.y = y; this.lastPointer = this.time; }

  morph() {
    if (this.burstAt >= 0) return;
    this.from = this.cat; this.target = 1 - this.target; this.burstAt = this.time;
    this.nextMorph = this.time + rand(10, 16);
  }

  /** Skip straight to a finished pose (reduced motion). */
  settle(cat = this.target) { this.target = this.cat = cat; this.lid.x = 1; this.burst = 0; this.burstAt = -1; }

  update(dt: number) {
    this.carry += Math.min(dt, 0.1);
    while (this.carry >= H) { this.carry -= H; this.tick(); }
  }

  private tick() {
    const t = (this.time += H);

    // gaze: follow the pointer, or wander by itself. Glances are often small, sometimes across the whole eye, and pull back to centre
    if (this.watching) { this.gx.freq = this.gy.freq = 9; }
    else if (t > this.nextLook) {
      const big = Math.random() < 0.55;
      const x = this.aim.x, y = this.aim.y;
      this.aim.x = big ? rand(-0.95, 0.95) : Math.max(-1, Math.min(1, x * 0.8 + rand(-0.22, 0.22)));
      this.aim.y = big ? rand(-0.5, 0.6) : Math.max(-0.7, Math.min(0.7, y * 0.7 + rand(-0.14, 0.14)));
      const jump = Math.hypot(this.aim.x - x, this.aim.y - y);
      this.gx.freq = this.gy.freq = 15 - Math.min(jump, 1.4) * 4.5; // longer glances take longer
      this.nextLook = t + (big ? rand(0.9, 2.6) : rand(0.35, 1.3));
      if (jump > 0.8 && Math.random() < 0.45) this.blink(t);        // people blink on big glances
    }
    // an eye is never perfectly still: slow drift on top of the target
    this.gx.to = this.aim.x + Math.sin(t * 0.9) * 0.018 + Math.sin(t * 2.3 + 1) * 0.009;
    this.gy.to = this.aim.y + Math.sin(t * 0.7 + 2) * 0.016 + Math.sin(t * 1.9) * 0.008;
    this.gx.step(H); this.gy.step(H);

    // pupil: slow, uneven breathing
    if (t > this.nextPupil) { this.pupil.to = this.watching ? rand(0.19, 0.235) : rand(0.1, 0.235); this.nextPupil = t + rand(1.4, 3.6); }
    this.pupil.step(H);

    // blink: shuts fast, opens slowly, now and then twice
    if (t > this.nextBlink) this.blink(t);
    this.lid.to = 1 + Math.sin(t * 0.55) * 0.02;
    this.lid.step(H);
    if (this.blinkAt >= 0 && t - this.blinkAt > 0.42) this.blinkAt = -1;

    // change form: characters lift off, the pupil turns while they are loose, then they settle
    if (t > this.nextMorph && !this.watching) this.morph();
    if (this.burstAt >= 0) {
      const k = (t - this.burstAt) / BURST;
      this.burst = smooth(k / 0.28) * (1 - smooth((k - 0.28) / 0.72));
      this.cat = this.from + (this.target - this.from) * smooth((k - 0.08) / 0.42);
      if (k >= 1) { this.burstAt = -1; this.burst = 0; this.cat = this.target; }
    }
  }

  private blink(t: number) {
    if (this.blinkAt >= 0) return;
    this.blinkAt = t;
    this.nextBlink = t + (Math.random() < 0.16 ? 0.5 : rand(2.4, 6.5));
  }

  get gaze(): [number, number] { return [this.gx.x, this.gy.x]; }
  get pupilSize() { return this.pupil.x; }
  get open() {
    if (this.blinkAt < 0) return this.lid.x;
    const b = this.time - this.blinkAt;
    return this.lid.x * (b < 0.11 ? 1 - smooth(b / 0.11) : smooth((b - 0.14) / 0.28));
  }
}
