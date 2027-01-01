/**
 * leaderboard.js
 * ئەنجام، خەڵات، دەستکەوت و پلەبەندی.
 */
import { CARS } from './cars.js';
import { medal } from './championship.js';
import { G, order } from './game-state.js';
import { D, IDB, player, saveD } from './storage.js';
import { trackOf } from './tracks.js';
import { avatar, btn, ic } from './ui.js';
import { $, RANK, SCR, esc, fmt, ku, ui } from './utils.js';

const ACH = {
  first: ['یەکەم هەنگاو', 'یەکەم پێشبڕکێت تەواو کرد'],
  win: ['براوە', 'یەکەم بردنەوە'],
  win10: ['قارەمان', '١٠ بردنەوە'],
  star50: ['کۆکەرەوەی ئەستێرە', '٥٠ ئەستێرە'],
  coin500: ['دەوڵەمەند', '٥٠٠ دراو لە گەنجینەدا'],
  fast: ['باڵدار', '٢٦٠ کم/ک'],
  drift: ['شای خلیسکان', '٢٠٠٠ خاڵ لە یەک یاریدا'],
  champ: ['پاڵەوان', 'بردنەوەی پاڵەوانێتی'],
  tour: ['خاوەن جام', 'بردنەوەی جامی دەرکردن'],
  surv: ['نەبەز', '٦٠ چرکە مانەوە'],
  clean: ['لێخوڕی پاک', 'بردنەوە بێ پێکدادان'],
  globe: ['گەڕیدە', 'یاری لە ١٠ ڕێگای جیاواز'],
};
function bestTable() {
  const m = {};
  for (const p of D.players)
    for (const [k, b] of Object.entries(p.best)) {
      if (!m[k] || b.t < m[k].t) m[k] = { ...b, n: p.name };
    }
  const r = Object.entries(m);
  return r.length
    ? `<table>${r
        .slice(0, 20)
        .map(([k, b]) => {
          const [i, l] = k.split(':');
          return `<tr><td>${esc(trackOf(i).name)}</td><td>${ku(l)} خول</td><td>${esc(b.n)}</td><td><b>${fmt(b.t)}</b></td></tr>`;
        })
        .join('')}</table>`
    : '<p>دوای یەکەم پێشبڕکێ لێرە دەردەکەوێت.</p>';
}
function showResults() {
  const ord = order(),
    m = G.mode,
    def = G.T.def,
    key = def.id + ':' + (def.sprint ? 1 : G.laps),
    timed = isFinite(G.finish),
    PR = [60, 40, 30, 20, 12, 8, 5, 5],
    PT = [10, 8, 6, 4, 2, 1, 0, 0];
  const res = G.hum.map((c) => {
    const p = D.players.find((q) => q.id === c.pid),
      pl = ord.indexOf(c) + 1,
      rank = G.cars.length > 1,
      win = rank && pl === 1,
      t = c.done || c.est || G.t,
      news = [];
    let pts = rank ? PT[pl - 1] * 10 + Math.round(c.pts) : Math.round(c.pts);
    if (m === 'trial') pts += 50;
    let stars = rank ? (pl === 1 ? 3 : pl <= 3 ? 2 : 1) : 1;
    if (m === 'drift') stars = c.pts > 1500 ? 3 : c.pts > 600 ? 2 : 1;
    if (m === 'surv') stars = G.t > 60 ? 3 : G.t > 30 ? 2 : 1;
    if (m === 'speed') stars = c.ck >= 10 ? 3 : c.ck >= 5 ? 2 : 1;
    if (timed && c.done && p) {
      const b = p.best[key];
      if (!b || c.done < b.t) {
        p.best[key] = { t: +c.done.toFixed(2), lap: +(c.bestLap || c.done).toFixed(2) };
        if (b) {
          news.push('ژمارەی پێوانەیی نوێ!');
        }
        if (m === 'trial') {
          stars = 3;
          if (key && G.gRec.length) IDB.set('ghost:' + def.id + ':' + G.laps, G.gRec);
        }
      } else if (m === 'trial') stars = c.done < b.t * 1.05 ? 2 : 1;
    }
    const coins = c.coins + (rank ? PR[pl - 1] : stars * 12);
    if (p) {
      const s = p.st,
        w0 = s.wins;
      s.races++;
      if (win) {
        s.wins++;
        s.g++;
      } else if (rank && pl === 2) s.s++;
      else if (rank && pl === 3) s.b++;
      s.pts += pts;
      s.stars += c.stars;
      s.topV = Math.max(s.topV, c.top);
      s.drift = Math.max(s.drift, c.drift);
      if (m === 'surv') s.surv = Math.max(s.surv, G.t);
      p.coins += coins;
      if (!p.seen.includes(def.id)) p.seen.push(def.id);
      p.hist.unshift({ m, tr: def.name, pl: rank ? pl : 0, t: +t.toFixed(1) });
      p.hist.length = Math.min(20, p.hist.length);
      const got = (k, v) => {
        if (v && !p.ach.includes(k)) {
          p.ach.push(k);
          news.push('دەستکەوت: ' + ACH[k][0]);
        }
      };
      for (const q of CARS) if (q.wins && w0 < q.wins && s.wins >= q.wins) news.push('ئۆتۆمۆبیلی نوێ کرایەوە: ' + q.name);
      got('first', true);
      got('win', win);
      got('win10', s.wins >= 10);
      got('star50', s.stars >= 50);
      got('coin500', p.coins >= 500);
      got('fast', s.topV >= 260);
      got('drift', c.drift >= 2000);
      got('surv', m === 'surv' && G.t >= 60);
      got('clean', win && !c.hits);
      got('globe', p.seen.length >= 10);
      if (m === 'champ' && D.champ) {
        const ch = D.champ;
        if (c === G.hum[0]) {
          ord.forEach((q, i) => (ch.pts[q.name] = (ch.pts[q.name] || 0) + PT[i]));
          ch.r++;
        }
        if (ch.r >= 5) {
          const top = Object.entries(ch.pts).sort((a, b) => b[1] - a[1]),
            me = top.findIndex((q) => q[0] === c.name);
          if (me < 3) p.troph.unshift('پاڵەوانێتی — پلەی ' + RANK[me]);
          got('champ', me === 0);
        }
      }
      if (m === 'tour' && D.tour) {
        if (win) {
          D.tour.r++;
          if (D.tour.r > 2) {
            p.troph.unshift('جامی دەرکردن — پاڵەوان');
            got('tour', true);
          }
        } else D.tour.lost = true;
      }
    }
    return { c, p, pl, rank, t, pts, stars, coins, news };
  });
  saveD();
  const A = res[0],
    two = res.length > 1;
  const title = two
    ? (res[0].pl < res[1].pl ? A.c.name : res[1].c.name) + ' بردییەوە!'
    : !A.rank
      ? m === 'trial'
        ? 'کاتت: ' + fmt(A.t)
        : m === 'surv'
          ? ku(Math.round(G.t)) + ' چرکە مایتەوە'
          : ku(A.pts) + ' خاڵ'
      : A.pl === 1
        ? 'یەکەم بوویت!'
        : 'پلەی ' + RANK[A.pl - 1];
  const card = (r) =>
    `<div class="rc">${r.rank && r.pl <= 3 ? `<p class="medal m${r.pl}">${ic('trophy')}مەدالیای ${['زێڕین', 'زیوین', 'بڕۆنزی'][r.pl - 1]}</p>` : ''}${two ? avatar(r.p) + `<b>${esc(r.c.name)} — ${RANK[r.pl - 1]}</b>` : ''}<div class="rate">${[0, 1, 2].map((i) => `<span class="${i < r.stars ? 'y' : ''}">${ic('star')}</span>`).join('')}</div><div class="nums">${[
      ['کات', fmt(r.t)],
      ['خێراترین', ku(Math.round(r.c.top))],
      ['ئەستێرە', ku(r.c.stars)],
      ['خاڵ', ku(r.pts)],
      ['دراو', '+' + ku(r.coins)],
      ['باشترین خول', fmt(r.c.bestLap)],
    ]
      .map(([t, v]) => `<div><b>${v}</b><small>${t}</small></div>`)
      .join('')}</div>${r.news.map((n) => `<p class="news">${ic('star')}${n}</p>`).join('')}</div>`;
  const ch = m === 'champ' || m === 'tour';
  $('over').innerHTML =
    `<div class="wide"><h2>${esc(title)}</h2><div class="rs">${res.map(card).join('')}${G.cars.length > 1 && !two ? `<table>${ord.map((c, i) => `<tr class="${c.hum >= 0 ? 'me' : ''}"><td>${medal(i)}</td><td>${esc(c.name)}</td><td>${c.out ? 'دەرچوو' : timed || c.done ? fmt(c.done || c.est) : '—'}</td></tr>`).join('')}</table>` : ''}</div>
   <div class="bb">${ch ? btn('chnext', 'بەردەوامبوون', 'go') : btn('restart', ic('replay') + 'دووبارە', 'go') + btn('nextrace', 'ڕێگای داهاتوو', 'lite')}${btn('replay', ic('play') + 'بینینەوە', 'lite')}${ch ? '' : btn('home', ic('home') + 'لیستی سەرەکی', 'lite')}</div></div>`;
  ui.resHtml = $('over').innerHTML;
  $('hud').hidden = true;
  $('over').hidden = false;
  $('over').querySelector('.go').focus({ preventScroll: true });
}
Object.assign(SCR, {
  trophies: () => {
    const p = player(0),
      rk = [...D.players].sort((a, b) => b.st.pts - a.st.pts);
    return [
      'خەڵات و پلەبەندی',
      `<div class="two"><div><h3>ژووری خەڵاتەکانی ${esc(p.name)}</h3><div class="nums med">${[
        ['g', 'زێڕین', '#ffb800'],
        ['s', 'زیوین', '#a9b4c4'],
        ['b', 'بڕۆنزی', '#c77b3b'],
      ]
        .map(([k, t, c]) => `<div style="color:${c}">${ic('trophy')}<b>${ku(p.st[k])}</b><small>${t}</small></div>`)
        .join('')}</div>
   ${
     p.troph.length
       ? `<ul class="trl">${p.troph
           .slice(0, 8)
           .map((t) => `<li>${ic('cup')}${esc(t)}</li>`)
           .join('')}</ul>`
       : ''
   }<h3>دەستکەوتەکان ${ku(p.ach.length)}/${ku(Object.keys(ACH).length)}</h3><div class="ach">${Object.entries(ACH)
     .map(
       ([k, [t, d]]) =>
         `<div class="${p.ach.includes(k) ? 'on' : ''}">${ic('star')}<span><b>${t}</b><small>${d}</small></span></div>`,
     )
     .join('')}</div></div>
   <div><h3>پلەبەندی یاریزانان</h3><table><tr><th></th><th>ناو</th><th>خاڵ</th><th>بردنەوە</th></tr>${rk.map((q, i) => `<tr class="${q.id === p.id ? 'me' : ''}"><td>${medal(i)}</td><td>${esc(q.name)}</td><td>${ku(q.st.pts)}</td><td>${ku(q.st.wins)}/${ku(q.st.races)}</td></tr>`).join('')}</table>
   <h3>باشترین کاتەکان</h3>${bestTable()}</div></div>`,
    ];
  },
});

export { ACH, showResults };
