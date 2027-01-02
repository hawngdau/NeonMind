import { A } from './kit.js';

export const isScoreAttack = cfg => cfg.kind === 'timed' || cfg.kind === 'endless';
export const starsFor = left => left >= 0.35 ? 3 : left >= 0.15 ? 2 : 1;

/* After a solved board in Endless or Timed: score it, then deal the next one. */
export function nextBoard(S, state, fresh, draw, points) {
  state.boards++; state.busy = true; S.addScore(points); A('reward'); S.toast('Solved ' + state.boards);
  S.wait(600).then(() => { fresh(); state.busy = false; S.clearHistory(); draw(); });
}
