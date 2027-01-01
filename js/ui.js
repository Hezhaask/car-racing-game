/**
 * ui.js
 * بنەمای ڕووکار: پەڕەکان، دیالۆگ، نیشاندەری کاتی یاری و ئایکۆن.
 */
import { is3D } from './renderer-3d.js';
import { resetCar } from './vehicle-controller.js';
import { audio, sfx, vol } from './audio.js';
import { spriteCache } from './cars.js';
import { away, fullscreen, release, touch, wake } from './controls.js';
import { layout, layoutViews, nextCam } from './game-engine.js';
import { G, KMH, MODES, SEG, demo, order, startRace } from './game-state.js';
import { inputInfo } from './gamepad.js';
import { edit } from './garage.js';
import { tiltAt, mode, needAsk, pickMode, startTilt } from './mobile-controls.js';
import { twoUp } from './multiplayer.js';
import { dmgOn } from './physics.js';
import { nextSound, soundLabel } from './quran.js';
import { DEF, S } from './settings.js';
import { D, IDB, PH, player, saveD, saveS } from './storage.js';
import { ENVS, TIMES, WEATHER, randomTrack, trackOf } from './tracks.js';
import {
  $,
  A,
  CNAME,
  COLORS,
  E,
  SCR,
  VERSION,
  clamp,
  coarse,
  esc,
  fields,
  fmt,
  hex,
  ku,
  mk,
  mod,
  pct,
  pick,
  stage,
  ui,
} from './utils.js';

const avSvg = (i, bg) => {
  const A = [
      ['#f0a030', '#8a4a10', 1],
      ['#9aa4b4', '#5d6678', 2],
      ['#8b5a34', '#5d3a1e', 0],
      ['#f2f2f6', '#ffb3c8', 3],
      ['#ffffff', '#20232e', 0],
      ['#ff7a1a', '#ffffff', 2],
      ['#5cc56a', '#2c8c43', 4],
      ['#8fd3ff', '#2478e8', 5],
    ][i % 8],
    [f, e, k] = A;
  const ears = [
    `<circle cx="26" cy="32" r="13" fill="${e}"/><circle cx="74" cy="32" r="13" fill="${e}"/>`,
    `<circle cx="50" cy="54" r="38" fill="${e}"/>`,
    `<path d="M20 46L24 14L46 30zM80 46L76 14L54 30z" fill="${f}"/>`,
    `<rect x="29" y="2" width="14" height="42" rx="7" fill="${f}"/><rect x="57" y="2" width="14" height="42" rx="7" fill="${f}"/>`,
    `<circle cx="32" cy="30" r="14" fill="${f}"/><circle cx="68" cy="30" r="14" fill="${f}"/>`,
    `<path d="M50 30V12" stroke="#1c2340" stroke-width="4"/><circle cx="50" cy="11" r="6" fill="#e8372c"/>`,
  ][k];
  const head =
    k === 5 ? `<rect x="22" y="28" width="56" height="52" rx="12" fill="${f}"/>` : `<circle cx="50" cy="56" r="29" fill="${f}"/>`;
  const patch =
    i % 8 === 4
      ? `<ellipse cx="38" cy="52" rx="9" ry="11" fill="${e}"/><ellipse cx="62" cy="52" rx="9" ry="11" fill="${e}"/>`
      : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${hex(bg)}"/>${ears}${head}${patch}<circle cx="39" cy="52" r="4.500" fill="${i % 8 === 4 ? '#fff' : '#1c2340'}"/><circle cx="61" cy="52" r="4.500" fill="${i % 8 === 4 ? '#fff' : '#1c2340'}"/><ellipse cx="50" cy="62" rx="5" ry="3.500" fill="#1c2340"/><path d="M41 69Q50 77 59 69" fill="none" stroke="#1c2340" stroke-width="3" stroke-linecap="round"/></svg>`;
};
const avatar = (p) =>
  `<span class="av">${p.photo && PH[p.id] ? `<img alt="" src="${esc(PH[p.id])}">` : avSvg(p.av, p.color)}</span>`;
