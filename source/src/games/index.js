/* Every puzzle board. A factory takes a session and returns
   { busy, save, restore, hint, shuffle, bomb, disarm, resize, destroy }. */
import { match } from './match/board.js';
import { blocks } from './blocks/board.js';
import { logic, hex } from './flow/board.js';
import { matrix } from './matrix/board.js';
import { memory } from './memory/board.js';
import { slide } from './shift/slide.js';
import { rotate } from './shift/circuit.js';
import { sequence } from './shift/sequence.js';
import { laser } from './laser/board.js';

const SHIFT = { slide, rotate, sequence };
export const Modes = { match, blocks, logic, hex, matrix, memory, laser, shift: S => SHIFT[S.cfg.variant](S) };
