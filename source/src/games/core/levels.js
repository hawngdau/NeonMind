/* levels.js — 500 campaign levels in five worlds, plus daily, weekly, event, practice,
   timed and endless configurations. Everything is derived from a fixed seed. */
const MODES = ['match', 'blocks', 'logic', 'matrix', 'memory', 'hex', 'shift', 'laser'];
const INFO = {
  match: { name: 'Neon Match', icon: '◆', blurb: 'Swap tiles to line up three or more.', unit: 'Moves', extra: 5,
    tip: 'Swipe a tile, or tap two neighbours, to swap them. Line up 4 or 5 for special tiles. Ice breaks when you match on it. Crates break when you match beside them.' },
  blocks: { name: 'Block Master', icon: '▦', blurb: 'Drop shapes and clear full lines.', unit: 'Pieces', extra: 4,
    tip: 'Drag a shape onto the board. Fill a whole row or column to clear it. Gems are collected when their line clears.' },
  logic: { name: 'Light Logic', icon: '∿', blurb: 'Join matching lights without crossing.', unit: 'Strokes', extra: 4,
    tip: 'Drag from a light to its twin. A ring marks a waypoint that line must pass through. Fill every cell for three stars.' },
  matrix: { name: 'Number Matrix', icon: '#', blurb: 'Find the missing numbers.', unit: 'Tries', extra: 1,
    tip: 'Tap an empty cell, type the number, then press OK. Read the rule above the grid.' },
  memory: { name: 'Memory Pulse', icon: '✦', blurb: 'Watch the symbols, then repeat them.', unit: 'Lives', extra: 1,
    tip: 'Watch the pads light up, then tap them in order. Read the banner: later levels ask for reverse order or move the pads.' },
  hex: { name: 'Hexa Flow', icon: '⬢', blurb: 'Connect nodes across a honeycomb.', unit: 'Strokes', extra: 4,
    tip: 'Drag from a node to its twin through neighbouring hexagons. Lines cannot cross.' },
  shift: { name: 'Quantum Shift', icon: '⟳', blurb: 'Slide numbers, turn circuits, crack sequences.', unit: 'Moves', extra: 8,
    tip: 'Slide: order the numbers. Circuit: tap tiles to turn them until every one is powered. Sequence: pick the next number.' },
  laser: { name: 'Laser Labyrinth', icon: '✳', blurb: 'Turn mirrors to light every crystal.', unit: 'Turns', extra: 5,
    tip: 'Tap a mirror to turn it. Light every crystal. Splitters send the beam two ways. Locked mirrors cannot turn.' }
};
const WORLDS = [
  { name: 'Neon City', hue: '#00F5FF', alt: '#4361EE', intro: 'The basics of all eight puzzles.' },
  { name: 'Cyber Grid', hue: '#3DF58B', alt: '#00F5FF', intro: 'Crates, gems, walls and reverse memory.' },
  { name: 'Quantum Zone', hue: '#9D4EDD', alt: '#FF2E93', intro: 'Waypoints, beam splitters and moving pads.' },
  { name: 'Dark Dimension', hue: '#FF2E93', alt: '#9D4EDD', intro: 'Locked mirrors and layered objectives.' },
  { name: 'Neural Core', hue: '#FFD166', alt: '#FF8A3D', intro: 'Every mechanic at once.' }
];
const TIERS = ['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'];
const COUNT = 500;
const worldOf = n => Math.min(4, Math.floor((n - 1) / 100));
const isBoss = n => n % 25 === 0;
const specialOf = n => !isBoss(n) && n % 10 === 0 ? ['rush', 'pure', 'tight'][(n / 10) % 3] : '';
const SPECIAL = { rush: 'Rush: beat the clock', pure: 'Pure: no boosters', tight: 'Tight: fewer moves' };
const lerp = (a, b, t) => Math.round(a + (b - a) * t);

