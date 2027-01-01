/**
 * garage.js
 * گەراج: گۆڕینی شێوە، بەهێزکردن و زیادکردنی ئۆتۆمۆبیل.
 */
import { R, garage3 } from './renderer-3d.js';
import { wearOf, wearSum } from './vehicle-controller.js';
import { CHASSIS } from './vehicle-physics.js';
import { sfx } from './audio.js';
import { LNAME, RIMS, SPOIL, STYLES, TYPES, TYRES, UPG, allCars, isLocked, carOf, draw3d, lookOf, upOf } from './cars.js';
import { layoutViews, side, turned } from './game-engine.js';
import { demo } from './game-state.js';
import { S } from './settings.js';
import { D, player, saveD } from './storage.js';
import { ask, back, btn, draw, ic, range, row, toast } from './ui.js';
import { $, A, COLORS, SCR, esc, fields, hex, ku, mod, ui, uid } from './utils.js';

const DRV = { fwd: 'کێشانی پێشەوە', rwd: 'کێشانی دواوە', awd: 'کێشانی چوار تایە' };
const edit = (w, f) => {
  const p = player(+w),
    L = p.look[p.car] || (p.look[p.car] = {});
  f(p, L);
  saveD();
  demo();
  layoutViews();
};
Object.assign(SCR, {
  garage: (i) => {
    const w = +i || 0,
      p = player(w),
      c = carOf(ui.gv || p.car),
      lock = isLocked(p, c),
      L = lookOf(p, c.id),
      u = upOf(p, c.id),
      wear = wearOf(p, c.id),
      hurt = wearSum(wear),
      st = [
        ['خێرایی', c.sp + u[1] * 2],
        ['تاودان', c.ac + u[0] * 3],
        ['کۆنتڕۆڵ', c.ha + u[2] * 3],
        ['بریک', c.br + u[3] * 3],
      ],
      ch = (k, l) =>
        row(
          l[0],
          `<div class="seg">${l[1].map((t, j) => `<button data-act="look" data-arg="${w}:${k}:${j}" aria-pressed="${L[k] === j}">${t}</button>`).join('')}</div>`,
        );
    ui.after = () => {
      const q = $('turn'),
        x = q.getContext('2d');
      let a = ui.yaw ?? 2.5,
        drag = null;
      const k = Math.min(R.ok ? 1.6 : 2, devicePixelRatio || 1);
      q.width = q.clientWidth * k;
      q.height = q.clientHeight * k;
      q.onpointerdown = (e) => {
        drag = [e.clientX, e.clientY, a];
        q.setPointerCapture(e.pointerId);
      };
      q.onpointermove = (e) => {
        if (drag) a = drag[2] - (turned ? (e.clientY - drag[1]) * side : e.clientX - drag[0]) * 0.012;
      };
      q.onpointerup = q.onpointercancel = () => (drag = null);
      let lt = performance.now();
      ui.tick = (n) => {
        const d = (n - lt) / 1000;
        lt = n;
        if (!drag && !S.reduce) a += d * 0.5;
        ui.yaw = a;
        x.clearRect(0, 0, q.width, q.height);
        if (!garage3(x, q.width, q.height, a, c, L, wear)) draw3d(x, q.width, q.height, a, c.type, L);
      };
    };
    return [
      'گەراج',
      `<div class="two gar"><div class="show"><canvas id="turn" aria-label="بۆ سووڕاندن ڕایبکێشە"></canvas><div class="nm"><button class="sq" data-act="car" data-arg="${w}:-1" aria-label="پێشوو">${ic('right')}</button><span><b>${esc(c.name)}</b><small>${TYPES[c.type]}، ${DRV[c.drv] || DRV.rwd}، ${ku(CHASSIS[c.type].m)} کگم — ${ku(allCars().indexOf(c) + 1)}/${ku(allCars().length)}</small></span><button class="sq" data-act="car" data-arg="${w}:1" aria-label="دواتر">${ic('left')}</button></div>
   <div class="bars">${st.map(([t, v]) => `<div><small>${t}</small><span><i style="width:${Math.min(100, v * 0.92)}%"></i></span></div>`).join('')}</div></div>
   ${lock ? `<div class="lock">${ic('trophy')}<h3>داخراوە</h3><p>بە ${ku(c.wins)} جار یەکەم بوون لە پێشبڕکێدا دەکرێتەوە. تا ئێستا: ${ku(Math.min(p.st.wins, c.wins))}</p>${btn('gvx', 'گەڕانەوە بۆ ئۆتۆمۆبیلی خۆم', 'lite')}</div><div hidden>` : '<div>'}${row('گەراجی', `<div class="seg">${[0, 1].map((j) => `<button data-act="gar" data-arg="${j}" aria-pressed="${w === j}">${esc(player(j).name)}</button>`).join('')}</div>`)}
   ${row('ڕەنگ', `<span class="cols">${COLORS.map((k) => `<button style="background:${k}" data-act="look" data-arg="${w}:col:${k}" aria-label="ڕەنگ" aria-pressed="${L.col === k}"></button>`).join('')}<label class="any" aria-label="ڕەنگی ئازاد"><input type="color" id="anycol" data-in="col${w}" value="${hex(L.col)}"></label></span>`)}
   ${ch('rim', ['جەنت', RIMS])}${ch('tyre', ['تایە', TYRES])}${ch('sp', ['باڵ', SPOIL])}${ch('light', ['چرا', LNAME])}${ch('style', ['شێوە', STYLES])}
   ${hurt ? row('زیان: ' + ku(hurt) + '٪', `<button class="buy" data-act="fix" data-arg="${w}" ${p.coins < hurt ? 'disabled' : ''}>چاککردنەوە ${ic('coin')}${ku(hurt)}</button>`, `پێشەوە ${ku(wear.f)}٪، دواوە ${ku(wear.b)}٪، لای چەپ ${ku(wear.l)}٪، لای ڕاست ${ku(wear.r)}٪`) : ''}
   <h3>بەهێزکردن</h3>${UPG.map((t, j) => {
     const cost = (u[j] + 1) * 80;
     return row(
       t,
       `<span class="up">${[0, 1, 2, 3, 4].map((n) => `<i class="${n < u[j] ? 'on' : ''}"></i>`).join('')}</span>${u[j] < 5 ? `<button class="buy" data-act="upg" data-arg="${w}:${j}" ${p.coins < cost ? 'disabled' : ''}>${ic('coin')}${ku(cost)}</button>` : '<small>تەواو</small>'}`,
     );
   }).join('')}
   ${btn('go', ic('plus') + 'ئۆتۆمۆبیلی نوێ زیاد بکە', 'lite', 'newcar')}${c.own ? btn('delcar', ic('trash') + 'سڕینەوەی ئەم ئۆتۆمۆبیلە', 'lite red', c.id) : ''}</div></div>`,
    ];
  },
  newcar: () => {
    const c = ui.nc || (ui.nc = { name: 'ئۆتۆمۆبیلی من', type: 'sport', sp: 80, ac: 80, ha: 80, br: 80 });
    fields.set('ncname', (v) => (c.name = v.slice(0, 16)));
    for (const k of ['sp', 'ac', 'ha', 'br']) fields.set('nc.' + k, (v) => (c[k] = +v));
    return [
      'ئۆتۆمۆبیلی نوێ',
      `<div class="two"><div><label class="fld">ناو<input id="ncname" data-in="ncname" maxlength="16" value="${esc(c.name)}"></label>${row(
        'جۆر',
        `<div class="seg">${Object.entries(TYPES)
          .map(([k, t]) => `<button data-act="nctype" data-arg="${k}" aria-pressed="${c.type === k}">${t}</button>`)
          .join('')}</div>`,
      )}</div><div>${range('nc.sp', 'خێرایی', c.sp, 50, 100, 1)}${range('nc.ac', 'تاودان', c.ac, 50, 100, 1)}${range('nc.ha', 'کۆنتڕۆڵ', c.ha, 50, 100, 1)}${range('nc.br', 'بریک', c.br, 50, 100, 1)}</div></div>`,
      btn('savecar', 'زیادکردن بۆ گەراج', 'go'),
    ];
  },
});
Object.assign(A, {
  gvx: () => {
    ui.gv = null;
    draw();
  },
  fix: (a) => {
    const p = player(+a),
      n = wearSum(wearOf(p));
    if (p.coins < n) return;
    p.coins -= n;
    delete p.wear[p.car];
    saveD();
    sfx('repair');
    draw();
  },
  gar: (a) => {
    ui.gv = null;
    ui.arg = a;
    draw();
  },
  car: (a) => {
    const [w, d] = a.split(':'),
      p = player(+w),
      L = allCars();
    const c = L[mod(L.findIndex((c) => c.id === (ui.gv || p.car)) + +d, L.length)];
    ui.gv = null;
    if (isLocked(p, c)) ui.gv = c.id;
    else p.car = c.id;
    saveD();
    draw();
  },
  look: (a) => {
    const [w, k, v] = a.split(':');
    edit(w, (p, L) => (L[k] = k === 'col' ? hex(v) : +v));
    draw();
  },
  upg: (a) => {
    const [w, j] = a.split(':').map(Number),
      p = player(w),
      u = [...upOf(p)],
      cost = (u[j] + 1) * 80;
    if (p.coins < cost || u[j] > 4) return;
    p.coins -= cost;
    u[j]++;
    p.up[p.car] = u;
    saveD();
    sfx('bonus');
    draw();
  },
  nctype: (a) => {
    ui.nc.type = a;
    draw();
  },
  savecar: () => {
    const c = { ...ui.nc, id: 'c' + uid(), own: true, name: ui.nc.name || 'ئۆتۆمۆبیل' };
    D.cars.push(c);
    player(0).car = c.id;
    ui.nc = null;
    saveD();
    back();
    toast('زیاد کرا بۆ گەراج');
  },
  delcar: (id) =>
    ask(
      'سڕینەوەی ئۆتۆمۆبیل',
      'دڵنیایت؟',
      () => {
        D.cars = D.cars.filter((c) => c.id !== id);
        for (const p of D.players) if (p.car === id) p.car = 'baz';
        saveD();
        draw();
      },
      'بسڕەوە',
    ),
});

export { edit };
