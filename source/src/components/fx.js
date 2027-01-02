/* fx.js — particle bursts and score popups. Nothing runs unless something was just emitted. */
const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const lite = (navigator.deviceMemory || 4) <= 2 || (navigator.hardwareConcurrency || 8) <= 4;
const LIMIT = lite ? 120 : 300;

export const FX = {
  parts: [], running: false, off: false,
  get reduced() { return reduce.matches || this.off; },
  init(canvas) { this.cv = canvas; this.cx = canvas.getContext('2d'); this.resize(); },
  resize() {
    if (!this.cv) return;
    const w = window.innerWidth, h = window.innerHeight;
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
  },
  burst(x, y, color, count) {
    if (this.reduced || document.hidden) return;
    for (let i = 0; i < (lite ? Math.ceil(count / 2) : count) && this.parts.length < LIMIT; i++) {
      const a = Math.random() * 6.283, v = 1 + Math.random() * 4;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 1, color, r: 2 + Math.random() * 3 });
    }
    if (!this.running) { this.running = true; requestAnimationFrame(() => this.frame()); }
  },
  clear() { this.parts = []; },
  frame() {
    const c = this.cx; c.clearRect(0, 0, this.cv.width, this.cv.height);
    this.parts = this.parts.filter(p => p.life > 0.02);
    for (const p of this.parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life *= 0.94;
      c.globalAlpha = p.life; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
    }
    c.globalAlpha = 1;
    if (this.parts.length) requestAnimationFrame(() => this.frame()); else this.running = false;
  },
  popup(text, x, y, cls) {
    const e = document.createElement('div'); e.className = 'popup ' + (cls || ''); e.textContent = text;
    e.style.left = Math.max(40, Math.min(window.innerWidth - 40, x)) + 'px'; e.style.top = y + 'px';
    document.body.appendChild(e); setTimeout(() => e.remove(), 900);
  }
};