/* t = difficulty 0..1, w = world 0..4, d = how many times this mode has appeared */
function params(mode, t, w, d, boss) {
  switch (mode) {
    case 'match': {
      const kind = d < 3 ? 0 : d % 4;
      const c = { size: d < 2 ? 7 : 8, colors: d < 2 ? 4 : t > 0.7 && d % 3 === 0 ? 6 : 5, moves: lerp(22, 21, t),
        target: d < 4 ? 2000 + d * 150 : lerp(2600, 3900, t), ice: 0, crates: 0, collect: 0 };
      if (kind === 1 || boss) c.ice = lerp(4, 12, t);
      if (kind === 2) c.collect = c.colors > 5 ? 12 : lerp(12, 20, t);
      if ((kind === 3 && w >= 1) || (boss && w >= 1)) c.crates = lerp(3, 8, t);
      if (kind === 3 && w === 0) c.ice = 4;
      if (boss) c.collect = 10;
      if (kind || boss) c.target = Math.round(c.target * 0.8);
      if (c.colors > 5) { c.target = Math.round(c.target * 0.7); c.moves += 5; }
      return c;
    }
    case 'blocks': {
      const lines = lerp(3, 11, t) + (boss ? 2 : 0);
      return { size: 8, lines, moves: lines * 4 + 12 + lerp(0, 8, t), pieceTier: t < 0.15 ? 0 : t < 0.55 ? 1 : 2,
        prefill: d < 4 ? 0 : lerp(3, 10, t), gems: (w >= 1 && d % 3 === 1) || (boss && w >= 1) ? lerp(2, 6, t) : 0 };
    }
    case 'logic': {
      const size = t < 0.06 ? 5 : t < 0.25 ? 6 : t < 0.65 ? 7 : 8;
      const walls = w >= 1 && (d % 2 || boss) ? Math.min(size - 3, 1 + Math.floor(t * 4)) : 0;
      const pairs = (size === 5 ? 4 : size === 6 ? 5 : size === 7 ? 6 : 7) + (size > 5 && t < 0.45 ? 1 : 0);
      return { size, pairs, walls, waypoints: w >= 2 && (d % 3 === 0 || boss) ? Math.min(3, w - 1) : 0, moves: pairs + 10 };
    }
    case 'hex': {
      const size = t < 0.15 ? 2 : t < 0.7 ? 3 : 4;
      const walls = w >= 2 && (d % 2 || boss) ? size - 1 : 0;
      const pairs = size === 2 ? 4 : size === 3 ? (t < 0.4 ? 7 : 6) : (t < 0.85 ? 9 : 8);
      return { size, pairs, walls, waypoints: w >= 3 && (d % 3 === 0 || boss) ? 2 : 0, moves: pairs + 10 };
    }
    case 'matrix': {
      const pool = [['step', 'sum'], ['step', 'sum', 'double'], ['sum', 'double', 'fib'], ['double', 'fib', 'product'], ['step', 'sum', 'double', 'fib', 'product']][w];
      const type = d < 2 ? 'step' : pool[d % pool.length];
      const rows = t < 0.1 ? 3 : 4, cols = type === 'product' ? (t > 0.75 ? 4 : 3) : t < 0.1 ? 3 : t < 0.6 ? 4 : 5;
      let blanks = lerp(2, 11, t) + (boss ? 1 : 0);
      if (type === 'sum') blanks = Math.min(blanks, rows + cols - 1);
      if (type === 'product') blanks = Math.min(blanks, rows);
      return { type, rows, cols, blanks, scale: 1 + Math.min(3, w), moves: 3 };
    }
    case 'memory': {
      const variant = w === 0 ? 'forward' : w === 1 ? (d % 2 ? 'reverse' : 'forward') : w === 2 ? (d % 2 ? 'moving' : 'forward') : ['reverse', 'moving', 'forward'][d % 3];
      const hard = variant !== 'forward';
      return { variant, pads: t < 0.1 ? 4 : t < 0.35 ? 6 : 9, length: 3 + Math.floor(t * 5) - (hard ? 1 : 0), rounds: boss ? 4 : 3, moves: 3, speed: lerp(650, 360, t) };
    }
    case 'shift': {
      const variant = ['slide', 'rotate', 'sequence'][d % 3];
      if (variant === 'slide') { const size = t < 0.4 ? 3 : 4, depth = lerp(6, 36, t) + (boss ? 4 : 0); return { variant, size, depth, moves: depth * 3 + 14 }; }
      if (variant === 'rotate') { const size = (t < 0.15 ? 3 : t < 0.4 ? 4 : t < 0.75 ? 5 : 6) + (boss ? 1 : 0); return { variant, size, moves: Math.round(size * size * 2.6) }; }
      return { variant, level: w, rounds: lerp(3, 6, t) + (boss ? 1 : 0), moves: 3 };
    }
    case 'laser': {
      const size = t < 0.15 ? 5 : t < 0.45 ? 6 : t < 0.75 ? 7 : 8;
      const mirrors = lerp(2, 8, t) + (boss ? 1 : 0);
      return { size, mirrors, crystals: 1 + Math.min(2, Math.floor(t * 3)), walls: w >= 1 ? 2 + w : 0, decoys: w >= 1 ? Math.min(5, w + 1) : 0,
        splitters: w >= 2 && (d % 2 || boss) ? 1 : 0, fixed: w >= 3 ? w - 2 : 0, moves: mirrors * 2 + 8 };
    }
  }
}
function build(mode, t, w, d, boss) { return Object.assign({ mode }, params(mode, t, w, d, boss)); }

