/**
 * quran.js
 * تەسجیلی ئۆتۆمۆبیل: جوزئی عەم (سوورەتی ٧٨ بۆ ١١٤) بە دەنگی سێ قورئانخوێن، یان دەنگی ئۆتۆمۆبیل، یان بێدەنگ.
 * کاتێک قورئان لێدەدرێت هەموو دەنگەکانی تری یارییەکە دەکوژێنەوە.
 * سەرچاوە: mp3quran.net (پێویستی بە ئینتەرنێت هەیە).
 */
import { vol } from './audio.js';
import { G } from './game-state.js';
import { S } from './settings.js';
import { LS, saveS } from './storage.js';
import { toast } from './ui.js';
import { A, clamp } from './utils.js';

const RECITERS = {
  ghamdi: ['سعد الغامدي', 'https://server7.mp3quran.net/s_gmd/'],
  maher: ['ماهر المعيقلي', 'https://server12.mp3quran.net/maher/'],
  sudais: ['عبد الرحمن السديس', 'https://server11.mp3quran.net/sds/'],
};
const SOUNDS = [...Object.keys(RECITERS), 'car', 'off'];
const FIRST = 78;
const SURAHS =
  'النبأ النازعات عبس التكوير الانفطار المطففين الانشقاق البروج الطارق الأعلى الغاشية الفجر البلد الشمس الليل الضحى الشرح التين العلق القدر البينة الزلزلة العاديات القارعة التكاثر العصر الهمزة الفيل قريش الماعون الكوثر الكافرون النصر المسد الإخلاص الفلق الناس'.split(
    ' ',
  );
const LAST = FIRST + SURAHS.length - 1;
const surahName = (n) => 'سورة ' + SURAHS[n - FIRST];
const soundLabel = (k = S.sound) => RECITERS[k]?.[0] || (k === 'off' ? 'بێدەنگ' : 'دەنگی ئۆتۆمۆبیل');

const el = new Audio();
el.preload = 'none';
const q = { surah: FIRST, at: 0, src: '', wait: false, retry: 0 };
let on = false;
function initQuran() {
  const p = LS.get('carrace.quran', {});
  q.surah = clamp(Math.round(+p.s) || FIRST, FIRST, LAST);
  q.at = +p.t > 0 ? +p.t : 0;
}
const remember = () => LS.set('carrace.quran', { s: q.surah, t: Math.floor(q.at) });
/** ئایا ئێستا دەبێت قورئان لێ بدرێت؟ */
const quranOn = () => !!RECITERS[S.sound] && ['count', 'race', 'over', 'over2'].includes(G.st);

function load() {
  const url = RECITERS[S.sound][1] + String(q.surah).padStart(3, '0') + '.mp3';
  if (q.src === url) return;
  q.src = url;
  const at = q.at;
  el.src = url;
  if (at > 0) el.addEventListener('loadedmetadata', () => at < el.duration - 2 && (el.currentTime = at), { once: true });
}
/** هەموو فرەیمێک لە game-engine.js بانگ دەکرێت */
function quranTick(now) {
  const want = quranOn();
  if (want !== on) {
    on = want;
    vol();
    if (!want) {
      el.pause();
      remember();
    }
  }
  if (!want) return;
  el.volume = clamp(S.qvol, 0, 1);
  load();
  if (el.paused && !el.ended && !q.wait && now > q.retry) {
    q.wait = true;
    el.play()
      .catch((e) => {
        if (e.name === 'AbortError') return;
        q.retry = performance.now() + 8000;
        toast(
          e.name === 'NotAllowedError'
            ? 'بۆ بیستنی قورئان یەک جار پەنجە لە شاشەکە بدە'
            : 'دەنگی قورئان نەکرایەوە؛ ئینتەرنێتەکە بپشکنە',
          4000,
        );
      })
      .finally(() => (q.wait = false));
  }
}
el.addEventListener('timeupdate', () => {
  if (el.paused || !el.currentTime) return;
  const save = Math.floor(el.currentTime / 5) !== Math.floor(q.at / 5);
  q.at = el.currentTime;
  if (save) remember();
});
el.addEventListener('ended', () => setSurah(q.surah + 1));
// هەر دەست لێدانێک ڕێگە بە دەنگ دەدات، بۆیە چاوەڕوانی هەڵدەوەشێتەوە
for (const t of ['pointerup', 'keydown']) addEventListener(t, () => (q.retry = 0), true);

function setSurah(n) {
  q.surah = n > LAST ? FIRST : n < FIRST ? LAST : n;
  q.at = 0;
  q.retry = 0;
  remember();
  if (RECITERS[S.sound]) toast(`${soundLabel()} — ${surahName(q.surah)}`, 2600);
}
function setSound(k) {
  if (!SOUNDS.includes(k)) return;
  S.sound = k;
  saveS();
  // هەمان سوورەت لە سەرەتاوە، چونکە کاتی ئایەتەکان لە قورئانخوێنێکەوە بۆ یەکێکی تر جیاوازە
  if (RECITERS[k]) q.at = 0;
  el.pause();
  q.src = '';
  q.retry = 0;
  vol();
  toast(RECITERS[k] ? `${soundLabel()} — ${surahName(q.surah)}` : soundLabel(), 2600);
}
const nextSound = () => setSound(SOUNDS[(SOUNDS.indexOf(S.sound) + 1) % SOUNDS.length]);

Object.assign(A, {
  surah: (a) => setSurah(q.surah + (+a || 1)),
});

export { FIRST, LAST, RECITERS, SOUNDS, initQuran, nextSound, q, quranOn, quranTick, setSound, setSurah, soundLabel, surahName };
