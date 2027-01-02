/* game.js — game sessions: timer, boosters, rewards, results, rescue. Screens live in app.js. */
import { Store } from '../services/storage.js';
import { Audio } from '../services/audio.js';
import { Levels } from '../core/levels.js';
import { Economy } from '../services/economy.js';
import { Achievements } from '../services/achievements.js';
import { Missions } from '../services/missions.js';
import { Analytics } from '../services/analytics.js';
import { Ads } from '../services/ads.js';
import { Leaderboard } from '../services/leaderboard.js';
import { FX } from '../components/fx.js';
import { $, esc, toast, modal, closeModal, btn, calm, hideToast } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { Stats } from '../services/stats.js';
import { Streak } from '../services/streak.js';
import { mechanicsOf, MECHANICS, helpHtml } from '../games/help.js';
import { rng } from '../core/rng.js';
import { router } from './router.js';
import { Modes } from '../games/index.js';
import { COLORS } from '../games/kit.js';

const data = () => Store.data;
const scoreAttack = cfg => cfg.kind === 'timed' || cfg.kind === 'endless';
const isSequence = cfg => cfg.mode === 'shift' && cfg.variant === 'sequence';
function unitOf(cfg) {
  if (isSequence(cfg)) return 'Tries';
  if (cfg.mode === 'shift' && cfg.variant === 'rotate') return 'Turns';
  return Levels.INFO[cfg.mode].unit;
}
const extraOf = cfg => isSequence(cfg) ? 1 : Levels.INFO[cfg.mode].extra;

let S = null, waits = [];

