/* help.js — short instructions per puzzle, and a note the first time a mechanic appears. */
export const HELP = {
  match: ['Swipe a tile, or tap two neighbours, to swap them.', 'Line up three or more of one shape. Four or five makes a special tile.', 'Reach the target before moves run out.'],
  blocks: ['Drag a shape onto the board, or tap it and then tap a square.', 'Fill a whole row or column to clear it.', 'Several lines in a row build a combo.'],
  logic: ['Drag from a light to its twin.', 'Lines cannot cross. Drawing over a line cuts it.', 'Join every pair. Fill every cell for three stars.'],
  matrix: ['Read the rule above the grid.', 'Tap an empty cell, type the number and press OK.', 'Three wrong answers end the puzzle.'],
  memory: ['Watch the pads light up.', 'Tap them back in order.', 'Read the banner: some rounds ask for reverse order.'],
  hex: ['Drag from a node to its twin through neighbouring hexagons.', 'Lines cannot cross.', 'Fill every hexagon for three stars.'],
  shift: ['Slide: tap a tile next to the gap to move it.', 'Circuit: tap tiles to turn them until every one has power.', 'Sequence: pick the number that comes next.'],
  laser: ['Tap a mirror to turn it.', 'Guide the beam through every crystal.', 'Marked mirrors are fixed and cannot turn.']
};
export const MECHANICS = {
  ice: ['Ice', 'Match tiles on top of ice to break it.'],
  crates: ['Crates', 'Match right beside a crate to break it.'],
  collect: ['Collection', 'Clear the required number of cyan diamonds.'],
  gems: ['Gems', 'Clear the line through a gem to collect it.'],
  walls: ['Walls', 'Lines and beams cannot pass through walls.'],
  waypoints: ['Rings', 'That pair’s line must pass through its numbered ring.'],
  reverse: ['Reverse order', 'Repeat the sequence backwards.'],
  moving: ['Moving pads', 'The pads change places before you answer.'],
  circuit: ['Circuit', 'Turn tiles until power reaches every one.'],
  sequence: ['Sequence', 'Pick the number that comes next.'],
  splitters: ['Splitter', 'A double mirror lets the beam through and reflects it.'],
  fixed: ['Locked mirrors', 'Mirrors with a dot cannot be turned.']
};
export function mechanicsOf(c) {
  const out = ['ice', 'crates', 'collect', 'gems', 'walls', 'waypoints', 'splitters', 'fixed'].filter(k => c[k] > 0);
  if (c.mode === 'memory' && c.variant !== 'forward') out.push(c.variant);
  if (c.mode === 'shift' && c.variant !== 'slide') out.push(c.variant === 'rotate' ? 'circuit' : 'sequence');
  return out;
}
export const helpHtml = mode => '<ol class="how">' + HELP[mode].map(t => '<li>' + t + '</li>').join('') + '</ol>';
