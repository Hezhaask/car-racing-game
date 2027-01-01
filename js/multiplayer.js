/**
 * multiplayer.js
 * یاریزانەکان و یاریی دوو کەسی بە شاشەی دابەشکراو.
 */
import { carOf } from './cars.js';
import { fullscreen } from './controls.js';
import { layout } from './game-engine.js';
import { G, MODES } from './game-state.js';
import { S } from './settings.js';
import { D, IDB, PH, newPlayer, player, saveD, saveS } from './storage.js';
import { ask, avSvg, avatar, back, btn, draw, go, ic, row, sel, toast } from './ui.js';
import { A, COLORS, SCR, esc, fields, fmt, hex, ku, ui } from './utils.js';

const twoUp = () => G.hum.length === 2;
Object.assign(SCR, {
  players: (a) => {
    const two = a === 'two';
    return [
      two ? 'دوو یاریزان هەڵبژێرە' : 'یاریزانان',
      `<div class="slots">${[0, 1].map((i) => `<div class="slot"><small>${i ? 'یاریزانی چەپ' : 'یاریزانی ڕاست'}</small>${avatar(player(i))}<b>${esc(player(i).name)}</b><span>${esc(carOf(player(i).car).name)}</span></div>`).join('<em>VS</em>')}</div>
  <div class="cards pl">${D.players.map((p) => `<div class="pc">${avatar(p)}<b>${esc(p.name)}</b><small>${ku(p.st.wins)} بردنەوە، ${ku(p.st.pts)} خاڵ</small><div class="bb"><button data-act="slot" data-arg="0:${esc(p.id)}" aria-pressed="${D.p[0] === p.id}">١</button><button data-act="slot" data-arg="1:${esc(p.id)}" aria-pressed="${D.p[1] === p.id}">٢</button>${btn('go2', ic('edit'), '', `player:${p.id}`)}</div></div>`).join('')}<button class="pc add" data-act="addp">${ic('plus')}<b>یاریزانی نوێ</b></button></div>`,
      two
        ? `<span class="ft"><small>ژمارە ١ و ٢ لەژێر ناوەکان دیاری دەکەن کێ لە کام لا یاری دەکات</small></span>${btn('go', 'هەڵبژاردنی ڕێگا', 'go', 'tracks')}`
        : '',
    ];
  },
  player: (id) => {
    const p = D.players.find((q) => q.id === id) || player(0),
      s = p.st;
    fields.set('pname', (v) => {
      p.name = v.slice(0, 16) || 'یاریزان';
      saveD();
    });
    return [
      esc(p.name),
      `<div class="two"><div><div class="pf">${avatar(p)}<div><label class="fld">ناو<input id="pname" data-in="pname" maxlength="16" value="${esc(p.name)}"></label><label class="file">${ic('cam')}وێنە لە گەلەری<input type="file" id="pfile" accept="image/*" data-arg="${esc(p.id)}"></label>${p.photo ? btn('nophoto', 'لابردنی وێنە', 'lite', p.id) : ''}</div></div>
   <div class="avs">${Array.from({ length: 8 }, (_, i) => `<button data-act="av" data-arg="${esc(p.id)}:${i}" aria-label="ئاڤاتاری ${ku(i + 1)}" aria-pressed="${!p.photo && p.av === i}"><span class="av">${avSvg(i, p.color)}</span></button>`).join('')}</div>
   ${row('ڕەنگی تایبەت', `<span class="cols">${COLORS.map((c) => `<button style="background:${c}" data-act="pcol" data-arg="${esc(p.id)}:${c}" aria-label="ڕەنگ" aria-pressed="${p.color === c}"></button>`).join('')}</span>`)}
   ${btn('delp', ic('trash') + 'سڕینەوەی یاریزان', 'lite red', p.id)}</div>
   <div><div class="nums">${[
     ['پێشبڕکێ', s.races],
     ['بردنەوە', s.wins],
     ['خاڵ', s.pts],
     ['خێراترین', Math.round(s.topV)],
     ['ئەستێرە', s.stars],
     ['باشترین خلیسکان', Math.round(s.drift)],
   ]
     .map(([t, v]) => `<div><b>${ku(v)}</b><small>${t}</small></div>`)
     .join('')}</div>
   <h3>مێژووی یاری</h3>${
     p.hist.length
       ? `<table>${p.hist
           .slice(0, 12)
           .map(
             (h) =>
               `<tr><td>${esc(MODES[h.m]?.[0] || '')}</td><td>${esc(h.tr)}</td><td>${h.pl ? ku(h.pl) : '—'}</td><td>${fmt(h.t)}</td></tr>`,
           )
           .join('')}</table>`
       : '<p>هێشتا هیچ پێشبڕکێیەک تۆمار نەکراوە.</p>'
   }</div></div>`,
    ];
  },
});
Object.assign(A, {
  slot: (a) => {
    const [i, id] = a.split(':'),
      o = 1 - i;
    if (D.p[o] === id) D.p[o] = D.p[i];
    D.p[i] = id;
    saveD();
    draw();
  },
  addp: () => {
    const p = newPlayer('یاریزانی ' + ku(D.players.length + 1), D.players.length);
    D.players.push(p);
    saveD();
    go('player', p.id);
  },
  av: (a) => {
    const [id, i] = a.split(':'),
      p = D.players.find((q) => q.id === id);
    p.av = +i;
    p.photo = false;
    saveD();
    draw();
  },
  pcol: (a) => {
    const [id, c] = a.split(':');
    D.players.find((q) => q.id === id).color = hex(c);
    saveD();
    draw();
  },
  nophoto: (id) => {
    D.players.find((q) => q.id === id).photo = false;
    delete PH[id];
    IDB.del('photo:' + id);
    saveD();
    draw();
  },
  delp: (id) => {
    if (D.players.length <= 2) return toast('دەبێت لانیکەم دوو یاریزان هەبن');
    const p = D.players.find((q) => q.id === id);
    ask(
      'سڕینەوەی یاریزان',
      `${esc(p.name)} و هەموو ئەنجامەکانی دەسڕێنەوە. ئەمە ناگەڕێتەوە.`,
      () => {
        D.players = D.players.filter((q) => q.id !== id);
        D.p = D.p.map((q, i) => (q === id ? D.players.find((r) => r.id !== D.p[1 - i]).id : q));
        IDB.del('photo:' + id);
        delete PH[id];
        saveD();
        back();
      },
      'بسڕەوە',
    );
  },
  board: () => {
    S.smart = true;
    S.kids = true;
    saveS();
    fullscreen(true);
    layout();
    sel.mode = 'two';
    sel.track = D.track;
    ui.stack = [['home', null]];
    ui.scr = 'players';
    ui.arg = 'two';
    draw(true);
  },
});

export { twoUp };
