/**
 * championship.js
 * پاڵەوانێتی و جامی دەرکردن.
 */
import { AINAMES } from './ai-opponents.js';
import { G } from './game-state.js';
import { LEVELS, S } from './settings.js';
import { D, player, saveD } from './storage.js';
import { TRACKS, thumb, trackOf } from './tracks.js';
import { ask, baseCfg, begin, btn, draw, go, home, ic, toast } from './ui.js';
import { A, SCR, esc, ku } from './utils.js';

const medal = (i) =>
  i < 3 ? `<span class="md" style="color:${['#ffb800', '#a9b4c4', '#c77b3b'][i]}">${ic('trophy')}</span>` : ku(i + 1);
Object.assign(SCR, {
  champ: () => {
    const c = D.champ;
    if (!c)
      return [
        'پاڵەوانێتی',
        `<div class="intro">${ic('trophy')}<h3>٥ پێشبڕکێ، یەک پاڵەوان</h3><p>لە هەر پێشبڕکێیەکدا بەپێی پلەکەت خاڵ وەردەگریت: ١٠، ٨، ٦، ٤، ٢، ١. کێ زۆرترین خاڵی هەبێت مەدالیای زێڕین دەباتەوە.</p></div>`,
        btn('champ0', 'بە دوو یاریزان', 'lite', '2') + btn('champ0', 'دەستپێکردنی پاڵەوانێتی', 'go', '1'),
      ];
    const end = c.r >= c.tracks.length,
      tb = Object.entries(c.pts).sort((a, b) => b[1] - a[1]);
    return [
      'پاڵەوانێتی',
      `<div class="two"><div><h3>${end ? 'ئەنجامی کۆتایی' : 'خشتەی خاڵەکان'}</h3><table>${tb.map(([n, v], i) => `<tr class="${c.hum.includes(n) ? 'me' : ''}"><td>${medal(i)}</td><td>${esc(n)}</td><td><b>${ku(v)}</b></td></tr>`).join('')}</table></div><div><h3>پێشبڕکێکان</h3><ol class="sched">${c.tracks.map((t, i) => `<li class="${i < c.r ? 'done' : i === c.r ? 'now' : ''}">${thumb(trackOf(t))}${esc(trackOf(t).name)}</li>`).join('')}</ol></div></div>`,
      btn('champx', end ? 'تەواو' : 'هەڵوەشاندنەوە', 'lite') +
        (end ? '' : btn('champgo', `پێشبڕکێی ${ku(c.r + 1)} لە ${ku(5)}`, 'go')),
    ];
  },
  tour: () => {
    const c = D.tour,
      N = ['چارەکەکۆتایی', 'نیوەکۆتایی', 'کۆتایی'];
    if (!c)
      return [
        'جامی دەرکردن',
        `<div class="intro">${ic('cup')}<h3>٨ یاریزان، ٣ قۆناغ</h3><p>هەر قۆناغێک یەک بەرامبەر یەکە. ئەگەر بیبەیتەوە بەرەو پێش دەچیت و ڕکابەرەکەت بەهێزتر دەبێت؛ ئەگەر بیدۆڕێنیت جامەکە تەواو دەبێت.</p></div>`,
        btn('tour0', 'دەستپێکردنی جام', 'go'),
      ];
    const end = c.lost || c.r > 2;
    return [
      'جامی دەرکردن',
      `<div class="brk">${N.map((t, i) => `<div class="${i === c.r && !end ? 'now' : i < c.r ? 'won' : c.lost && i === c.r ? 'lost' : ''}"><small>${t}</small><b>${esc(player(0).name)}</b><em>VS</em><b>${esc(c.names[i])}</b><span>${i < c.r ? 'بردتەوە' : c.lost && i === c.r ? 'دۆڕاندت' : i === c.r ? 'ئێستا' : 'چاوەڕوان'}</span></div>`).join('')}</div>${end && !c.lost ? '<p class="won-t">پیرۆزە! جامەکەت بردەوە.</p>' : ''}`,
      btn('tourx', end ? 'تەواو' : 'هەڵوەشاندنەوە', 'lite') + (end ? '' : btn('tourgo', 'دەستپێکردنی ' + N[c.r], 'go')),
    ];
  },
});
Object.assign(A, {
  champ0: (a) => {
    const two = a === '2',
      hum = (two ? [player(0), player(1)] : [player(0)]).map((p) => p.name);
    if (two && hum[0] === hum[1]) return toast('ناوی دوو یاریزانەکە دەبێت جیاواز بێت');
    const ts = [...TRACKS]
      .sort(() => Math.random() - 0.5)
      .slice(0, 4)
      .map((t) => t.id);
    ts.push('stadium');
    D.champ = {
      tracks: [...new Set(ts)],
      r: 0,
      two,
      hum,
      pts: Object.fromEntries([...hum, ...AINAMES.slice(0, 5 - (two ? 1 : 0))].map((n) => [n, 0])),
    };
    while (D.champ.tracks.length < 5) D.champ.tracks.splice(0, 0, 'erbil');
    saveD();
    draw();
  },
  champgo: () => {
    const c = D.champ;
    begin(baseCfg('champ', { track: trackOf(c.tracks[c.r]), two: c.two, ai: c.two ? 4 : 5, weather: 'track', time: 'track' }));
  },
  champx: () => {
    const f = () => {
      D.champ = null;
      saveD();
      draw();
    };
    D.champ.r >= 5 ? f() : ask('هەڵوەشاندنەوە', 'خاڵەکانی ئەم پاڵەوانێتییە دەسڕێنەوە.', f);
  },
  tour0: () => {
    D.tour = {
      r: 0,
      lost: false,
      names: [...AINAMES].sort(() => Math.random() - 0.5).slice(0, 3),
      tracks: [...TRACKS]
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((t) => t.id),
    };
    saveD();
    draw();
  },
  tourgo: () => {
    const c = D.tour,
      L = Object.keys(LEVELS),
      l = Math.min(3, L.indexOf(S.level) + Math.max(0, c.r - (S.kids ? 1 : 0)));
    begin(
      baseCfg('tour', { track: trackOf(c.tracks[c.r]), names: [c.names[c.r]], level: L[l], weather: 'track', time: 'track' }),
    );
  },
  tourx: () => {
    D.tour = null;
    saveD();
    draw();
  },
  chnext: () => {
    const m = G.mode;
    home();
    go(m);
  },
});

export { medal };
