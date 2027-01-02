import { Economy } from '../services/economy.js';
import { router } from '../app/router.js';
import { icon } from '../components/icons.js';
import { $, toast, modal, closeModal, btn } from '../components/ui.js';
import { data, act, celebrate } from './common.js';

export function shop() {
  const d = data();
  const boosters = Object.entries(Economy.BOOSTERS).map(([k, b]) => '<div class="card line"><span class="micon">' + icon(k) + '</span><div class="grow">' + b.name + '<small>' + b.info + ' · owned ' + d.boosters[k] + '</small></div>' + act('buy', b.cost + ' coins', 'data-k="' + k + '"') + '</div>').join('');
  const item = (id, name, price) => {
    const [type, value] = id.split(':'), owned = Economy.owns(id), on = d.cosmetics[type] === value;
    return '<div class="card line"><span class="micon">' + (type === 'avatar' ? value : '<i class="swatch ' + value + '"></i>') + '</span><div class="grow">' + name + '</div>' +
      (on ? '<span class="note">In use</span>' : owned ? act('equip', 'Use', 'data-id="' + id + '"') : act('cosmetic', price, 'data-id="' + id + '"')) + '</div>';
  };
  $('#shopbody').innerHTML = '<div class="wallet"><b class="gold">' + d.coins + ' coins</b><b>' + d.gems + ' gems</b></div><p class="note center">Everything here is bought with coins or gems earned by playing. There are no real-money purchases.</p>' +
    '<h3>Boosters</h3>' + boosters + '<h3>Looks</h3>' + item('theme:default', 'World colours', '') +
    Economy.FREE_AVATARS.map(a => item('avatar:' + a, 'Avatar', '')).join('') +
    Object.entries(Economy.COSMETICS).map(([id, c]) => item(id, c.name, c.gems ? c.gems + ' gems' : c.coins + ' coins')).join('');
}
function confirmBuy(name, price, purchase) {
  modal('<h2>Buy ' + name + '?</h2><p>Price: ' + price + '</p>' + btn('yes', 'Buy', 'primary') + btn('no', 'Cancel'),
    { yes: () => { closeModal(); if (purchase()) { router.refreshTheme(); celebrate('Bought ' + name); } else toast('Not enough to buy that'); }, no: closeModal });
}
export const shopActions = {
  buy: el => confirmBuy(Economy.BOOSTERS[el.dataset.k].name, Economy.BOOSTERS[el.dataset.k].cost + ' coins', () => Economy.buyBooster(el.dataset.k)),
  cosmetic: el => { const c = Economy.COSMETICS[el.dataset.id]; confirmBuy(c.name, c.gems ? c.gems + ' gems' : c.coins + ' coins', () => Economy.buyCosmetic(el.dataset.id) && Economy.equip(el.dataset.id)); },
  equip: el => { if (Economy.equip(el.dataset.id)) { router.refreshTheme(); router.rerender(); } }
};