function start(cfg) {
  /* the single gate for campaign access */
  if (cfg.kind === 'level' && cfg.id > data().unlocked) { toast('Clear level ' + data().unlocked + ' first'); return false; }
  end();
  hideToast();
  router.show('game');
  Missions.refresh();
  const stage = $('#stage'); stage.innerHTML = '';
  const session = S = {
    cfg, stage, rand: rng(cfg.seed), score: 0, moves: cfg.moves, mistakes: 0, used: 0,
    timeLeft: cfg.time ? cfg.time * 1000 : null, frozen: 0, played: 0, paused: false, over: false, finished: false,
    history: [], assisted: false, rescued: false, mode: null,
    locked() { return this.paused || this.over || S !== this; },
    addScore(pts, x, y) { this.score += Math.round(pts); hud(); if (x) FX.popup('+' + Math.round(pts), x, y); },
    combo(k) {
      data().stats.bestCombo = Math.max(data().stats.bestCombo, k);
      if (k > 1) { FX.popup('Combo ×' + k, window.innerWidth / 2, window.innerHeight * 0.32, 'big'); Audio.vibrate(30); }
    },
    shake() { if (calm()) return; stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); Audio.vibrate(40); },
    toast,
    progress(text, frac) { $('#goaltext').textContent = text; $('#bar i').style.width = (Math.max(0, Math.min(1, frac)) * 100) + '%'; $('#bar').hidden = scoreAttack(cfg); },
    checkpoint(snap) {
      this.history.push({ mode: snap || this.mode.save(), score: this.score, moves: this.moves, mistakes: this.mistakes, rand: this.rand.get() });
      if (this.history.length > 20) this.history.shift();
    },
    clearHistory() { this.history = []; },
    useMove() { this.used++; data().stats.moves++; if (this.moves !== null) this.moves = Math.max(0, this.moves - 1); hud(); },
    mistake() { this.mistakes++; },
    bombUsed() { if (cfg.kind !== 'practice') spendBooster('bomb'); this.assisted = true; tray(); },
    wait(ms) { return new Promise(res => waits.push({ s: this, t: calm() ? Math.min(ms, 120) + (ms > 300 ? ms - 120 : 0) : ms, res })); },
    win(stars) { if (this.over) return; this.over = true; later(() => victory(stars), 550); },
    outOfMoves(reason) { this.fail(reason, 'extra'); },
    stuck(reason) { this.fail(reason, 'stuck'); },
    fail(reason, type) { if (this.over) return; this.over = true; later(() => gameover(reason, type), 550); }
  };
  function later(fn, ms) { setTimeout(() => { if (S === session) fn(); }, ms); }
  $('#title').textContent = cfg.title;
  $('#tier').textContent = Levels.INFO[cfg.mode].name + ' · ' + cfg.tier + (cfg.special ? ' · ' + Levels.SPECIAL[cfg.special] : '');
  session.mode = Modes[cfg.mode](session);
  runTicker(true);
  data().stats.games++;
  const day = Missions.Clock.today();
  const act = data().activity[day] || (data().activity[day] = { games: 0, wins: 0, time: 0 });
  act.games++;
  Object.keys(data().activity).sort().slice(0, -30).forEach(k => delete data().activity[k]);
  Missions.report('start'); Missions.report('mode', 1, cfg.mode);
  const props = { level: cfg.kind === 'level' ? cfg.id : 0 };
  Analytics.track('game_started', props);
  if (cfg.kind === 'level' && data().stars[cfg.id]) Analytics.track('level_replayed', props);
  Store.save();
  hud(); tray();
  requestAnimationFrame(() => { if (S === session) session.mode.resize(); });
  const seen = data().seen, fresh = mechanicsOf(cfg).filter(m => !seen['m:' + m]);
  const newMode = !seen[cfg.mode];
  const goal = '<p class="goal">Goal: ' + esc(cfg.goal) + '</p>';
  const notes = (cfg.boss ? '<p class="gold">Boss puzzle: extra rewards' + (cfg.time ? ', against the clock' : '') + '</p>' : '') +
    (cfg.special ? '<p class="gold">' + Levels.SPECIAL[cfg.special] + '</p>' : '');
  if ((data().settings.tips && (newMode || fresh.length)) || cfg.boss || cfg.special) {
    seen[cfg.mode] = 1; fresh.forEach(m => { seen['m:' + m] = 1; }); Store.save();
    session.paused = true;
    const how = newMode ? helpHtml(cfg.mode) : fresh.map(m => '<p class="new"><b>New: ' + MECHANICS[m][0] + '</b> ' + MECHANICS[m][1] + '</p>').join('');
    modal('<h2>' + (cfg.boss ? 'Boss ' + cfg.id : Levels.INFO[cfg.mode].name) + '</h2>' + how + goal + notes + btn('go', 'Start', 'primary'),
      { go: () => { closeModal(); session.paused = false; } });
  } else toast(cfg.goal);
  return true;
}
function end() {
  if (!S) return;
  record();
  if (S.mode) S.mode.destroy();
  FX.clear(); runTicker(false);
  S = null; waits = []; $('#stage').innerHTML = '';
  Store.save();
}
/* playtime is added once, when a session is left or finished */
function record() {
  if (!S || !S.played) return;
  const sec = Math.round(S.played / 1000), act = data().activity[Missions.Clock.today()];
  data().stats.playtime += sec; if (act) act.time += sec;
  S.played = 0;
}
function hud() {
  if (!S) return;
  $('#score').textContent = S.score;
  $('#movelabel').textContent = unitOf(S.cfg);
  $('#moves').textContent = S.moves === null ? '∞' : S.moves;
  $('#timebox').hidden = S.timeLeft === null;
  if (S.timeLeft !== null) {
    const t = Math.ceil(S.timeLeft / 1000);
    $('#time').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    $('#timebox').classList.toggle('low', t <= 10 && !S.frozen);
    $('#timebox').classList.toggle('frozen', S.frozen > 0);
  }
}
function tray() {
  const t = $('#boosters'); t.innerHTML = '';
  if (!S) return;
  const practice = S.cfg.kind === 'practice';
  Object.keys(Economy.BOOSTERS).forEach(k => {
    const info = Economy.BOOSTERS[k], b = document.createElement('button'), n = data().boosters[k];
    b.type = 'button'; b.className = 'boost'; b.dataset.k = k;
    if (S.cfg.noBoosters || (k === 'freeze' && S.timeLeft === null) || (k === 'extra' && S.moves === null)) b.classList.add('off');
    b.innerHTML = icon(k) + '<small>' + info.name + '</small><em>' + (practice ? 'free' : n || info.cost + 'c') + '</em>';
    b.setAttribute('aria-label', info.name + (practice ? ', free' : ', ' + n + ' owned'));
    t.appendChild(b);
  });
}
function spendBooster(k) {
  Economy.use(k);
  Missions.report('booster');
  Analytics.track('booster_used', { booster: k, level: S && S.cfg.kind === 'level' ? S.cfg.id : 0 });
  if (k === 'hint') Analytics.track('hint_used', { level: S && S.cfg.kind === 'level' ? S.cfg.id : 0 });
}
function useBooster(k) {
  const s = S;
  if (!s || s.locked()) return;
  const practice = s.cfg.kind === 'practice';
  if (s.cfg.noBoosters) return toast('This is a Pure level: no boosters');
  if (k !== 'freeze' && s.mode.busy()) return toast('Wait for the board to settle');
  if (k === 'freeze' && s.timeLeft === null) return toast('This game has no timer');
  if (k === 'extra' && s.moves === null) return toast('This game has no move limit');
  if (k === 'undo' && !s.history.length) return toast('Nothing to undo yet');
  if (s.mode.disarm) s.mode.disarm();
  if (!practice && !data().boosters[k]) return offerBooster(s, k);
  if (k === 'bomb') { if (!s.mode.bomb()) toast('Bomb cannot be used here'); return; }
  let ok = true;
  if (k === 'hint') ok = s.mode.hint();
  else if (k === 'shuffle') ok = s.mode.shuffle();
  else if (k === 'freeze') s.frozen = 15000;
  else if (k === 'extra') s.moves += extraOf(s.cfg);
  else if (k === 'undo') {
    const h = s.history.pop();
    s.score = h.score; s.moves = h.moves; s.mistakes = h.mistakes; s.rand.set(h.rand); s.mode.restore(h.mode);
  }
  if (!ok) return toast('Not available right now');
  if (!practice) spendBooster(k);
  if (k !== 'freeze') s.assisted = true;
  Audio.play(k === 'freeze' ? 'reward' : 'click');
  const r = $('#stage').getBoundingClientRect();
  FX.burst(r.left + r.width / 2, r.top + r.height / 2, k === 'freeze' ? '#9ff6ff' : '#9D4EDD', 30);
  if (k === 'freeze') toast('Timer frozen for 15 seconds');
  if (k === 'extra') toast('+' + extraOf(s.cfg) + ' ' + unitOf(s.cfg).toLowerCase());
  hud(); tray();
}
/* Out of a booster: buying always needs a confirmation. */
function offerBooster(s, k) {
  const info = Economy.BOOSTERS[k];
  s.paused = true;
  const back = () => { closeModal(); s.paused = false; };
  const adOk = k === 'hint' && Ads.canReward();
  modal('<h2>Buy ' + info.name + '?</h2><p>Costs ' + info.cost + ' coins. You have ' + data().coins + '.</p>' +
    btn('buy', 'Buy for ' + info.cost, 'primary') + (adOk ? btn('ad', 'Watch an ad for 1 ' + info.name) : '') + btn('no', 'Cancel'), {
    buy: () => { back(); if (Economy.buyBooster(k)) { Audio.play('reward'); tray(); useBooster(k); } else toast('Not enough coins'); },
    ad: async () => { const r = await Ads.rewarded('hint', () => { data().boosters[k]++; }); if (S !== s) return; back(); if (r.ok) { tray(); useBooster(k); } else toast('No reward: the ad did not finish'); },
    no: back
  });
}

