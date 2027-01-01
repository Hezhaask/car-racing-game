/**
 * physics.js
 * فیزیا: تاودان، بریک، سوکان، خلیسکان، بازدان، پێکدادان و هەڵگرتنەوەی شتەکان.
 */
import { DS } from './track-path.js';
import { impactFx } from './renderer-3d.js';
import { collide3, damage, driveBody, options, slow } from './vehicle-controller.js';
import { aiDrive } from './ai-opponents.js';
import { sfx } from './audio.js';
import { control } from './controls.js';
import { effects, floatText, pop, shake, sparks } from './effects.js';
import { G, KMH, SEG, hw, rules, seg, world } from './game-state.js';
import { buzz } from './gamepad.js';
import { mode } from './mobile-controls.js';
import { record } from './replay.js';
import { S } from './settings.js';
import { big, toast } from './ui.js';
import { clamp, ku, lerp, mod } from './utils.js';

function update(dt) {
  G.clock += dt;
  if (G.st === 'count') {
    const p = Math.ceil(G.count);
    G.count -= dt;
    const n = Math.ceil(G.count);
    if (n !== p) {
      if (n > 0) {
        big(ku(n));
        sfx('count');
      } else {
        big('بڕۆ!');
        sfx('go');
        G.st = 'race';
        G.t = 0;
        setTimeout(() => {
          if (G.st !== 'count') big('');
        }, 800);
      }
    }
    for (const c of G.hum) {
      const k = control(c.hum);
      c.s += (k.steer - c.s) * Math.min(1, dt * 12);
      if (c.ph) driveBody(c, k, dt, false);
    }
    return;
  }
  if (G.st === 'race') G.t += dt;
  for (const c of G.cars) {
    if (c.ai || (c.done && G.cfg)) {
      c.ph = null; // دوای کۆتایی، ئۆتۆمۆبیلەکە خۆی بەردەوام دەبێت
      aiDrive(c, dt);
    } else (c.ph ? drive3 : drive)(c, control(c.hum), dt);
  }
  if (G.P) collide3();
  else collide(dt);
  for (const c of G.cars) advance(c, dt);
  for (const v of G.views) {
    const c = v.car,
      s = seg(c.d);
    v.sky += ((s.c * c.v) / 11000) * dt * 46;
    v.shake = Math.max(0, v.shake - dt * 2);
    if (!G.P) effects(v, dt);
  }
  if (G.cfg) {
    if (G.st === 'race') rules(dt);
    record(dt);
  }
}
/** لێخوڕین لە جیهانی 3D: یاسای نایترۆ، خێراکەر و خلیسکان، پاشان فیزیای ڕاستەقینە */
function drive3(c, k, dt) {
  const ok = G.st === 'race' && !c.done && !c.out,
    auto = G.mode === 'drift' && (S.kids || mode !== 'keys') && Math.abs(c.s) > 0.8;
  c.s += ((ok ? k.steer : 0) - c.s) * Math.min(1, dt * (k.analog ? 14 : 6.5));
  c.brakeOn = ok && k.brake > 0.1;
  const use = ok && k.nitro && c.nitro > 0.02 && !c.ph.air;
  if (use && !c.nOn) sfx('nitro');
  c.nOn = use ? 1 : 0;
  if (use) c.nitro = Math.max(0, c.nitro - dt * 0.24);
  c.boost = Math.max(0, c.boost - dt);
  c.oil = Math.max(0, c.oil - dt);
  c.shield = Math.max(0, c.shield - dt);
  c.hitT -= dt;
  if (auto && !k.drift) k.drift = true;
  const mu = options.mu;
  if (c.oil > 0) options.mu *= 0.4;
  driveBody(c, k, dt, ok);
  options.mu = mu;
  if (Math.abs(c.dr) > 0.3 && Math.abs(c.x) < 1.1) {
    c.drift += (c.v / c.st.max) * Math.abs(c.dr) * dt * 62;
    c.nitro = Math.min(1, c.nitro + dt * 0.11);
  }
}
function move(c, steer, dt, assist) {
  // جووڵەی لا، پێچ و فڕین
  const pct = c.v / 11000,
    s = seg(c.d),
    grip = world.grip * c.st.grip * (c.oil > 0 ? 0.3 : 1);
  const air = c.h > 0,
    dx =
      steer *
      1.95 *
      Math.min(1, pct * 1.7) *
      dt *
      (air ? 0.35 : 1) *
      (1 + Math.abs(c.dr) * 0.45) *
      lerp(0.72, 1.08, clamp(grip, 0, 1.1));
  c.x += dx / G.T.width;
  if (!air)
    c.x -= (s.c * pct * pct * dt * (assist ? 0.1 : 0.2) * (c.dr ? 0.55 : 1) * lerp(1.9, 0.9, clamp(grip, 0, 1.1))) / G.T.width;
  c.x = clamp(c.x, -1.65, 1.65);
  if (air || c.vh > 0) {
    c.h += c.vh * dt;
    c.vh -= 9500 * dt;
    if (c.h <= 0) {
      c.h = 0;
      c.vh = 0;
      if (c.hum >= 0) {
        shake(c, 0.5);
        sfx('land');
        buzz(30);
      }
    }
  }
}
function drive(c, k, dt) {
  if (c.out) {
    c.v = Math.max(0, c.v - 6000 * dt);
    c.s *= 0.9;
    return;
  }
  const st = c.st,
    ok = G.st === 'race' && !c.done;
  c.s += ((ok ? k.steer : 0) - c.s) * Math.min(1, dt * (k.analog ? 14 : 8));
  const hurt = dmgOn() ? 1 - (Math.max(0, c.dmg - 40) / 60) * 0.3 : 1,
    wet = world.grip,
    top0 = st.max * hurt;
  c.brakeOn = ok && k.brake > 0.1;
  const pct = c.v / st.max;
  if (c.h <= 0) {
    if (c.brakeOn) c.v -= st.max * st.brk * 1.05 * k.brake * lerp(0.7, 1, wet) * dt;
    else if (ok && k.gas > 0.05) c.v += st.max * st.acc * (pct < 0.5 ? 1.25 : 0.8) * k.gas * lerp(0.8, 1, wet) * dt;
    else c.v -= st.max * 0.2 * dt;
  }
  // خلیسکان
  const wantDrift =
    ok &&
    c.h <= 0 &&
    pct > 0.35 &&
    Math.abs(c.s) > 0.3 &&
    (k.drift || (G.mode === 'drift' && (S.kids || mode !== 'keys') && Math.abs(c.s) > 0.8));
  c.dr = lerp(c.dr, wantDrift ? Math.sign(c.s) : 0, Math.min(1, dt * (wantDrift ? 6 : 5)));
  if (Math.abs(c.dr) < 0.02) c.dr = 0;
  if (Math.abs(c.dr) > 0.4 && Math.abs(c.x) < 1.1) {
    const g = pct * Math.abs(c.dr) * Math.abs(c.s) * dt * 60;
    c.drift += g;
    c.nitro = Math.min(1, c.nitro + dt * 0.11);
    c.v -= st.max * 0.05 * dt;
  }
  // نایترۆ و خێراکەر
  const use = ok && k.nitro && c.nitro > 0.02 && c.h <= 0;
  if (use && !c.nOn) sfx('nitro');
  c.nOn = use ? 1 : 0;
  if (use) c.nitro = Math.max(0, c.nitro - dt * 0.32);
  c.boost = Math.max(0, c.boost - dt);
  c.oil = Math.max(0, c.oil - dt);
  c.shield = Math.max(0, c.shield - dt);
  c.hitT -= dt;
  const fast = use || c.boost > 0,
    top = top0 * (fast ? 1.29 : 1);
  if (fast) c.v += st.max * 0.85 * dt;
  if (Math.abs(c.x) > 1.06 && c.h <= 0 && c.v > st.max * (c.type === 'off' ? 0.6 : 0.38)) {
    c.v -= st.max * 0.9 * dt;
    shake(c, 0.35);
  }
  if (c.v > top) c.v = Math.max(top, c.v - st.max * 0.7 * dt);
  c.v = Math.max(0, c.v);
  move(c, c.s, dt, S.kids);
}
const dmgOn = () => S.dmg && !S.kids;
function hurt(c, n, why) {
  if (c.shield > 0) {
    c.shield = Math.max(0, c.shield - 1.5);
    sfx('shield');
    return false;
  }
  if (c.hitT > 0) return true;
  c.hitT = 0.45;
  c.hits++;
  if (c.ph) damage(c, 'f', n);
  else c.dmg = clamp(c.dmg + n, 0, 100);
  if (G.mode === 'surv' && c.hum === 0) G.energy -= n * 0.9;
  if (c.hum >= 0) {
    shake(c, 1);
    sfx(why || 'crash');
    buzz(80, c.hum);
    sparks(c);
  }
  return true;
}
function collide(dt) {
  const w = hw() * 2 * 0.94,
    cs = G.cars;
  for (let i = 0; i < cs.length; i++)
    for (let j = i + 1; j < cs.length; j++) {
      let a = cs[i],
        b = cs[j];
      if (a.hum < 0 && b.hum < 0) continue;
      if (a.out || b.out || a.h > 300 || b.h > 300) continue;
      if (a.d < b.d) [a, b] = [b, a];
      const g = a.d - b.d,
        dx = a.x - b.x;
      if (g > 430 || Math.abs(dx) > w) continue;
      if (g > 190 && b.v > a.v) {
        const rel = (b.v - a.v) / 11000;
        b.v = a.v * 0.86;
        a.v += rel * 1400;
        b.d = a.d - 430;
        hurt(b, 6 + rel * 40);
        if (a.hum >= 0) hurt(a, 4 + rel * 20);
      }
      const p = (dx >= 0 ? 1 : -1) * (w - Math.abs(dx)) * Math.min(1, dt * 7);
      a.x = clamp(a.x + p * 0.5, -1.5, 1.5);
      b.x = clamp(b.x - p * 0.5, -1.5, 1.5);
      if (g < 190 && Math.abs(dx) < w * 0.7) {
        if (a.hum >= 0) hurt(a, 3, 'bump');
        if (b.hum >= 0) hurt(b, 3, 'bump');
      }
    }
}
function advance(c, dt) {
  const z1 = c.ph ? c.dNext : c.d + c.v * dt * (G.P ? DS : 1),
    k0 = Math.floor(c.d / SEG),
    k1 = Math.floor(z1 / SEG),
    T = G.T,
    human = c.hum >= 0;
  if ((G.cfg && G.st === 'race') || G.mode === 'demo')
    for (let k = k0; k <= k1; k++) {
      const q = T.segs[mod(k, T.N)];
      if (c.h < 500 && q.it.length && human)
        for (const it of q.it)
          if (!(it.t > G.clock) && Math.abs(it.x - c.x) < hw() + 0.13) {
            it.t = G.clock + 7;
            grab(c, it.k);
          }
      if (k === k0) continue;
      if (q.boost != null && c.h <= 0 && Math.abs(q.boost - c.x) < 0.34 && c.boost < 0.7) {
        c.boost = 1.25;
        if (human) {
          sfx('boost');
          buzz(40, c.hum);
        }
      }
      if (q.ramp != null && !c.ph && q.ri === 4 && c.h <= 0 && Math.abs(q.ramp - c.x) < 0.42 && c.v > 3000) {
        c.vh = 1500 + c.v * 0.19;
        c.h = 1;
        if (human) sfx('jump');
      }
      const o = q.ob;
      if (o && !(o.t > G.clock) && c.h < 160 && Math.abs(o.x - c.x) < hw() + 0.09 && G.mode !== 'demo') {
        o.t = G.clock + 8;
        if (o.oil) {
          c.oil = 1.3;
          if (human) {
            sfx('skid1');
            shake(c, 0.3);
          }
        } else {
          if (hurt(c, o.k === 'cone' ? 4 : o.k === 'hay' ? 8 : 13)) slow(c, o.k === 'cone' ? 0.9 : c.ph ? 0.68 : 0.5);
          if (c.ph) impactFx(c, 'f', 3, 0);
          else if (human) pop(c, o.k);
        }
      }
    }
  c.d = z1;
  if (human) {
    c.top = Math.max(c.top, c.v * KMH);
    const lap = Math.floor(c.d / T.L);
    if (lap > c.lap && G.st === 'race') {
      c.lap = lap;
      const lt = G.t - c.lapT;
      c.lapT = G.t;
      if (c.bestLap == null || lt < c.bestLap) c.bestLap = lt;
      if (G.laps > 1 && lap < G.laps) {
        toast(`${c.name}: خولی ${ku(lap + 1)}${lap + 1 === G.laps ? ' — دوا خول!' : ''}`, 1800);
        sfx('lap');
      }
    }
  } else c.lap = Math.floor(c.d / T.L);
  if (G.cfg && !c.done && !c.out && c.d >= G.finish && G.st === 'race') {
    c.done = G.t;
    if (human) sfx('lap');
  }
}
function grab(c, k) {
  const v = G.views[c.hum];
  const pl = (t) => v && floatText(v, t);
  if (k === 'star') {
    c.stars++;
    c.pts += 10;
    sfx('star');
  } else if (k === 'coin') {
    c.coins += 5;
    sfx('coin');
  } else if (k === 'nitro') {
    c.nitro = Math.min(1, c.nitro + 0.5);
    sfx('pow');
    pl('نایترۆ');
  } else if (k === 'shield') {
    c.shield = 8;
    sfx('pow');
    pl('قەڵغان');
  } else if (k === 'repair') {
    c.dmg = Math.max(0, c.dmg - 45);
    if (c.ph) for (const z in c.ph.dz) c.ph.dz[z] = Math.max(0, c.ph.dz[z] - 45);
    if (G.mode === 'surv') G.energy = Math.min(100, G.energy + 22);
    sfx('repair');
    pl('چاککردنەوە');
  } else {
    c.pts += 100;
    c.coins += 10;
    sfx('bonus');
    pl('+' + ku(100));
  }
  if (G.mode === 'surv' && (k === 'star' || k === 'coin')) G.energy = Math.min(100, G.energy + 1.5);
  buzz(12, c.hum);
}

export { dmgOn, update };