const big = (s) => ($('big').textContent = s);
let toastT;
function toast(s, ms = 2400) {
  $('toast').textContent = s;
  $('toast').hidden = false;
  if (S.alert) sfx('note');
  clearTimeout(toastT);
  toastT = setTimeout(() => ($('toast').hidden = true), ms);
}
const I = {
  play: '<path d="M7 4v16l13-8z"/>',
  pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  gear: '<path fill-rule="evenodd" d="M10 2h4l.6 2.700 2 .9L19 4.200 21.500 7l-1.600 2.300.6 2.100L23 12.500v3l-2.800.5-1 1.900 1.300 2.500-2.700 2-2.300-1.600-2 .6L12.800 23h-3l-.6-2.700-2-.8-2.400 1.400L2.300 18l1.600-2.300-.7-2L.5 12.800v-3l2.800-.5 1-2L3 4.900l2.600-2 2.300 1.600 1.600-.5zM12 8.500a3.800 3.800 0 100 7.600 3.800 3.800 0 000-7.600z"/>',
  car: '<path d="M5 11l2-6h10l2 6 2 1v6h-3v2h-3v-2H9v2H6v-2H3v-6zM8 7l-1.300 4h10.600L16 7z" fill-rule="evenodd"/>',
  users:
    '<circle cx="8" cy="8" r="4"/><circle cx="17" cy="9" r="3"/><path d="M1 20c0-5 3-7 7-7s7 2 7 7zM16.500 20c0-3-.7-5-2-6.500 4-1.500 8.500.5 8.500 6.500z"/>',
  flag: '<path d="M5 2h2v20H5zM8 3h12l-3 4.500 3 4.500H8z"/>',
  trophy:
    '<path d="M6 2h12v2h4c0 5-2 7-5 7.500-1 2-2 3-4 3.400V18h4v4H7v-4h4v-3.100c-2-.4-3-1.400-4-3.400C4 11 2 9 2 4h4zM4 6c.3 1.500 1 2.500 2 3V6zm14 0v3c1-.5 1.700-1.500 2-3z"/>',
  cup: '<path d="M4 2h16c0 8-3 12-6 13v3h4v4H6v-4h4v-3C7 14 4 10 4 2z"/>',
  road: '<path fill-rule="evenodd" d="M8 2h8l6 20H2zM11 4v4h2V4zm-.5 7v4h3v-4zm-.5 7v4h4v-4z"/>',
  back: '<path d="M4 12L15 3v6h6v6h-6v6z" transform="translate(24 0) scale(-1 1)"/>',
  sound: '<path d="M3 9v6h4l6 5V4L7 9zM15 8c3 1.500 3 6.500 0 8zM17 4c6 3 6 13 0 16l-.8-2c4-2.500 4-9.500 0-12z"/>',
  mute: '<path d="M3 9v6h4l6 5V4L7 9zM15 9l2-1 2 2.500L21 8l2 1-2.500 3 2.500 3-2 1-2-2.500L17 16l-2-1 2.500-3z"/>',
  clock: '<path fill-rule="evenodd" d="M12 2a10 10 0 100 20 10 10 0 000-20zm1 4v5.500l4 2.500-1 1.700-5-3.200V6z"/>',
  bolt: '<path d="M14 1L4 14h6l-2 9 11-14h-7z"/>',
  heart: '<path d="M12 21C3 15 1 11 2 7c1.500-5 8-5 10-.5C14 2 20.500 2 22 7c1 4-1 8-10 14z"/>',
  gauge:
    '<path fill-rule="evenodd" d="M12 4A10 10 0 002 14c0 2 .6 4 1.600 6h16.800c1-2 1.600-4 1.600-6A10 10 0 0012 4zm5 4l-3.300 7a2 2 0 11-2-1.200z"/>',
  drift:
    '<path d="M3 20c9 0 6-9 11-10l-1-4 9 4-7 7-.5-3.500C11 14 13 22 3 22zM2 14c4 0 3-4 6-6l1.500 1.600C7.500 11 8 16 2 16z"/>',
  out: '<path fill-rule="evenodd" d="M12 2a10 10 0 100 20 10 10 0 000-20zM7 8.500L8.500 7l3.500 3.500L15.500 7 17 8.500 13.500 12l3.500 3.500-1.500 1.500-3.500-3.500L8.500 17 7 15.500l3.500-3.500z"/>',
  dice: '<path fill-rule="evenodd" d="M5 2h14a3 3 0 013 3v14a3 3 0 01-3 3H5a3 3 0 01-3-3V5a3 3 0 013-3zm2.500 3.500a2 2 0 100 4 2 2 0 000-4zm9 9a2 2 0 100 4 2 2 0 000-4zM12 10a2 2 0 100 4 2 2 0 000-4z"/>',
  robot:
    '<path fill-rule="evenodd" d="M11 1h2v4h5a3 3 0 013 3v9a3 3 0 01-3 3H6a3 3 0 01-3-3V8a3 3 0 013-3h5zM8 9.500a2 2 0 100 4 2 2 0 000-4zm8 0a2 2 0 100 4 2 2 0 000-4zM8 16h8v1.500H8z"/>',
  book: '<path d="M2 4c4-1 7-.5 9 1.500V20c-2-2-5-2.500-9-1.500zM22 4c-4-1-7-.5-9 1.500V20c2-2 5-2.500 9-1.500z"/>',
  cam: '<path fill-rule="evenodd" d="M8 4h8l2 3h4v13H2V7h4zm4 4.500a4.500 4.500 0 100 9 4.500 4.500 0 000-9z"/>',
  plus: '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
  trash: '<path d="M9 2h6v2h5v3H4V4h5zM5.500 9h13L17 22H7z"/>',
  edit: '<path d="M3 17L15 5l4 4L7 21H3zM16.500 3.500L18 2l4 4-1.500 1.500z"/>',
  full: '<path d="M3 3h7v3H6v4H3zM14 3h7v7h-3V6h-4zM3 14h3v4h4v3H3zM18 14h3v7h-7v-3h4z"/>',
  star: '<path d="M12 1l3.200 7 7.800.8-5.800 5.200 1.700 7.600L12 17.700 5.100 21.600l1.700-7.600L1 8.800 8.800 8z"/>',
  coin: '<path fill-rule="evenodd" d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 5l4 5-4 5-4-5z"/>',
  home: '<path d="M12 2l11 10h-3v10h-6v-7h-4v7H4V12H1z"/>',
  replay: '<path d="M12 4a8.500 8.500 0 11-8.200 6.300l2.900.8A5.500 5.500 0 1012 7v4L5.500 5.500 12 0z"/>',
  ok: '<path d="M9 20L2 13l3-3 4 4L19 4l3 3z"/>',
  left: '<path d="M17 3v18L4 12z"/>',
  right: '<path d="M7 3v18l13-9z"/>',
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${I[n] || ''}</svg>`;
function buildHud() {
  const two = twoUp();
  let s = '';
  const wheel =
    '<svg class="wheel" viewBox="-50 -50 100 100" aria-hidden="true"><g class="wg"><circle r="40" fill="none" stroke="#1c2340" stroke-width="15"/><circle r="40" fill="none" stroke="#fff" stroke-width="3"/><path d="M-36 0H36M0 0V36" stroke="#1c2340" stroke-width="12"/><circle r="12" fill="#e8372c" stroke="#1c2340" stroke-width="4"/><path d="M-7 -40H7" stroke="#ffd02e" stroke-width="12"/></g></svg>';
  const m = G.mode,
    rank = G.cars.length > 1;
  s += G.hum
    .map((c, i) => {
      const p = D.players.find((q) => q.id === c.pid) || player(i);
      return `<div class="ph ${two ? 'half' : ''}" style="${two ? (i ? 'left:0' : 'left:50%') : ''}">
   <div class="bar"><div class="chip who">${avatar(p)}<span>${esc(p.name)}</span></div>${rank ? '<div class="chip"><small>پلە</small><b class="pos"></b></div>' : ''}${G.laps > 1 || m === 'free' || m === 'surv' || m === 'speed' ? '<div class="chip"><small>خول</small><b class="lap"></b></div>' : ''}<div class="chip"><b class="tim"></b></div><div class="chip st">${ic('star')}<b class="star"></b></div>${['drift', 'speed', 'surv'].includes(m) ? '<div class="chip"><small>خاڵ</small><b class="pts"></b></div>' : ''}</div>
   <canvas class="map" width="150" height="150" aria-hidden="true"></canvas>
   <div class="spd"><b class="kmh"></b><small>کم/ک</small>${G.P ? '<span class="gear"></span><div class="met rpm"><i></i></div>' : ''}<div class="met nit"><i></i></div>${m === 'surv' ? '<div class="met ene"><i></i></div>' : dmgOn() ? '<div class="met dmg"><i></i></div>' : ''}</div>${wheel}
   ${isFinite(G.finish) ? '<div class="prog"></div>' : ''}
   <button tabindex="-1" class="pedal brake" data-hold="${i}:brake">وەستان</button><button tabindex="-1" class="pedal gas" data-hold="${i}:gas">پێلێنان</button>
   <button tabindex="-1" class="arrow al" data-hold="${i}:l" aria-label="چەپ">${ic('left')}</button><button tabindex="-1" class="arrow ar" data-hold="${i}:r" aria-label="ڕاست">${ic('right')}</button>
   <button tabindex="-1" class="mini nb" data-hold="${i}:nitro" aria-label="نایترۆ">${ic('bolt')}</button>${S.kids && m !== 'drift' ? '' : `<button tabindex="-1" class="mini db" data-hold="${i}:drift" aria-label="خلیسکان">${ic('drift')}</button>`}</div>`;
    })
    .join('');
  s += `<div class="sys ${two ? 'mid' : ''}">${two ? '' : `<button class="sq" tabindex="-1" data-act="cam" aria-label="کامێرا">${ic('cam')}</button><button class="sq" tabindex="-1" data-act="mute" aria-label="گۆڕینی دەنگ">${ic(sndIc())}</button>`}<button class="sq" tabindex="-1" data-act="pause" aria-label="ڕاگرتن">${ic('pause')}</button></div>`;
  $('hud').innerHTML = s;
  $('hud').className = two ? 'two' : '';
  ui.hp = [...$('hud').querySelectorAll('.ph')].map((e, i) => {
    const q = (c) => e.querySelector(c);
    const prog = q('.prog');
    if (prog)
      prog.innerHTML = G.cars
        .map((c) => `<b style="background:${hex(c.look.col)}" class="${c.hum === i ? 'me' : ''}"></b>`)
        .join('');
    const cm = mk(150, 150, (c) => {
      c.scale(1.5, 1.5);
      c.lineJoin = 'round';
      for (const [w, k] of [
        [13, '#1c2340'],
        [7, '#ffffff'],
      ]) {
        c.strokeStyle = k;
        c.lineWidth = w;
        c.beginPath();
        G.T.map.forEach((p, j) => (j % 6 ? 0 : j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.closePath();
        c.stroke();
      }
      const o = G.T.map[G.T.off % G.T.N];
      c.fillStyle = '#e8372c';
      c.fillRect(o[0] - 4, o[1] - 4, 8, 8);
    });
    return {
      el: e,
      pos: q('.pos'),
      lap: q('.lap'),
      tim: q('.tim'),
      star: q('.star'),
      pts: q('.pts'),
      kmh: q('.kmh'),
      nit: q('.nit i'),
      gear: q('.gear'),
      rpm: q('.rpm i'),
      dmg: q('.dmg i'),
      ene: q('.ene i'),
      wg: q('.wg'),
      dots: prog ? [...prog.children] : [],
      gas: q('.gas'),
      mc: q('.map').getContext('2d'),
      cm,
    };
  });
  showCtl();
}
function showCtl() {
  const h = $('hud');
  h.dataset.ctl = mode;
  h.classList.toggle('kids', S.kids);
}
let hudT = 0;
const setT = (e, v) => {
  if (e && e.textContent !== v) e.textContent = v;
};
function hud(now) {
  G.hum.forEach((c, i) => ui.hp[i]?.wg.setAttribute('transform', `rotate(${(c.s * 65).toFixed(1)})`));
  if (now - hudT < 100) return;
  hudT = now;
  // دوگمەکان دەشاردرێنەوە کاتێک بە دەستک یان تەختەکلیل یاری دەکرێت
  const gone = G.hum.map((c, i) => S.autohide && away[i]);
  ui.hp.forEach((e, i) => e.el.classList.toggle('away', !!gone[i]));
  $('hud').classList.toggle('allaway', gone.every(Boolean));
  const ord = order();
  G.hum.forEach((c, i) => {
    const e = ui.hp[i];
    if (!e) return;
    setT(e.pos, c.out ? '—' : `${ku(ord.indexOf(c) + 1)}/${ku(ord.length)}`);
    setT(e.lap, G.laps > 1 ? `${ku(Math.min(G.laps, c.lap + 1))}/${ku(G.laps)}` : ku(c.lap + 1));
    setT(e.tim, G.left != null ? ku(G.left.toFixed(1)) : fmt(c.done || G.t));
    if (G.left != null) e.tim.parentNode.classList.toggle('low', G.left < 6);
    setT(e.star, ku(c.stars));
    setT(e.pts, ku(Math.round(c.pts)));
    setT(e.kmh, ku(Math.round(c.v * KMH)));
    e.nit.style.width = c.nitro * 100 + '%';
    if (e.gear && c.ph) {
      setT(e.gear, c.ph.gear < 0 ? 'د' : ku(c.ph.gear)); // د: دواوە
      e.rpm.style.width = clamp((c.ph.rpm / c.ph.red) * 100, 0, 100) + '%';
      e.rpm.style.background = c.ph.rpm > c.ph.red * 0.92 ? '#ff4a3d' : '#ffd02e';
    }
    if (e.dmg) e.dmg.style.width = c.dmg + '%';
    if (e.ene) e.ene.style.width = G.energy + '%';
    G.cars.forEach((q, j) => {
      if (e.dots[j]) e.dots[j].style.right = clamp((q.d / G.finish) * 100, 0, 100) + '%';
    });
    e.gas.classList.toggle('hint', G.st === 'race' && !c.done && c.v < 1200 && !touch[i].gas && mode === 'tilt');
    const m = e.mc;
    m.clearRect(0, 0, 150, 150);
    m.drawImage(e.cm, 0, 0);
    for (const q of [...G.cars.filter((q) => q !== c && !q.out), c]) {
      const p = G.T.map[mod(Math.floor(q.d / SEG) + G.T.off, G.T.N)];
      if (!p) continue;
      E(m, p[0] * 1.5, p[1] * 1.5, q === c ? 11 : 8, 0, '#fff');
      E(m, p[0] * 1.5, p[1] * 1.5, q === c ? 8 : 6, 0, hex(q.look.col));
    }
  });
  if (G.st === 'race') {
    pickMode();
    // ٦ چرکە نەجووڵاوە: پیشانی بدە چی لە دەستکەکەوە دەگات
    const stuck = G.hum.every((c) => c.v < 300 && !c.done);
    if (!stuck) ui.stuckAt = 0;
    else if (!ui.stuckAt) ui.stuckAt = now;
    else if (now - ui.stuckAt > 6000) {
      ui.stuckAt = now;
      toast(inputInfo(), 5500);
    }
  }
}
const sel = { mode: 'single', track: 'meadow' };
const btn = (act, txt, cls = '', arg = '') =>
  `<button class="${cls}" data-act="${act}"${arg !== '' ? ` data-arg="${esc(arg)}"` : ''}>${txt}</button>`;
const opts = (name, list, cur) =>
  `<div class="seg" role="group">${list.map(([v, t]) => `<button data-act="set" data-arg="${name}=${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('')}</div>`;
const range = (k, label, v, a, b, st, fmtv) =>
  `<label class="rng"><span>${label}<output>${fmtv ? fmtv(v) : ku(v)}</output></span><input type="range" id="r-${k.replace(/\W/g, '-')}" data-in="${k}" min="${a}" max="${b}" step="${st}" value="${v}"></label>`;
const row = (t, c, h = '') => `<div class="row"><div><b>${t}</b>${h ? `<small>${h}</small>` : ''}</div>${c}</div>`;
const tog = (k, t, h) =>
  row(
    t,
    `<button class="tog" data-act="tog" data-arg="${k}" role="switch" aria-checked="${!!S[k]}" aria-label="${t}"><i></i></button>`,
    h,
  );
function go(scr, arg = null) {
  ui.gv = null;
  if (ui.scr !== scr || ui.arg !== arg) ui.stack.push([ui.scr, ui.arg]);
  ui.scr = scr;
  ui.arg = arg;
  draw(true);
}
function back() {
  const p = ui.stack.pop() || ['home', null];
  ui.scr = p[0];
  ui.arg = p[1];
  if (ui.scr === 'home') ui.stack = [];
  draw(true);
}
function home() {
  ui.stack = [];
  ui.scr = 'home';
  ui.arg = null;
  release();
  big('');
  $('toast').hidden = true;
  $('hud').hidden = true;
  $('over').hidden = true;
  demo();
  layoutViews();
  draw(true);
}
function draw(fresh) {
  applyLook();
  ui.tick = null;
  ui.live = false;
  const h = ui.scr === 'home',
    s = $('screen'),
    y = $('body')?.scrollTop || 0,
    f = document.activeElement?.id;
  $('menu').hidden = !h;
  s.hidden = h;
  if (h) {
    $('menu').innerHTML = S.kids ? homeKids() : homeFull();
    ui.demoX = S.kids ? 0.255 : 0.235;
    return;
  }
  const [t, b, foot] = SCR[ui.scr](ui.arg);
  s.innerHTML = `<header><button class="sq" data-act="back" aria-label="گەڕانەوە">${ic('back')}</button><h2>${t}</h2><span class="purse">${ic('coin')}${ku(player(0).coins)}</span></header><div id="body" tabindex="-1">${b}</div>${foot ? `<footer>${foot}</footer>` : ''}`;
  if (!fresh) $('body').scrollTop = y;
  if (f) $(f)?.focus();
  ui.after?.();
  ui.after = null;
}
function applyLook() {
  const r = stage.style;
  r.setProperty('--gas', hex(S.gasC));
  r.setProperty('--brake', hex(S.brakeC));
  r.setProperty('--bo', S.btnOp);
  stage.classList.toggle('hc', S.contrast);
  stage.classList.toggle('calm', S.reduce);
}
const sndIc = () => (S.sound === 'off' ? 'mute' : S.sound === 'car' ? 'sound' : 'book');
const homeKids = () => `<h1>پێشبڕکێی ئۆتۆمۆبیل</h1>
 <div class="sw" role="group" aria-label="ڕەنگی ئۆتۆمۆبیل">${COLORS.map((c, i) => `<button style="--c:${c}" data-act="color" data-arg="${i}" aria-label="${CNAME[i]}" aria-pressed="${player(0).color === c}"></button>`).join('')}</div>
 <div class="tr">${['meadow', 'beach', 'snow'].map((id, i) => `<button data-act="ktrack" data-arg="${id}" aria-pressed="${D.track === id}"><i style="background:linear-gradient(${['#3fb4ee', '#ff9a56', '#141b52'][i]} 58%,${ENVS[id].g[1]} 58%)"></i>${ENVS[id].name}<small>${['ئاسان', 'ناوەند', 'خێرا'][i]}</small></button>`).join('')}</div>
 ${btn('quick', 'دەستپێبکە', 'go')}
 <div class="qk">${btn('mode', ic('users') + 'دوو یاریزان', '', 'two')}${btn('go', ic('road') + 'ڕێگاکان', '', 'tracks')}${btn('go', ic('car') + 'گەراج', '', 'garage')}${btn('kidsoff', ic('gear') + 'زیاتر')}</div><small>وەشانی ${ku(VERSION)}</small>`;
const homeFull = () => {
  const p = player(0);
  return `<div class="hd"><button class="me" data-act="go" data-arg="players">${avatar(p)}<span>${esc(p.name)}<small>${ic('coin')}${ku(p.coins)} دراو</small></span></button><h1>پێشبڕکێی ئۆتۆمۆبیل</h1></div>
 ${btn('quick', 'دەستپێبکە', 'go')}
 <div class="gr">${[
   ['modes', 'play', 'شێوازەکان'],
   ['garage', 'car', 'گەراج'],
   ['players', 'users', 'یاریزانان'],
   ['tracks', 'road', 'ڕێگاکان'],
   ['champ', 'trophy', 'پاڵەوانێتی'],
   ['tour', 'cup', 'جام'],
   ['trophies', 'star', 'خەڵاتەکان'],
   ['editor', 'edit', 'ڕێگا دروستبکە'],
   ['settings', 'gear', 'ڕێکخستن'],
 ]
   .map(([s, i, t]) => btn('go', ic(i) + `<span>${t}</span>`, '', s))
   .join('')}</div>`;
};
function modal(t, b, acts) {
  $('modal').innerHTML =
    `<div role="dialog" aria-modal="true" aria-label="${esc(t)}"><h3>${t}</h3>${b}<div class="bb">${acts}</div></div>`;
  $('modal').hidden = false;
  $('modal').querySelector('button,textarea')?.focus();
}
let yes = null;
const ask = (t, b, f, ok = 'بەڵێ') => {
  yes = f;
  modal(t, `<p>${b}</p>`, btn('no', 'نەخێر', 'lite') + btn('yes', ok, 'go'));
};
function exportBox(t, o, name) {
  const s = JSON.stringify(o);
  modal(
    t,
    `<textarea id="xbox" readonly dir="ltr">${esc(s)}</textarea>`,
    btn('no', 'داخستن', 'lite') + btn('copy', 'کۆپیکردن', 'lite') + (window.claude ? '' : btn('dl', 'داگرتنی فایل', 'go', name)),
  );
}
function importBox(t, f) {
  yes = () => {
    let o;
    try {
      o = JSON.parse($('xin').value);
    } catch {
      return toast('دەقەکە JSON ی دروست نییە');
    }
    f(o);
  };
  modal(
    t,
    `<label class="file">${ic('plus')}هەڵبژاردنی فایل<input type="file" id="xfile" accept=".json,application/json"></label><textarea id="xin" dir="ltr" placeholder="یان دەقی JSON لێرە دابنێ"></textarea>`,
    btn('no', 'پاشگەزبوونەوە', 'lite') + btn('yes', 'هاوردەکردن', 'go'),
  );
}
let busy = false;
async function begin(cfg) {
  if (busy) return;
  busy = true;
  audio();
  ui.cfg = cfg;
  if (needAsk()) await Promise.race([startTilt(), new Promise((r) => setTimeout(r, 20000))]);
  else startTilt();
  if (coarse) fullscreen(true);
  wake();
  release();
  if (is3D()) {
    // دروستکردنی جیهانی 3D ماوەیەکی کورت دەخایەنێت
    $('load').textContent = 'ڕێگاکە ئامادە دەکرێت…';
    $('load').hidden = false;
    await new Promise((r) => setTimeout(r, 40));
  }
  startRace(cfg);
  $('load').hidden = true;
  layoutViews();
  $('menu').hidden = $('screen').hidden = $('over').hidden = true;
  ui.tick = null;
  ui.live = false;
  $('hud').hidden = false;
  buildHud();
  clearTimeout(ui.pmT);
  ui.pmT = setTimeout(() => {
    if (['count', 'race'].includes(G.st)) pickMode(true);
  }, 1300);
  document.activeElement?.blur?.();
  busy = false;
}
const baseCfg = (m, x = {}) => ({
  mode: m,
  track: trackOf(sel.track),
  laps: S.laps,
  ai: S.ai,
  level: S.level,
  weather: S.weather,
  time: S.time,
  two: false,
  ...x,
});
function launch() {
  const m = sel.mode;
  D.track = sel.track;
  saveD();
  if (m === 'random')
    return begin(baseCfg(m, { track: randomTrack(), weather: pick(Object.keys(WEATHER)), time: pick(Object.keys(TIMES)) }));
  begin(baseCfg(m, { two: m === 'two', ai: m === 'two' ? (ui.twoAi ?? 3) : S.ai }));
}
function pause() {
  if (!['race', 'count'].includes(G.st)) return;
  ui.was = G.st;
  G.st = 'pause';
  release();
  $('over').innerHTML =
    `<div><h2>وەستاوە</h2>${btn('resume', 'بەردەوام بە', 'go')}<div class="bb">${btn('restart', ic('replay') + 'دووبارە', 'lite')}${coarse && !twoUp() ? btn('ctlmode', S.touch ? 'کۆنتڕۆڵ: تیرەکان' : 'کۆنتڕۆڵ: جۆڵاندن', 'lite') : ''}${tiltAt ? btn('calibp', 'ناوەڕاستکردنی سوکان', 'lite') : ''}${G.P ? btn('unstick', ic('road') + 'گەڕاندنەوە بۆ سەر ڕێگا', 'lite') : ''}${btn('cam', ic('cam') + 'کامێرا', 'lite')}${btn('mute', ic(sndIc()) + soundLabel(), 'lite')}${btn('home', ic('home') + 'لیستی سەرەکی', 'lite')}</div></div>`;
  $('over').hidden = false;
  $('over').querySelector('.go').focus({ preventScroll: true });
}
function resume() {
  if (G.st !== 'pause') return;
  G.st = ui.was;
  $('over').hidden = true;
  audio();
  wake();
  document.activeElement?.blur?.();
}
function restart() {
  if (ui.cfg) begin(ui.cfg);
}
stage.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  audio();
  sfx('tap');
  A[b.dataset.act]?.(b.dataset.arg ?? '', b);
});
stage.addEventListener('input', (e) => {
  const k = e.target.dataset?.in;
  if (!k) return;
  const v = e.target.value,
    o = e.target.closest('label')?.querySelector('output');
  if (fields.has(k)) fields.get(k)(v);
  else if (/^col\d$/.test(k))
    edit(k[3], (p, L) => {
      L.col = hex(v);
      spriteCache.clear();
    });
  else if (k in DEF) {
    S[k] = e.target.type === 'color' ? hex(v) : +v;
    saveS();
    applyLook();
    if (k === 'vol' || k === 'music') vol();
  }
  if (o) o.textContent = rangeText(k, +v);
});
const rangeText = (k, v) =>
  [
    'vol',
    'qvol',
    'music',
    'sens',
    'speed',
    'text',
    'btnSize',
    'btnOp',
    'ed.width',
    'ed.curv',
    'ed.hills',
    'ed.obst',
    'ed.items',
  ].includes(k)
    ? pct(v)
    : k === 'ed.len'
      ? ku(v * 2)
      : k === 'ed.start' || k === 'ed.fin'
        ? ku(v) + '٪'
        : ku(v);
stage.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.in === 'text' || t.dataset.in === 'btnSize') layout();
  if (/^col\d$/.test(t.dataset.in || '')) draw();
  if (t.id === 'xfile' && t.files[0]) $('xin').value = await t.files[0].text();
  if (t.id === 'pfile' && t.files[0]) {
    try {
      const p = D.players.find((q) => q.id === t.dataset.arg),
        u = URL.createObjectURL(t.files[0]),
        im = new Image();
      await new Promise((r, x) => {
        im.onload = r;
        im.onerror = x;
        im.src = u;
      });
      const n = Math.min(im.width, im.height),
        c = mk(192, 192, (q) => q.drawImage(im, (im.width - n) / 2, (im.height - n) / 2, n, n, 0, 0, 192, 192));
      URL.revokeObjectURL(u);
      PH[p.id] = c.toDataURL('image/jpeg', 0.82);
      p.photo = true;
      saveD();
      await IDB.set('photo:' + p.id, PH[p.id]);
      draw();
    } catch {
      toast('ئەم وێنەیە نەکرایەوە');
    }
  }
});
Object.assign(SCR, {
  modes: () => [
    'شێوازی یاری',
    `<div class="cards">${Object.entries(MODES)
      .map(
        ([k, [t, d, i]]) => `<button class="mc" data-act="mode" data-arg="${k}">${ic(i)}<b>${t}</b><small>${d}</small></button>`,
      )
      .join('')}</div>`,
  ],
});
Object.assign(A, {
  go: (a) => {
    if (a === 'editor' && ui.scr !== 'editor') ui.ed = null;
    go(a);
  },
  go2: (a) => {
    const [s, i] = a.split(':');
    go(s, i);
  },
  back: () => {
    back();
    if (ui.scr === 'home') (demo(), layoutViews());
  },
  home,
  quick: () => {
    sel.mode = 'single';
    sel.track = D.track;
    launch();
  },
  mode: (a) => {
    sel.mode = a;
    if (a === 'champ' || a === 'tour') return go(a);
    if (a === 'random') return launch();
    if (a === 'two') return go('players', 'two');
    go('tracks');
  },
  race: () => launch(),
  color: (a) => {
    const p = player(0);
    p.color = COLORS[a];
    if (p.look[p.car]) delete p.look[p.car].col;
    saveD();
    demo();
    layoutViews();
    draw();
  },
  yes: () => {
    const f = yes,
      imp = !!$('xin');
    if (!imp) {
      A.no();
    }
    f?.();
  },
  no: () => {
    $('modal').hidden = true;
    $('modal').innerHTML = '';
  },
  copy: async () => {
    const x = $('xbox');
    try {
      await navigator.clipboard.writeText(x.value);
      toast('کۆپی کرا');
    } catch {
      x.select();
      toast('دەقەکە هەڵبژێردرا؛ کۆپی بکە');
    }
  },
  dl: (n) => {
    const u = URL.createObjectURL(new Blob([$('xbox').value], { type: 'application/json' })),
      a = document.createElement('a');
    a.href = u;
    a.download = n;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  },
  pause,
  resume,
  restart,
  cam: () => nextCam(),
  unstick: () => {
    for (const c of G.hum) if (c.ph) resetCar(c);
    resume();
  },
  mute: (a, b) => {
    nextSound();
    b.innerHTML = ic(sndIc()) + (b.classList.contains('lite') ? soundLabel() : '');
  },
});

export {
  ask,
  avSvg,
  avatar,
  back,
  baseCfg,
  begin,
  big,
  btn,
  draw,
  exportBox,
  go,
  home,
  hud,
  ic,
  importBox,
  launch,
  opts,
  pause,
  range,
  restart,
  resume,
  row,
  sel,
  showCtl,
  toast,
  tog,
};
