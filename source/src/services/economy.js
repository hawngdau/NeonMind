/* economy.js — the only place balances change. Every change is validated and logged,
   and keyed rewards can be granted only once. Client-side, so never proof against a determined cheat. */
import { Store } from './storage.js';

const data = () => Store.data;
const BOOSTERS = {
  hint: { name: 'Hint', icon: '💡', cost: 30, info: 'Shows or makes a useful move' },
  shuffle: { name: 'Shuffle', icon: '⇄', cost: 40, info: 'Deals a fresh arrangement' },
  freeze: { name: 'Freeze', icon: '❄', cost: 40, info: 'Stops the clock for 15 seconds' },
  extra: { name: 'Extra', icon: '＋', cost: 50, info: 'Adds moves, turns, tries or lives' },
  bomb: { name: 'Bomb', icon: '✹', cost: 60, info: 'Clears or solves a small area' },
  undo: { name: 'Undo', icon: '↶', cost: 25, info: 'Takes back your last move' }
};
/* Cosmetics only: nothing here changes difficulty. Gems are earned in play and are never sold. */
const COSMETICS = {
  'theme:ember': { name: 'Ember background', coins: 600 }, 'theme:aurora': { name: 'Aurora background', coins: 900 },
  'theme:void': { name: 'Deep void background', gems: 30 },
  'avatar:🦊': { name: 'Fox avatar', coins: 250 }, 'avatar:🐉': { name: 'Dragon avatar', coins: 400 },
  'avatar:👾': { name: 'Invader avatar', gems: 10 }, 'avatar:🧠': { name: 'Brain avatar', gems: 20 }
};
const FREE_AVATARS = ['🤖', '🐱', '⭐'];
const whole = v => Number.isInteger(v) && v >= 0 && v <= 100000;
function log(reason, delta) {
  data().ledger.push(Object.assign({ at: Date.now(), reason }, delta));
  if (data().ledger.length > 60) data().ledger.splice(0, data().ledger.length - 60);
}
export const Economy = {
  BOOSTERS, COSMETICS, FREE_AVATARS,
  claimed: key => Object.prototype.hasOwnProperty.call(data().claims, key),
  /* grant({coins, gems, xp, boosters:{hint:1}}, reason, onceKey) -> false if refused */
  grant(reward, reason, key) {
    if (key) Store.pull(); /* another tab may already have claimed it */
    const d = data(), r = reward || {};
    if (key && this.claimed(key)) return false;
    for (const k of ['coins', 'gems', 'xp']) if (r[k] !== undefined && !whole(r[k])) return false;
    for (const k in r.boosters || {}) if (!BOOSTERS[k] || !whole(r.boosters[k])) return false;
    if (key) d.claims[key] = Date.now();
    d.coins += r.coins || 0; d.gems += r.gems || 0; d.xp += r.xp || 0;
    for (const k in r.boosters || {}) d.boosters[k] += r.boosters[k];
    if (r.coins || r.gems || r.boosters) log(reason, { coins: r.coins || 0, gems: r.gems || 0, boosters: r.boosters });
    return true;
  },
  spend(price, reason) {
    Store.pull();
    const d = data(), coins = price.coins || 0, gems = price.gems || 0;
    if (!whole(coins) || !whole(gems) || coins + gems === 0 || d.coins < coins || d.gems < gems) return false;
    d.coins -= coins; d.gems -= gems; log(reason, { coins: -coins, gems: -gems });
    return true;
  },
  buyBooster(kind) {
    const b = BOOSTERS[kind];
    if (!b || data().boosters[kind] >= 999 || !this.spend({ coins: b.cost }, 'Bought ' + b.name)) return false;
    data().boosters[kind]++; Store.save(); return true;
  },
  use(kind) {
    if (!data().boosters[kind]) return false;
    data().boosters[kind]--; Store.save(); return true;
  },
  owns(id) { return !!data().cosmetics.owned[id] || (id.startsWith('avatar:') && FREE_AVATARS.includes(id.slice(7))) || id === 'theme:default'; },
  buyCosmetic(id) {
    const item = COSMETICS[id];
    if (!item || this.owns(id) || !this.spend(item, 'Bought ' + item.name)) return false;
    data().cosmetics.owned[id] = 1; Store.save(); return true;
  },
  equip(id) {
    if (!this.owns(id)) return false;
    const [type, value] = id.split(':');
    if (type !== 'theme' && type !== 'avatar') return false;
    data().cosmetics[type] = value; Store.save(); return true;
  }
};
