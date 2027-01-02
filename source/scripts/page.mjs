/* The one HTML page, shared by the hosted build and the single-file build. */
import { icon } from '../src/components/icons.js';

const header = (title, back, headId) => `<header class="bar">${back ? `<button type="button" class="icon" data-act="nav" data-to="${back}" aria-label="Back">${icon('back')}</button>` : '<span class="sp"></span>'}<h2${headId ? ` id="${headId}"` : ''}>${title}</h2><span class="sp"></span></header>`;
const screen = (id, title, body, back, headId) => `<section class="screen" id="s-${id}" aria-label="${title}">${header(title, back, headId)}<div class="scroll" id="${body}"></div></section>\n`;
const tile = (to, ic, label, extra = '') => `<button type="button" class="shortcut" data-act="nav" data-to="${to}">${icon(ic)}<span>${label}</span>${extra}</button>`;
const tab = (to, ic, label) => `<button type="button" data-act="nav" data-to="${to}">${icon(ic)}<span>${label}</span></button>`;

const SCREENS = screen('campaign', 'Campaign', 'worldlist') + screen('levels', 'Levels', 'levellist', 'campaign', 'levelhead') +
  screen('modes', 'Puzzle modes', 'modelist', 'menu') + screen('challenges', 'Challenges', 'challengebody') +
  screen('missions', 'Missions', 'missionbody', 'menu') + screen('rewards', 'Rewards', 'rewardbody', 'menu') + screen('shop', 'Shop', 'shopbody') +
  screen('profile', 'Profile', 'profilebody') + screen('achievements', 'Achievements', 'badgelist', 'profile') +
  screen('records', 'Records', 'recordbody', 'profile') + screen('settings', 'Settings', 'settingsbody', 'profile');

export function page({ head = '', end = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0A0D18">
<meta name="description" content="Neon Mind: 500 puzzle levels across eight modes. Plays offline.">
<meta name="google-site-verification" content="MjvgTRWPPzedn2GmspSj3SkIoINf_NR_k8EoTc5huHY">
<meta name="google-adsense-account" content="ca-pub-1875106498938669">
<meta name="adsbitvex-verify" content="SJTAJEWcDHUDDuQuv4e9ZhRB">
<meta name="adsbitvex-verify" content="8ckc9vYLUs8Su6bQjRL8ruSc">
<meta name="adsbitvex-verify" content="CRzo52Upj9GB6jPVSdEZZzYL">
<title>Neon Mind</title>
${head}</head>
<body>
<main id="app">
<section class="screen active" id="s-splash"><div class="splash"><h1 class="logo">NEON <em>MIND</em></h1><noscript><p>Neon Mind needs JavaScript to run.</p></noscript></div></section>
<section class="screen" id="s-menu" aria-label="Home">
  <div class="top">
    <button type="button" class="profile" data-act="nav" data-to="profile"><span id="m-avatar" class="av">🤖</span><span class="who"><b id="m-level">Level 1</b><small id="m-rank">Beginner</small><span class="xp"><i id="m-xp"></i></span></span></button>
    <button type="button" class="money" data-act="nav" data-to="shop" aria-label="Wallet and shop"><span class="coin"></span><b id="m-coins">0</b><span class="gem"></span><b id="m-gems">0</b></button>
    <button type="button" class="icon" data-act="nav" data-to="settings" aria-label="Settings">${icon('gear')}</button>
  </div>
  <div class="scroll home">
    <h1 class="logo">NEON <em>MIND</em></h1>
    <section class="hero">
      <div class="hero-head"><span id="m-mode" class="micon"></span><div class="grow"><small id="m-world"></small><b id="m-play"></b></div></div>
      <p id="m-goal"></p>
      <div class="meter"><i id="m-worldbar"></i></div>
      <button type="button" class="btn primary huge" data-act="play">${icon('play')} Play</button>
    </section>
    <button type="button" class="card daily" data-act="nav" data-to="challenges">
      <span class="grow"><b>Daily challenge</b><small id="m-daily"></small><span class="week" id="m-week" role="img"></span></span>
      <span class="flame">${icon('flame')}<b id="m-streak">0</b></span>
    </button>
    <nav class="tiles" aria-label="More">${tile('modes', 'grid', 'Puzzle modes') + tile('missions', 'target', 'Missions') + tile('rewards', 'gift', 'Rewards', '<em id="m-dot" hidden></em>') + tile('achievements', 'trophy', 'Achievements')}</nav>
    <button type="button" class="btn small" id="m-install" data-act="install" hidden>Install app</button>
    <button type="button" class="btn small primary" id="m-update" data-act="update" hidden>New version ready: reload</button>
    <div id="adslot" hidden></div>
  </div>
</section>
${SCREENS}<section class="screen" id="s-game" aria-label="Game">
  <header class="bar"><button type="button" class="icon" data-act="pause" aria-label="Pause">${icon('pause')}</button><div class="titles"><h2 id="title"></h2><small id="tier"></small></div><span class="sp"></span></header>
  <div class="hud"><div><small>Score</small><b id="score">0</b></div><div><small id="movelabel">Moves</small><b id="moves">0</b></div><div id="timebox" hidden><small>Time</small><b id="time"></b></div></div>
  <div class="goalrow"><span id="goaltext" aria-live="polite"></span><div id="bar"><i></i></div></div>
  <div id="stage"></div>
  <nav id="boosters" aria-label="Boosters"></nav>
</section>
<nav id="tabs" aria-label="Main" hidden>${tab('menu', 'home', 'Home') + tab('campaign', 'map', 'Levels') + tab('challenges', 'calendar', 'Daily') + tab('shop', 'bag', 'Shop') + tab('profile', 'user', 'Profile')}</nav>
</main>
<canvas id="fx" aria-hidden="true"></canvas>
<div id="modal" hidden><div id="card" role="dialog" aria-modal="true"></div></div>
<div id="toast" role="status"></div>
${end}</body>
</html>
`;
}
