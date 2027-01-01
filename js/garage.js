/**
 * garage.js
 * گەراج: گۆڕینی شێوە، بەهێزکردن و زیادکردنی ئۆتۆمۆبیل.
 */
import { sfx } from './audio.js';
import { LNAME, RIMS, SPOIL, STYLES, TYPES, TYRES, UPG, allCars, carOf, draw3d, lookOf, upOf } from './cars.js';
import { layoutViews, side, turned } from './game-engine.js';
import { demo } from './game-state.js';
import { S } from './settings.js';
import { D, player, saveD } from './storage.js';
import { ask, back, btn, draw, ic, range, row, toast } from './ui.js';
import { $, A, COLORS, SCR, esc, fields, hex, ku, mod, ui, uid } from './utils.js';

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
      c = carOf(p.car),
      L = lookOf(p),
      u = upOf(p),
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
      const k = Math.min(2, devicePixelRatio || 1);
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
        draw3d(x, q.width, q.height, a, c.type, L);
      };
    };
    return [
      'گەراج',
      `<div class="two gar"><div class="show"><canvas id="turn" aria-label="بۆ سووڕاندن ڕایبکێشە"></canvas><div class="nm"><button class="sq" data-act="car" data-arg="${w}:-1" aria-label="پێشوو">${ic('right')}</button><span><b>${esc(c.name)}</b><small>${TYPES[c.type]} — ${ku(allCars().indexOf(c) + 1)}/${ku(allCars().length)}</small></span><button class="sq" data-act="car" data-arg="${w}:1" aria-label="دواتر">${ic('left')}</button></div>
   <div class="bars">${st.map(([t, v]) => `<div><small>${t}</small><span><i style="width:${Math.min(100, v * 0.92)}%"></i></span></div>`).join('')}</div></div>
   <div>${row('گەراجی', `<div class="seg">${[0, 1].map((j) => `<button data-act="gar" data-arg="${j}" aria-pressed="${w === j}">${esc(player(j).name)}</button>`).join('')}</div>`)}
   ${row('ڕەنگ', `<span class="cols">${COLORS.map((k) => `<button style="background:${k}" data-act="look" data-arg="${w}:col:${k}" aria-label="ڕەنگ" aria-pressed="${L.col === k}"></button>`).join('')}<label class="any" aria-label="ڕەنگی ئازاد"><input type="color" id="anycol" data-in="col${w}" value="${hex(L.col)}"></label></span>`)}
   ${ch('rim', ['جەنت', RIMS])}${ch('tyre', ['تایە', TYRES])}${ch('sp', ['باڵ', SPOIL])}${ch('light', ['چرا', LNAME])}${ch('style', ['شێوە', STYLES])}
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
  gar: (a) => {
    ui.arg = a;
    draw();
  },
  car: (a) => {
    const [w, d] = a.split(':'),
      p = player(+w),
      L = allCars();
    p.car = L[mod(L.findIndex((c) => c.id === p.car) + +d, L.length)].id;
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