/* One ticker drives game delays and countdowns, so pausing freezes both. It exists only while a game does. */
let last = 0, ticker = 0;
function runTicker(on) {
  if (on && !ticker) { last = performance.now(); ticker = setInterval(tick, 40); }
  else if (!on && ticker) { clearInterval(ticker); ticker = 0; }
}
function tick() {
  const now = performance.now(), dt = Math.min(200, now - last); last = now;
  if (!S || S.paused || document.hidden) return;
  if (!S.over) S.played += dt;
  const due = [];
  waits = waits.filter(w => { if (w.s !== S) return false; w.t -= dt; if (w.t > 0) return true; due.push(w); return false; });
  due.forEach(w => w.res());
  if (S && !S.over && S.timeLeft !== null) {
    if (S.frozen > 0) S.frozen = Math.max(0, S.frozen - dt); else S.timeLeft = Math.max(0, S.timeLeft - dt);
    hud();
    if (S.timeLeft <= 0) { S.over = true; if (S.cfg.kind === 'timed') victory(0); else gameover('Time is up', 'time'); }
  }
}

/* ---------- Results ---------- */
const scoreKey = cfg => cfg.kind === 'level' ? 'L' + cfg.id : cfg.kind === 'timed' || cfg.kind === 'endless' ? cfg.kind + ':' + cfg.mode : cfg.kind;
function saveScore(s) {
  if (s.cfg.kind === 'practice') return { best: s.score, isNew: false };
  const key = scoreKey(s.cfg), best = data().high[key] || 0;
  if (s.score > best) data().high[key] = s.score;
  return { best: Math.max(best, s.score), isNew: s.score > best && best > 0 };
}
/* what a win pays; each one-off reward has its own claim key */
function payout(s, stars, notes) {
  const d = data(), cfg = s.cfg, perfect = stars === 3 && !s.assisted && !s.rescued;
  let coins = 0, xp = 0, gems = 0;
  const once = (reward, reason, key) => Economy.grant(reward, reason, key);
  if (cfg.kind === 'level') {
    const old = d.stars[cfg.id] || 0;
    if (!old) { coins = 20 + 10 * stars; xp = 40 + 20 * stars + Math.floor(cfg.id / 5); }
    else { coins = 10 * Math.max(0, stars - old); xp = 10; }
    if (perfect && once({ coins: 25 }, 'Perfect level ' + cfg.id, 'perfect:' + cfg.id)) notes.push('Perfect bonus +25 coins');
    if (cfg.boss && once({ coins: 100, gems: 3 }, 'Boss ' + cfg.id, 'boss:' + cfg.id)) { notes.push('Boss reward +100 coins, +3 gems'); d.stats.bosses++; Missions.report('boss'); }
    if (cfg.special && once({ coins: 40, gems: 1 }, 'Challenge level ' + cfg.id, 'special:' + cfg.id)) notes.push('Challenge reward +40 coins, +1 gem');
    d.stars[cfg.id] = Math.max(old, stars);
    d.unlocked = Math.max(d.unlocked, Math.min(Levels.COUNT, cfg.id + 1));
    d.current = Math.min(Levels.COUNT, cfg.id + 1);
    if (stars > old) Missions.report('stars', stars - old);
  } else if (cfg.kind === 'daily') {
    if (Missions.Clock.trusted() && !Economy.claimed('daily:' + cfg.date)) {
      d.daily.streak = d.daily.last === Missions.Clock.today(-1) ? d.daily.streak + 1 : 1;
      d.daily.best = Math.max(d.daily.best, d.daily.streak); d.daily.last = cfg.date;
      const bonus = 10 * Math.min(7, d.daily.streak);
      once({ coins: 80 + bonus, xp: 120 }, 'Daily challenge', 'daily:' + cfg.date);
      Streak.complete(cfg.date);
      d.stats.dailies++; Missions.report('daily'); Analytics.track('daily_completed');
      notes.push(d.daily.streak + '-day streak: +' + (80 + bonus) + ' coins, +120 XP');
    } else notes.push('Today’s reward was already claimed');
  } else if (cfg.kind === 'weekly') {
    if (Missions.Clock.trusted() && once({ coins: 400, gems: 10, xp: 400 }, 'Weekly challenge', 'weekly:' + cfg.week)) { d.stats.weeklies++; d.weekly = { last: cfg.week }; notes.push('Weekly reward +400 coins, +10 gems'); }
    else notes.push('This week’s reward was already claimed');
  } else if (cfg.kind === 'event') {
    const reward = { coins: 60 + 30 * cfg.stage, gems: cfg.stage === 4 ? 10 : 0, xp: 80 };
    if (once(reward, cfg.title + ' stage ' + (cfg.stage + 1), 'event:' + cfg.event + ':' + cfg.stage)) {
      d.events[cfg.event] = Math.max(d.events[cfg.event] || 0, cfg.stage + 1);
      notes.push('Event reward +' + reward.coins + ' coins' + (reward.gems ? ', +' + reward.gems + ' gems' : ''));
    } else notes.push('Stage reward already claimed');
  } else if (cfg.kind !== 'practice') { coins = Math.min(60, Math.floor(s.score / 200)); xp = Math.min(300, Math.floor(s.score / 40)); }
  return { coins, xp, gems, perfect };
}
function victory(stars) {
  const s = S, d = data(), cfg = s.cfg, notes = [], practice = cfg.kind === 'practice';
  if (s.finished) return;
  s.finished = true;
  const level = Achievements.playerLevel(d.xp), rank = Achievements.rankOf(d.xp), seconds = Math.round(s.played / 1000);
  const pay = payout(s, stars, notes);
  Economy.grant({ coins: pay.coins, xp: pay.xp }, cfg.title);
  if (!practice) {
    d.stats.wins++; if (pay.perfect) d.stats.perfect++;
    const act = d.activity[Missions.Clock.today()]; if (act) act.wins++;
    Missions.report('win'); Missions.report('score', s.score);
    if (cfg.kind !== 'endless' && cfg.kind !== 'timed') {
      const k = scoreKey(cfg);
      if (cfg.kind !== 'level' && seconds && (!d.fastest[k] || seconds < d.fastest[k])) d.fastest[k] = seconds;
    }
    Analytics.track('level_completed', { level: cfg.kind === 'level' ? cfg.id : 0, moves: s.used, seconds });
  }
  const now = Achievements.playerLevel(d.xp);
  let levelUp = '';
  if (now > level) {
    Economy.grant({ coins: 50 * (now - level) }, 'Level up');
    levelUp = '<p class="levelup">Level ' + now + (Achievements.rankOf(d.xp) !== rank ? ' · ' + Achievements.rankOf(d.xp) + ' rank' : '') + '</p>';
  }
  const hs = saveScore(s);
  const result = { won: true, score: s.score, stars: scoreAttack(cfg) || practice ? 0 : stars, seconds, moves: s.used };
  if (!s.lost) Stats.record(cfg, result); /* a run that already ended is counted once */
  Achievements.check().forEach(b => notes.push(b));
  record(); Store.save();
  Leaderboard.submit({ key: scoreKey(cfg), seed: cfg.seed, score: s.score, seconds, moves: s.used });
  Audio.play('win'); Audio.vibrate([40, 60, 80]);
  celebrate(s);
  const attack = scoreAttack(cfg);
  const starRow = attack || practice ? '' : '<div class="stars" aria-label="' + stars + ' of 3 stars">' + [1, 2, 3].map(i => '<b class="' + (i <= stars ? 'on' : '') + '" style="--i:' + i + '">★</b>').join('') + '</div>';
  const hasNext = cfg.kind === 'level' && cfg.id < Levels.COUNT;
  const eventNext = cfg.kind === 'event' && cfg.stage < 4;
  const double = pay.coins > 0 && Ads.canReward();
  const onward = async go => { await Ads.betweenLevels(); if (S === s) go(); };
  modal('<h2>' + (practice ? 'Practice solved' : attack ? 'Run complete' : cfg.boss ? 'Boss defeated' : cfg.id === Levels.COUNT ? 'All levels beaten' : 'Level complete') + '</h2>' + starRow +
    '<p class="bigscore">' + s.score + '</p>' + (practice ? '<p>Practice games give no rewards.</p>' : '<p>' + (hs.isNew ? 'New high score' : 'Best ' + hs.best) + '</p><p class="gold">+' + pay.coins + ' coins · +' + pay.xp + ' XP</p>') +
    levelUp + notes.map(n => '<p class="note">' + esc(n) + '</p>').join('') +
    (double ? btn('double', 'Watch an ad to double ' + pay.coins + ' coins') : '') +
    (hasNext ? btn('next', 'Next level', 'primary') : '') + (eventNext ? btn('stage', 'Next stage', 'primary') : '') +
    btn('again', practice || attack ? 'Play again' : 'Replay', hasNext || eventNext ? '' : 'primary') + (practice ? '' : btn('share', 'Share result')) + btn('menu', 'Home'), {
    share: () => share(Stats.share(cfg, result)),
    next: () => onward(() => start(Levels.level(cfg.id + 1))),
    stage: () => onward(() => start(Levels.eventStage(Levels.activeEvent(Missions.Clock.today()), cfg.stage + 1))),
    double: async () => {
      const r = await Ads.rewarded('double', () => Economy.grant({ coins: pay.coins }, 'Doubled reward'));
      if (r.ok) { toast('+' + pay.coins + ' coins'); const b = $('#card [data-m="double"]'); if (b) b.remove(); } else toast('No reward: the ad did not finish');
    },
    again: () => onward(restart),
    menu: () => onward(() => router.show('menu'))
  });
}
function share(textValue) {
  const copy = () => navigator.clipboard ? navigator.clipboard.writeText(textValue).then(() => toast('Result copied'), () => toast(textValue)) : toast(textValue);
  if (navigator.share) navigator.share({ text: textValue }).catch(e => { if (e && e.name !== 'AbortError') copy(); });
  else copy();
}
function celebrate(s) {
  for (let i = 0; i < 6; i++) setTimeout(() => { if (S === s) FX.burst(window.innerWidth * (0.15 + Math.random() * 0.7), window.innerHeight * (0.15 + Math.random() * 0.4), COLORS[i % 5], 30); }, i * 140);
}
function gameover(reason, type) {
  const s = S, cfg = s.cfg, attack = scoreAttack(cfg);
  Audio.play('lose'); Audio.vibrate(160);
  const hs = saveScore(s);
  if (cfg.kind !== 'practice' && !s.lost) { s.lost = true; data().stats.losses++; Stats.record(cfg, { won: false, score: s.score, seconds: Math.round(s.played / 1000), moves: s.used }); Analytics.track('level_failed', { level: cfg.kind === 'level' ? cfg.id : 0 }); }
  Store.save();
  const resume = () => { s.over = false; s.rescued = true; closeModal(); hud(); };
  const rescue = {}; let html = '';
  const offer = (k, label, run) => {
    if (cfg.noBoosters) return;
    const free = cfg.kind === 'practice', have = data().boosters[k], cost = Economy.BOOSTERS[k].cost;
    if (!free && !have && data().coins < cost) return;
    html += btn(k, label + (free ? '' : have ? ' (' + have + ' left)' : ' (' + cost + ' coins)'), 'primary');
    rescue[k] = () => { if (!free && !data().boosters[k] && !Economy.buyBooster(k)) return toast('Not enough coins'); resume(); run(); tray(); };
  };
  if (type === 'extra') offer('extra', '+' + extraOf(cfg) + ' ' + unitOf(cfg).toLowerCase(), () => useBooster('extra'));
  if 
