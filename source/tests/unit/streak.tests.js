/* Daily streak, repair, statistics and the share text. */
import { NM, ok, done } from '../harness.js';
const { Store, Streak, Stats, Missions, Levels } = NM;
let now = new Date(2027, 0, 10, 12);
Missions.Clock.now = () => new Date(now);
Store.load();
const d = () => Store.data;
d().daily = { last: '2027-01-09', streak: 4, best: 4 };
ok(Streak.current() === 4, 'yesterday keeps the streak alive');
d().daily.last = '2027-01-08'; ok(Streak.current() === 0, 'a missed day breaks it');
ok(Streak.canRepair() && !Streak.repair(), 'repair needs gems');
d().gems = 12; ok(Streak.repair() && d().gems === 7 && d().daily.last === '2027-01-09' && Streak.current() === 4, 'one missed day repaired for 5 gems');
ok(!Streak.repair() && d().gems === 7, 'repair cannot be repeated');
d().daily = { last: '2027-01-06', streak: 4, best: 4 }; ok(!Streak.canRepair(), 'two missed days cannot be repaired');
d().dailyLog = { '2027-01-08': 1, '2027-01-09': 2 };
ok(Streak.history(4).map(x => x.state).join() === 'missed,done,repaired,today', 'history states');
now = new Date(2027, 2, 1, 0, 5); ok(Missions.Clock.today(-1) === '2027-02-28', 'month boundary');
ok(Levels.daily('2027-01-10').seed === Levels.daily('2027-01-10').seed && Levels.daily('2027-01-10').seed !== Levels.daily('2027-01-11').seed, 'daily seed is fixed by the date');

const cfg = Levels.level(3);
Stats.record(cfg, { won: true, score: 500, stars: 3, seconds: 20, moves: 6 });
Stats.record(cfg, { won: false, score: 10, seconds: 5, moves: 2 });
Stats.record(Levels.practice('match', 0), { won: true, score: 1, seconds: 1, moves: 1 });
const m = d().modeStats.logic;
ok(m.games === 2 && m.wins === 1 && m.losses === 1 && m.time === 25 && d().history.length === 2, 'results recorded, practice ignored');
for (let i = 0; i < 80; i++) Stats.record(cfg, { won: true, score: i, seconds: 1, moves: 1 });
ok(d().history.length === 50, 'history is capped');
ok(Stats.share(cfg, { score: 500, stars: 2, seconds: 20 }) === 'NEON MIND · Level 3 · Light Logic · ★★☆ · 500 pts · 20 s', 'share text');
done('streak and stats');
