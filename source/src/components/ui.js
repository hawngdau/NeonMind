/* ui.js — DOM helpers: queries, escaping, toast, and an accessible modal dialog. */
import { Store } from '../services/storage.js';
import { Audio } from '../services/audio.js';
import { FX } from './fx.js';

export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
export const calm = () => reducedMotion() || !Store.data.settings.motion;

let timer = 0;
export function toast(message) {
  const t = $('#toast'); t.textContent = message; t.classList.add('show');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 2400);
}
export const hideToast = () => $('#toast').classList.remove('show');

let actions = {}, opened = 0, returnTo = null;
const focusables = () => [...$('#card').querySelectorAll('button:not(:disabled), textarea, input, select, [tabindex="0"]')];
export function modal(html, map) {
  actions = map || {}; opened = performance.now();
  if ($('#modal').hidden) returnTo = document.activeElement;
  const card = $('#card');
  card.innerHTML = html; $('#modal').hidden = false; card.scrollTop = 0;
  const title = card.querySelector('h2');
  if (title) { title.id = 'dialog-title'; card.setAttribute('aria-labelledby', 'dialog-title'); } else card.removeAttribute('aria-labelledby');
  /* the rest of the page must not be reachable while a dialog is open */
  $('#app').inert = true;
  const first = card.querySelector('.btn.primary') || focusables()[0];
  if (first) first.focus({ preventScroll: true });
}
export function closeModal() {
  if ($('#modal').hidden) return;
  $('#modal').hidden = true; $('#card').innerHTML = ''; actions = {};
  $('#app').inert = false;
  if (returnTo && returnTo.isConnected) returnTo.focus({ preventScroll: true });
  returnTo = null;
}
/* Tab stays inside the open dialog. */
export function trapTab(e) {
  if (e.key !== 'Tab' || $('#modal').hidden) return;
  const list = focusables();
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  e.preventDefault();
  list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus();
}
/* a short guard stops one double tap from answering two dialogs */
export function choose(id) {
  if (performance.now() - opened < 220) return;
  const fn = actions[id];
  if (fn) { Audio.play('click'); fn(); }
}
export const has = id => !!actions[id];
export const btn = (id, label, cls) => '<button type="button" class="btn ' + (cls || '') + '" data-m="' + id + '">' + label + '</button>';
export function applyMotion() {
  FX.off = !Store.data.settings.motion;
  document.body.classList.toggle('calm', calm());
}
