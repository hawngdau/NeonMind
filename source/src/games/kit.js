import { Audio } from '../services/audio.js';

export const A = (n, a) => Audio.play(n, a);
export const COLORS = ['#00F5FF', '#FF2E93', '#FFD166', '#9D4EDD', '#4361EE', '#3DF58B', '#FF8A3D', '#F4F7FF'];
export const SHAPE = [
  'M50 6 94 50 50 94 6 50Z', 'M50 8a42 42 0 1 1-.1 0Z', 'M50 7 95 88H5Z', 'M14 14H86V86H14Z',
  'M50 5 62 37 96 39 69 60 79 94 50 74 21 94 31 60 4 39 38 37Z', 'M35 8H65V35H92V65H65V92H35V65H8V35H35Z',
  'M27 9H73L96 50 73 91H27L4 50Z', 'M62 6A45 45 0 1 0 94 70 36 36 0 0 1 62 6Z', 'M50 8 92 39 76 90H24L8 39Z'];
export const glyph = i => '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + SHAPE[i] + '" fill="' + COLORS[i % 8] + '"/></svg>';
export const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
export const center = node => { const r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
export const cellFromPoint = (board, n, x, y) => {
  const b = board.getBoundingClientRect();
  const r = Math.floor((y - b.top) / b.height * n), c = Math.floor((x - b.left) / b.width * n);
  return r >= 0 && c >= 0 && r < n && c < n ? [r, c] : null;
};
/* Size a square or rectangular board to the free space. */
export function fit(stage, board, ratio, reserve, max) {
  const w = stage.clientWidth, h = stage.clientHeight - (reserve || 0);
  const width = Math.max(150, Math.floor(Math.min(w, h * ratio, max || 560)));
  board.style.width = width + 'px'; board.style.height = Math.floor(width / ratio) + 'px';
  return width;
}


/* Arrow keys and Enter for boards that are drawn rather than built from buttons.
   move(dr, dc) returns the cursor's box as [left, top, width, height] in per cent; pick() acts on it. */
export function keyboard(board, label, move, pick) {
  const cursor = el('div', 'kcursor', board); cursor.hidden = true;
  const place = box => { if (!box) return; cursor.hidden = false; ['left', 'top', 'width', 'height'].forEach((k, i) => { cursor.style[k] = box[i] + '%'; }); };
  const STEP = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  board.tabIndex = 0; board.setAttribute('role', 'application'); board.setAttribute('aria-label', label + '. Use arrow keys and Enter.');
  board.addEventListener('keydown', e => {
    if (STEP[e.key]) { e.preventDefault(); place(move(...STEP[e.key])); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); place(move(0, 0)); pick(); }
  });
  board.addEventListener('pointerdown', () => { cursor.hidden = true; });
  return { hide() { cursor.hidden = true; } };
}
export const clamp = (v, n) => Math.max(0, Math.min(n - 1, v));
export const gridBox = (r, c, n) => [c / n * 100, r / n * 100, 100 / n, 100 / n];
