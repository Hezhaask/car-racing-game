/**
 * settings.js
 * ڕێکخستنەکان و داشبۆردی ڕێکخستن. بنەڕەتەکان لە data/settings.json.
 */
import { R } from './renderer-3d.js';
import { demo } from './game-state.js';
import { vol } from './audio.js';
import { fullscreen } from './controls.js';
import { camNames, GFX, layout } from './game-engine.js';
import { ACTIONS, inputInfo, padAct, pads } from './gamepad.js';
import { roll, tiltAt, tiltSteer } from './mobile-controls.js';
import { SOUNDS, q, setSound, soundLabel, surahName } from './quran.js';
import { LS, player, saveS } from './storage.js';
import { TIMES, WEATHER } from './tracks.js';
import { ask, btn, draw, ic, opts, range, row, toast, tog } from './ui.js';
import { $, A, SCR, clamp, esc, hex, ku, loadJSON, pct, ui } from './utils.js';

const LEVELS = {};
async function loadSettings() {
  const o = await loadJSON('data/settings.json');
  Object.assign(DEF, o.defaults, {
    reduce: matchMedia('(prefers-reduced-motion:reduce)').matches,
    muted: LS.get('carrace.muted', false),
  });
  Object.assign(LEVELS, o.levels);
}
const DEF = {}; // لە data/settings.json
const S = {}; // ڕێکخستنەکانی ئێستا
function replaceSettings(o) {
  for (const k in S) delete S[k];
  Object.assign(S, { ...DEF, map: [{}, {}] }, o);
}
const TAB = {
  gen: () =>
    tog('kids', 'شێوازی منداڵان', 'ڕووکاری سادە، دوگمەی کەم، بێ زیانی ئۆتۆمۆبیل و لێخوڕینی ئاسانتر') +
    row(
      'یاریزان، ئۆتۆمۆبیل و ڕێگا',
      `<span class="bb">${btn('go', 'یاریزانان', 'lite', 'players')}${btn('go', 'گەراج', 'lite', 'garage')}${btn('go', 'ڕێگاکان', 'lite', 'editor')}</span>`,
    ) +
    tog('vibe', 'لەرینەوە', 'مۆبایل و دەستک') +
    row('پڕ بە شاشە', btn('full', ic('full') + 'گۆڕین', 'lite')) +
    row('هەموو ڕێکخستنەکان', btn('defaults', 'گەڕاندنەوە بۆ بنەڕەت', 'lite red')),
  gfx: () =>
    row(
      'کوالێتی',
      opts(
        'gfx',
        [
          ['auto', 'خۆکار'],
          ['low', 'نزم'],
          ['medium', 'ناوەند'],
          ['high', 'بەرز'],
          ['ultra', 'ئەوپەڕی'],
        ],
        S.gfx,
      ),
      'خۆکار: ئەگەر گەمەکە خاو بوو، خۆی کوالێتی کەم دەکاتەوە',
    ) +
    row(
      'کامێرا',
      opts(
        'cam',
        camNames().map((c, i) => [i, c]),
        S.cam,
      ),
    ) +
    (R.ok
      ? tog('r3d', 'دیمەنی 3D', 'بیکوژێنەوە ئەگەر ئامێرەکەت لاوازە؛ یارییەکە بە دیمەنی سووکی 2D کار دەکات')
      : row('دیمەنی 3D', '<small>ئەم وێبگەڕە WebGL ی نییە، بۆیە دیمەنی 2D بەکاردێت</small>')),
  snd: () =>
    row(
      'دەنگی ناو ئۆتۆمۆبیل',
      opts(
        'sound',
        SOUNDS.map((k) => [k, soundLabel(k)]),
        S.sound,
      ),
      'لە کاتی قورئاندا هەموو دەنگەکانی تری یارییەکە دەوەستن',
    ) +
    row(
      'جوزئی عەم',
      `<span class="bb">${btn('surah', 'پێشوو', 'lite', '-1')}<b>${surahName(q.surah)}</b>${btn('surah', 'داهاتوو', 'lite', '1')}</span>`,
      'دەنگەکە لە ئینتەرنێتەوە دێت (mp3quran.net)',
    ) +
    range('qvol', 'دەنگی قورئان', S.qvol, 0, 1, 0.05, pct) +
    range('vol', 'دەنگی گشتی', S.vol, 0, 1, 0.05, pct) +
    range('music', 'مۆسیقای پشتەوە', S.music, 0, 1, 0.05, (v) => (v ? pct(v) : 'کوژاوە')),
  ctl: () => {
    ui.after = () => {
      const n = $('needle');
      ui.tick = () => {
        if (n) n.style.transform = `translateX(${clamp(-tiltSteer() * -46, -46, 46)}%)`;
        const q = $('ang');
        if (q) q.textContent = tiltAt ? ku(Math.round(roll - S.calib)) + '°' : '—';
      };
    };
    return (
      `<div class="tilt"><small>تاقیکردنەوەی جۆڵاندن — گۆشە: <b id="ang">—</b></small><div><i id="needle"></i></div><span class="bb">${btn('tiltask', 'چالاککردنی هەستەوەر', 'lite')}${btn('calib', 'ئێستا ناوەڕاستە', 'lite')}${btn('calib0', 'سڕینەوەی کالیبرەیشن', 'lite')}</span></div>` +
      range('sens', 'هەستیاری سوکان', S.sens, 0.5, 2, 0.1, pct) +
      range('dead', 'ناوچەی بێکاریگەر (پلە)', S.dead, 0, 10, 0.5) +
      tog('invert', 'پێچەوانەکردنی ئاراستەی سوکان') +
      range('btnSize', 'قەبارەی دوگمەکانی سەر شاشە', S.btnSize, 0.7, 1.8, 0.1, pct) +
      range('btnOp', 'دیاربوونی دوگمەکان', S.btnOp, 0.1, 1, 0.05, pct) +
      tog(
        'autohide',
        'شاردنەوەی دوگمەکان لەگەڵ دەستک',
        'کاتێک بە دەستک یان تەختەکلیل یاری دەکەیت. دەست لە شاشە بدە بۆ دەرکەوتنەوەیان',
      ) +
      tog('touch', 'بەکارهێنانی تیرەکان لەجیاتی جۆڵاندن', 'ئۆتۆمۆبیلەکە خۆی پێدەنێت') +
      row(
        'تەختەکلیل',
        '<small class="kb">تیرەکان یان WASD: لێخوڕین — Space: بریک — Shift: نایترۆ — C: خلیسکان — V: کامێرا — P: ڕاگرتن — R: دووبارە — F: پڕ بە شاشە</small>',
      )
    );
  },
  pad: () => {
    const ps = pads();
    ui.after = () => {
      ui.tick = () => {
        const inf = $('pinfo');
        if (inf) inf.textContent = inputInfo();
        pads()
          .slice(0, 2)
          .forEach((p, i) => {
            for (const a in ACTIONS) {
              const e = $(`pv-${i}-${a}`);
              if (e) e.style.width = Math.min(1, padAct(p, i, a)) * 100 + '%';
            }
            const r = $('raw' + i);
            if (r)
              r.textContent = `ئەکسەکان: ${p.axes.map((v) => v.toFixed(2)).join('، ')} | دوگمەکان: ${
                p.buttons
                  .map((b, j) => (b.pressed ? j : ''))
                  .filter((v) => v !== '')
                  .join('، ') || '—'
              }`;
          });
      };
    };
    const nm = (b) => (b ? (b[0] === 'b' ? 'دوگمە ' + ku(b[1]) : 'ئەکس ' + ku(b[1]) + (b[2] > 0 ? '+' : '−')) : 'بنەڕەت');
    return (
      `<p>${ps.length ? '' : 'هیچ دەستکێک نەدۆزرایەوە. دەستکەکە بە USB یان Bluetooth ببەستەوە و یەک دوگمەی دابگرە.'}</p>` +
      `<p dir="ltr"><small id="pinfo"></small></p>` +
      [0, 1]
        .map(
          (i) =>
            `<div class="pad"><h3>دەستکی ${esc(player(i).name)}: <small>${ps[i] ? esc(ps[i].id.slice(0, 46)) : 'پەیوەست نییە'}</small></h3>${Object.entries(
              ACTIONS,
            )
              .map(
                ([a, t]) =>
                  `<div class="row"><b>${t}</b><span class="pv"><i id="pv-${i}-${a}"></i></span><button class="lite" data-act="bind" data-arg="${i}:${a}">${ui.bind?.i === i && ui.bind?.a === a ? 'دوگمەیەک دابگرە…' : nm(S.map[i][a])}</button></div>`,
              )
              .join('')}<small id="raw${i}"></small>${btn('unbind', 'گەڕاندنەوەی دوگمەکان', 'lite', i)}</div>`,
        )
        .join('')
    );
  },
  race: () =>
    row(
      'یارمەتی لێخوڕین',
      opts(
        'assist',
        [
          ['auto', 'خۆکار'],
          ['easy', 'ئاسان'],
          ['normal', 'ئاسایی'],
          ['sim', 'ڕاستەقینە'],
        ],
        S.assist,
      ),
      'ئاسان: سوکان ڕێگاکە دەگرێت و پێش پێچ خاو دەبێتەوە. ڕاستەقینە: بێ هیچ یارمەتییەک',
    ) +
    tog('manual', 'گێڕی دەستی', 'X بۆ سەرەوە، Z بۆ خوارەوە؛ لە دەستکدا ئەنالۆگی ڕاست') +
    row(
      'ئاستی یاری',
      opts(
        'level',
        Object.entries(LEVELS).map(([k, v]) => [k, v[0]]),
        S.level,
      ),
    ) +
    range('speed', 'خێرایی گشتی', S.speed, 0.6, 1.2, 0.05, pct) +
    range('ai', 'ژمارەی ڕکابەرەکان', S.ai, 1, 7, 1) +
    row(
      'خولەکان',
      opts(
        'laps',
        [1, 2, 3, 5].map((v) => [v, ku(v)]),
        S.laps,
      ),
    ) +
    row('کەشوهەوا', opts('weather', [['track', 'خۆی'], ...Object.entries(WEATHER).map(([k, v]) => [k, v[0]])], S.weather)) +
    row('کاتی ڕۆژ', opts('time', [['track', 'خۆی'], ...Object.entries(TIMES)], S.time)) +
    tog('dmg', 'زیانی پێکدادان', 'تەنها لە شێوازی پێشکەوتوو'),
  board: () =>
    tog('smart', 'دۆخی Smart Board', 'نووسینی گەورەتر بۆ شاشەی ٥٥ بۆ ١٠٠ ئینچ') +
    row(
      'شاشەی دەستپێکی خێرا',
      btn('board', ic('full') + 'دەستپێکردن لەسەر Smart Board', 'go'),
      'پڕ بە شاشە، شێوازی منداڵان و دوو یاریزان',
    ),
  acc: () =>
    range('text', 'قەبارەی نووسین', S.text, 0.85, 1.3, 0.05, pct) +
    tog('contrast', 'جیاوازیی ڕەنگی بەرز') +
    tog('reduce', 'کەمکردنەوەی جووڵە', 'بێ لەرینی کامێرا، گەرد و کاغەزی ڕەنگاوڕەنگ') +
    tog('alert', 'دەنگ بۆ هەموو ئاگادارکردنەوەیەک') +
    row('ڕەنگی پێلێنان', `<label class="any"><input type="color" id="gasC" data-in="gasC" value="${hex(S.gasC)}"></label>`) +
    row('ڕەنگی بریک', `<label class="any"><input type="color" id="brakeC" data-in="brakeC" value="${hex(S.brakeC)}"></label>`),
  data: () =>
    `<p>هەموو زانیارییەکان تەنها لەم ئامێرەدا پاشەکەوت دەکرێن و خۆکارن.</p>` +
    row('پاڵپشت (Backup)', btn('backup', 'هەناردەکردنی JSON', 'lite'), 'یاریزانان، وێنەکان، ڕێگاکان، ئەنجامەکان و ڕێکخستنەکان') +
    row('گەڕاندنەوە (Restore)', btn('restore', 'هاوردەکردنی JSON', 'lite')) +
    row('سڕینەوەی هەموو داتا', btn('wipe', ic('trash') + 'سڕینەوە', 'lite red')),
};
function fixS() {
  if (!GFX[S.gfx]) S.gfx = 'auto';
  if (!LEVELS[S.level]) S.level = 'easy';
  if (S.weather !== 'track' && !WEATHER[S.weather]) S.weather = 'track';
  if (S.time !== 'track' && !TIMES[S.time]) S.time = 'track';
  S.ai = clamp(+S.ai || 5, 1, 7);
  S.laps = clamp(+S.laps || 2, 1, 5);
  S.text = clamp(+S.text || 1, 0.85, 1.3);
  S.speed = clamp(+S.speed || 0.85, 0.6, 1.2);
  S.btnSize = clamp(+S.btnSize || 1, 0.7, 1.8);
  S.btnOp = clamp(+S.btnOp || 0.35, 0.1, 1);
  S.cam = clamp(S.cam | 0, 0, 4);
  if (!['auto', 'easy', 'normal', 'sim'].includes(S.assist)) S.assist = 'auto';
  if (!Array.isArray(S.map) || S.map.length < 2 || S.mapV !== 3) S.map = [{}, {}]; // نەخشەی کۆن لەوانەیە هەڵە تۆمار کرابێت
  S.mapV = 3;
  if (!SOUNDS.includes(S.sound)) S.sound = S.muted ? 'off' : 'car';
  S.muted = false; // ئێستا S.sound === 'off' ە
  S.qvol = clamp(+(S.qvol ?? 0.9), 0, 1);
  S.vol = clamp(+S.vol, 0, 1);
  S.music = clamp(+S.music || 0, 0, 1);
}
Object.assign(SCR, {
  settings: (tab) => {
    tab = tab || 'gen';
    const T = [
      ['gen', 'گشتی'],
      ['gfx', 'گرافیک'],
      ['snd', 'دەنگ'],
      ['ctl', 'کۆنتڕۆڵ'],
      ['pad', 'دەستک'],
      ['race', 'پێشبڕکێ'],
      ['board', 'Smart Board'],
      ['acc', 'ئاسانکاری'],
      ['data', 'داتا'],
    ];
    return [
      'ڕێکخستن',
      `<nav class="tabs">${T.map(([k, t]) => `<button data-act="tab" data-arg="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</nav><div class="pane">${TAB[tab]()}</div>`,
    ];
  },
});
Object.assign(A, {
  kidsoff: () => {
    S.kids = false;
    saveS();
    draw();
    toast('شێوازی پێشکەوتوو چالاکە؛ لە ڕێکخستن دەتوانیت بگەڕێیتەوە بۆ شێوازی منداڵان', 3200);
  },
  set: (a) => {
    const [k, v] = a.split('=');
    if (k === 'sound') {
      setSound(v);
      return draw();
    }
    S[k] = ['laps', 'ai', 'cam'].includes(k) ? +v : v;
    saveS();
    if (k === 'gfx') {
      demo();
      layout();
    }
    draw();
  },
  tog: (k) => {
    S[k] = !S[k];
    saveS();
    if (k === 'smart') layout();
    if (k === 'r3d') {
      demo();
      layout();
    }
    draw();
  },
  tab: (a) => {
    ui.arg = a;
    draw(true);
  },
  full: () => fullscreen(),
  defaults: () =>
    ask('گەڕاندنەوەی ڕێکخستنەکان', 'یاریزانان و ئەنجامەکان وەک خۆیان دەمێننەوە.', () => {
      replaceSettings({});
      saveS();
      layout();
      vol();
      draw();
    }),
});

export { DEF, LEVELS, S, fixS, loadSettings, replaceSettings };