function goalText(c) {
  switch (c.mode) {
    case 'match': return ['Score ' + c.target, c.ice && 'break all ice', c.crates && 'break all crates', c.collect && 'collect ' + c.collect + ' cyan'].filter(Boolean).join(', ');
    case 'blocks': return 'Clear ' + c.lines + ' lines' + (c.gems ? ' and collect every gem' : '');
    case 'logic': case 'hex': return 'Connect all ' + c.pairs + ' pairs' + (c.waypoints ? ' through their rings' : '');
    case 'matrix': return 'Fill ' + c.blanks + ' missing numbers';
    case 'memory': return 'Repeat ' + c.rounds + ' sequences' + (c.variant === 'reverse' ? ' in reverse' : c.variant === 'moving' ? ' while pads move' : '');
    case 'shift': return c.variant === 'slide' ? 'Put the numbers in order' : c.variant === 'rotate' ? 'Power every tile' : 'Solve ' + c.rounds + ' sequences';
    case 'laser': return 'Light every crystal';
  }
}
function level(n) {
  n = Math.min(COUNT, Math.max(1, Math.floor(n)));
  const mode = MODES[(n - 1) % 8], w = worldOf(n), d = Math.floor((n - 1) / 8), boss = isBoss(n), special = specialOf(n);
  const t = Math.min(1, (n - 1) / 470 + (boss ? 0.06 : 0));
  const cfg = build(mode, t, w, d, boss);
  Object.assign(cfg, { id: n, kind: 'level', world: w, tier: TIERS[w], seed: 7000 + n * 131, boss, special, time: 0,
    title: (boss ? 'Boss ' : 'Level ') + n, noBoosters: special === 'pure' });
  if (special === 'rush') cfg.time = 180;
  if (special === 'tight' && mode !== 'matrix' && mode !== 'memory' && !(mode === 'shift' && cfg.variant === 'sequence')) cfg.moves = Math.ceil(cfg.moves * 0.85);
  if (boss && n % 100 === 0) cfg.time = 300;
  cfg.goal = goalText(cfg);
  return cfg;
}
/* Modes reached without the campaign */
function make(mode, t, w, d, seed, extra) {
  const cfg = build(mode, t, w, d, false);
  Object.assign(cfg, { id: 0, world: w, seed: seed >>> 0, time: 0, boss: false, special: '' }, extra);
  cfg.goal = cfg.goal || goalText(cfg);
  return cfg;
}
function free(mode, kind) {
  const cfg = make(mode, 0.18, 0, 5, Date.now() % 1e9, { kind, tier: kind === 'timed' ? 'Timed' : 'Endless', title: INFO[mode].name });
  cfg.time = kind === 'timed' ? 90 : 0;
  cfg.goal = kind === 'timed' ? 'Score as much as you can' : 'Keep going for a high score';
  if (mode === 'match') Object.assign(cfg, { ice: 0, collect: 0, crates: 0 });
  if (mode === 'blocks') Object.assign(cfg, { prefill: 0, gems: 0 });
  if (!['matrix', 'memory'].includes(mode) && !(mode === 'shift' && cfg.variant === 'sequence')) cfg.moves = null;
  return cfg;
}
const DIFFICULTY = [['Easy', 0.05, 0, 3], ['Medium', 0.35, 1, 17], ['Hard', 0.75, 3, 33]];
function practice(mode, diff, variantIndex) {
  const [label, t, w, d] = DIFFICULTY[diff];
  const cfg = make(mode, t, w, d + (variantIndex || 0), Date.now() % 1e9, { kind: 'practice', tier: 'Practice · ' + label, title: INFO[mode].name });
  if (!['matrix', 'memory'].includes(mode) && !(mode === 'shift' && cfg.variant === 'sequence')) cfg.moves = null;
  return cfg;
}
const dayNumber = dateStr => Math.floor(Date.parse(dateStr + 'T00:00:00Z') / 864e5);
/* weeks run Monday to Sunday */
const weekNumber = dateStr => Math.floor((dayNumber(dateStr) + 3) / 7);
function daily(dateStr) {
  const n = dayNumber(dateStr);
  return make(MODES[n % 8], 0.3, 1, 8 + (n % 12), n * 977 + 13, { kind: 'daily', tier: 'Daily', title: 'Daily ' + dateStr, date: dateStr });
}
function weekly(dateStr) {
  const n = weekNumber(dateStr);
  return make(MODES[(n * 3) % 8], 0.65, 3, 21 + (n % 9), n * 3571 + 5, { kind: 'weekly', tier: 'Weekly', title: 'Weekly challenge', week: n });
}
/* Seasonal events run on fixed calendar windows (month, day). */
const EVENTS = [
  { id: 'frost', name: 'Frost Circuit', from: [12, 15], to: [1, 10], modes: ['match', 'laser', 'hex', 'memory', 'blocks'] },
  { id: 'bloom', name: 'Neon Bloom', from: [3, 20], to: [4, 15], modes: ['logic', 'matrix', 'match', 'shift', 'hex'] },
  { id: 'solar', name: 'Solar Surge', from: [6, 20], to: [7, 15], modes: ['laser', 'blocks', 'memory', 'logic', 'shift'] },
  { id: 'void', name: 'Void Night', from: [10, 15], to: [11, 5], modes: ['memory', 'hex', 'shift', 'laser', 'matrix'] }
];
function activeEvent(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number), v = m * 100 + d;
  for (const e of EVENTS) {
    const a = e.from[0] * 100 + e.from[1], b = e.to[0] * 100 + e.to[1];
    if (a <= b ? v >= a && v <= b : v >= a || v <= b) {
      const year = a > b && v <= b ? y - 1 : y;
      return Object.assign({ key: e.id + '-' + year, ends: (a > b && v >= a ? y + 1 : y) + '-' + String(e.to[0]).padStart(2, '0') + '-' + String(e.to[1]).padStart(2, '0') }, e);
    }
  }
  return null;
}
function nextEvent(dateStr) {
  const [, m, d] = dateStr.split('-').map(Number), v = m * 100 + d;
  const later = EVENTS.map(e => ({ e, v: e.from[0] * 100 + e.from[1] })).sort((a, b) => a.v - b.v);
  return (later.find(x => x.v > v) || later[0]).e;
}
function eventStage(event, stage) {
  const i = EVENTS.findIndex(e => e.id === event.id);
  return make(event.modes[stage], 0.1 + stage * 0.12, Math.min(3, stage), 6 + stage * 3, 90000 + i * 100 + stage + Number(event.key.slice(-4)) * 7,
    { kind: 'event', tier: 'Event stage ' + (stage + 1), title: event.name, event: event.key, stage });
}

export const Levels = { MODES, INFO, WORLDS, TIERS, SPECIAL, DIFFICULTY, COUNT, worldOf, isBoss, specialOf, level, free, practice, daily, weekly, weekNumber, dayNumber, activeEvent, nextEvent, eventStage, EVENTS };
