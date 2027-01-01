/**
 * track-editor.js
 * دروستکردن، هەناردە و هاوردەی ڕێگا و زیادکردنی شار.
 */
import { demo } from './game-state.js';
import { R, orbit3 } from './renderer-3d.js';
import { S } from './settings.js';
import { D, saveD } from './storage.js';
import { ENVS, cleanTrack, envOf, makeEnv, mapSvg, randomTrack, startDot, thumb, trackOf } from './tracks.js';
import { ask, back, baseCfg, begin, btn, draw, exportBox, ic, importBox, range, row, sel, toast } from './ui.js';
import { $, A, SCR, esc, fields, hex, ku, pct, ui, uid } from './utils.js';

Object.assign(SCR, {
  editor: () => {
    const t = ui.ed || (ui.ed = { ...trackOf('meadow'), id: '', name: 'ڕێگای من', seed: Math.floor(Math.random() * 9999) });
    fields.set('ed.name', (v) => (t.name = v.slice(0, 20)));
    const num = ['len', 'curves', 'curv', 'hills', 'width', 'obst', 'ramps', 'items', 'start', 'fin'];
    for (const k of num)
      fields.set('ed.' + k, (v) => {
        t[k] = +v;
        const m = $('edmap');
        if (m) m.innerHTML = mapSvg(t) + startDot(t);
      });
    return [
      'دروستکردنی ڕێگا',
      `<div class="two ed"><div><div class="ed3">${R.ok && S.r3d ? '<canvas id="ed3" hidden></canvas>' : ''}</div><div id="edmap" style="background:${hex(envOf(t.env).g[0])}">${mapSvg(t)}${startDot(t)}</div><label class="fld">ناوی ڕێگا<input id="edname" data-in="ed.name" maxlength="20" value="${esc(t.name)}"></label>
   <div class="envs">${[...Object.keys(ENVS), ...Object.keys(D.envs)].map((k) => `<button data-act="edenv" data-arg="${esc(k)}" aria-pressed="${t.env === k}">${esc(envOf(k).name)}</button>`).join('')}${btn('go', ic('plus') + 'شاری نوێ', 'addc', 'newenv')}</div></div>
   <div>${range('ed.len', 'درێژی (مەتر)', t.len, 500, 3000, 50, (v) => ku(v * 2))}${range('ed.width', 'پانی', t.width, 0.75, 1.4, 0.05, pct)}${range('ed.curves', 'ژمارەی پێچەکان', t.curves, 1, 30, 1)}${range('ed.curv', 'توندی پێچ', t.curv, 0.2, 1.7, 0.05, pct)}${range('ed.hills', 'بەرزی و نزمی', t.hills, 0, 2, 0.1, pct)}${range('ed.obst', 'بەربەستەکان', t.obst, 0, 1, 0.05, pct)}${range('ed.ramps', 'ڕامپی بازدان', t.ramps, 0, 8, 1)}${range('ed.items', 'ئەستێرە و خەڵات', t.items, 0, 2, 0.1, pct)}${range('ed.start', 'شوێنی دەستپێک', t.start, 0, 95, 1, (v) => ku(v) + '٪')}
   ${row('جۆر', `<div class="seg"><button data-act="edsp" data-arg="0" aria-pressed="${!t.sprint}">خولی</button><button data-act="edsp" data-arg="1" aria-pressed="${!!t.sprint}">لە خاڵێک بۆ خاڵێک</button></div>`)}${t.sprint ? range('ed.fin', 'شوێنی کۆتایی', t.fin, 20, 100, 1, (v) => ku(v) + '٪ی ڕێگا') : ''}</div></div>
   <h3>ڕێگاکانی من</h3>${D.tracks.length ? `<div class="mine">${D.tracks.map((q) => `<div>${thumb(q)}<b>${esc(q.name)}</b>${btn('edload', ic('edit'), '', q.id)}${btn('edexp', 'هەناردە', '', q.id)}${btn('eddel', ic('trash'), '', q.id)}</div>`).join('')}</div>` : '<p>هێشتا هیچ ڕێگایەکت پاشەکەوت نەکردووە.</p>'}`,
      btn('edrand', ic('dice') + 'هەڕەمەکی', 'lite') +
        btn('edimp', 'هاوردە', 'lite') +
        (R.ok && S.r3d ? btn('ed3d', 'بینینی 3D', 'lite') : '') +
        btn('edtest', 'تاقیکردنەوە', 'lite') +
        btn('edsave', 'پاشەکەوت', 'go'),
    ];
  },
  newenv: () => {
    const e = ui.ne || (ui.ne = { name: 'شاری من', base: 'erbil', sky: '#4aaee6', g: '#a9c26a', road: '#6e6a6c' });
    for (const k of ['name', 'sky', 'g', 'road']) fields.set('ne.' + k, (v) => (e[k] = k === 'name' ? v.slice(0, 18) : hex(v)));
    const col = (k, t) =>
      row(t, `<label class="any"><input type="color" id="ne${k}" data-in="ne.${k}" value="${hex(e[k])}"></label>`);
    return [
      'زیادکردنی شار',
      `<div class="two"><div><label class="fld">ناوی شار<input id="nename" data-in="ne.name" maxlength="18" value="${esc(e.name)}"></label>${col('sky', 'ڕەنگی ئاسمان')}${col('g', 'ڕەنگی زەوی')}${col('road', 'ڕەنگی جادە')}</div><div><h3>دیمەن و باڵەخانەکان لە کوێوە بن؟</h3><div class="envs">${Object.keys(
        ENVS,
      )
        .map((k) => `<button data-act="nebase" data-arg="${k}" aria-pressed="${e.base === k}">${ENVS[k].name}</button>`)
        .join('')}</div></div></div>`,
      btn('saveenv', 'زیادکردنی شار', 'go'),
    ];
  },
});
Object.assign(A, {
  edenv: (a) => {
    ui.ed.env = a;
    draw();
  },
  edsp: (a) => {
    ui.ed.sprint = a === '1';
    draw();
  },
  ed3d: () => {
    const q = $('ed3');
    if (!q.hidden) return draw();
    demo(cleanTrack(ui.ed));
    q.hidden = false;
    $('edmap').hidden = true;
    q.width = Math.round(q.clientWidth * 1.4);
    q.height = Math.round(q.clientHeight * 1.4);
    const x = q.getContext('2d');
    ui.tick = (n) => orbit3(x, q.width, q.height, n * 0.00022);
  },
  edrand: () => {
    const r = randomTrack();
    ui.ed = { ...r, id: ui.ed.id, name: ui.ed.name };
    draw();
  },
  edsave: () => {
    const t = ui.ed,
      c = cleanTrack(t),
      i = D.tracks.findIndex((q) => q.id === t.id);
    if (i >= 0) {
      c.id = t.id;
      D.tracks[i] = c;
    } else D.tracks.push(c);
    ui.ed = { ...c };
    sel.track = c.id;
    saveD();
    toast('ڕێگاکە پاشەکەوت کرا');
    draw();
  },
  edtest: () => {
    const t = cleanTrack(ui.ed);
    begin(baseCfg('free', { track: t }));
  },
  edload: (id) => {
    ui.ed = { ...trackOf(id) };
    draw(true);
  },
  edexp: (id) => exportBox('هەناردەکردنی ڕێگا', { app: 'carrace-track', track: trackOf(id) }, 'track.json'),
  eddel: (id) =>
    ask(
      'سڕینەوەی ڕێگا',
      `«${esc(trackOf(id).name)}» دەسڕێتەوە.`,
      () => {
        D.tracks = D.tracks.filter((t) => t.id !== id);
        if (D.track === id) D.track = 'meadow';
        if (sel.track === id) sel.track = 'meadow';
        if (ui.ed?.id === id) ui.ed.id = '';
        saveD();
        draw();
      },
      'بسڕەوە',
    ),
  edimp: () =>
    importBox('هاوردەکردنی ڕێگا', (o) => {
      if (o?.app !== 'carrace-track' || !o.track) return toast('ئەمە فایلی ڕێگا نییە');
      D.tracks.push(cleanTrack(o.track));
      saveD();
      A.no();
      toast('ڕێگاکە زیاد کرا');
      draw();
    }),
  nebase: (a) => {
    ui.ne.base = a;
    draw();
  },
  saveenv: () => {
    const id = 'e' + uid();
    D.envs[id] = makeEnv(ui.ne);
    if (ui.ed) ui.ed.env = id;
    ui.ne = null;
    saveD();
    back();
    toast('شارەکە زیاد کرا');
  },
});
