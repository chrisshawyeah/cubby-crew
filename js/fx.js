// The flat effects layer over everything (from Crumble Crew): a thing's picture flying from the
// room to its cubby or the basket, puffs and rings, and confetti.

// A player who asks for less motion gets no rings or confetti; the pictures still fly, since they
// show where each thing went.
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export class Fx {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.flies = [];
    this.rings = [];   // muzzle flashes and puffs: expanding rings that fade
    this.confetti = [];
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
  }

  // A picture flies from (x0, y0) to wherever to() says, in an arc, growing a little then settling,
  // over `dur` seconds; onEnd runs when it lands.
  fly(img, x0, y0, to, { size = 44, dur = 0.42, onEnd = null } = {}) {
    this.flies.push({ img, x0, y0, to, size, dur, t: 0, onEnd, bend: (Math.random() - 0.5) * 50 });
  }

  // A ring at (x, y) growing from r0 to r1 pixels over `life` seconds as it fades.
  ring(x, y, color, r0, r1, life, width) {
    if (calm()) return;
    if (this.rings.length > 80) this.rings.shift();
    this.rings.push({ x, y, color, r0, r1, life, max: life, width, dots: 0 });
  }

  // A crew member leaves: a puff of its colour, with a few sparks thrown out.
  poof(x, y, color) {
    if (calm()) return;
    this.ring(x, y, color, 10, 40, 0.32, 5);
    this.rings[this.rings.length - 1].dots = 7;
  }

  // The board jumped (an undo, a restart, another room): the pictures still flying and the rings
  // still fading belong to the board that was, so they go at once, and no flight's onEnd runs, since
  // it would act on that board. Confetti belongs to no board and keeps falling.
  cancel() {
    this.flies = [];
    this.rings = [];
  }

  get busy() { return this.flies.length > 0 || this.confetti.length > 0 || this.rings.length > 0; }

  party() {
    if (calm()) return;
    const colors = ['#ff4b5c', '#ffd23f', '#36c46f', '#3f7cff', '#ff6fb3', '#9a5cf5', '#ff9a2e', '#1fc6bd'];
    for (let k = 0; k < 140; k++) {
      this.confetti.push({
        x: this.w / 2 + (Math.random() - 0.5) * 60, y: this.h * 0.38,
        vx: (Math.random() - 0.5) * 900, vy: -300 - Math.random() * 700,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
        w: 8 + Math.random() * 8, h: 4 + Math.random() * 5, color: colors[k % colors.length], life: 2.2 + Math.random(),
      });
    }
  }

  update(dt) {
    // An empty layer stays empty: it is cleared only while something is drawn or was drawn last time,
    // so a still screen costs the phone nothing here either.
    const busy = this.busy;
    if (!busy && !this.drew) return;
    this.drew = busy;
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = this.rings.length - 1; k >= 0; k--) {
      const r = this.rings[k];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(k, 1); continue; }
      const e = Math.min(1, Math.max(0, 1 - r.life / r.max)), ease = 1 - (1 - e) ** 3;
      const rad = r.r0 + (r.r1 - r.r0) * ease;
      g.globalAlpha = (1 - e) * 0.9;
      g.strokeStyle = r.color;
      g.lineWidth = r.width * (1 - e * 0.6);
      g.beginPath(); g.arc(r.x, r.y, rad, 0, Math.PI * 2); g.stroke();
      if (r.dots) {
        g.fillStyle = r.color;
        for (let q = 0; q < r.dots; q++) {
          const a = (q / r.dots) * Math.PI * 2 + 0.4;
          g.beginPath(); g.arc(r.x + Math.cos(a) * rad * 1.25, r.y + Math.sin(a) * rad * 1.25, 3.5 * (1 - e), 0, Math.PI * 2); g.fill();
        }
      }
    }
    // The rings leave their fade behind; the pictures fly at full strength.
    g.globalAlpha = 1;
    for (let k = this.flies.length - 1; k >= 0; k--) {
      const f = this.flies[k];
      f.t += dt;
      const p = Math.min(1, f.t / f.dur), e = 1 - (1 - p) ** 2;
      const end = f.to();
      const mx = (f.x0 + end.x) / 2 + f.bend, my = Math.min(f.y0, end.y) - 70;
      const x = (1 - e) * (1 - e) * f.x0 + 2 * (1 - e) * e * mx + e * e * end.x;
      const y = (1 - e) * (1 - e) * f.y0 + 2 * (1 - e) * e * my + e * e * end.y;
      const s = f.size * (1 + 0.35 * Math.sin(Math.PI * p));
      if (f.img && f.img.complete && f.img.naturalWidth) g.drawImage(f.img, x - s / 2, y - s / 2, s, s);
      else { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, s / 3, 0, Math.PI * 2); g.fill(); }
      if (p >= 1) { this.flies.splice(k, 1); f.onEnd?.(); }
    }
    for (let k = this.confetti.length - 1; k >= 0; k--) {
      const c = this.confetti[k];
      c.life -= dt;
      if (c.life <= 0 || c.y > this.h + 40) { this.confetti.splice(k, 1); continue; }
      c.vy += 900 * dt; c.vx *= Math.pow(0.5, dt); c.vy *= Math.pow(0.7, dt);
      c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt;
      g.save();
      g.translate(c.x, c.y); g.rotate(c.r);
      g.scale(1, Math.cos(c.r * 1.7));
      g.fillStyle = c.color;
      g.globalAlpha = Math.min(1, c.life);
      g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      g.restore();
    }
    g.globalAlpha = 1;
  }
}
