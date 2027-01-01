# AGENTS.md: guide for AI assistants

This file tells an AI assistant how the game works, how to change it safely and how to drive it from a browser.
Human documentation (Kurdish) is in `README.md`.

- **Game:** پێشبڕکێی ئۆتۆمۆبیل, a 3D car racing game for children and teens
- **Live:** https://hezhaask.github.io/car-racing-game/ (GitHub Pages, branch `main`, folder `/`)
- **Stack:** HTML, CSS, vanilla JavaScript (ES modules), Three.js 0.170.0 (local file, WebGL2), Canvas 2D fallback, Web Audio. No framework, no build step, no backend, no npm install.
- **Main devices:** Smart Board with a PS4-style gamepad, phones (tilt to steer), desktop

## 1. Rules

1. Reply to the owner in **Kurdish Sorani** unless he writes in another language.
2. All text in the UI is Kurdish Sorani, right to left. Show numbers with `ku(n)` (٠١٢٣). Surah and reciter names stay in Arabic.
3. Do not remove or change a working feature unless asked. Do not restructure the project.
4. Every button must do something real. No placeholders.
5. Give complete files or exact edits, never "the rest stays the same".
6. Do not add a framework, bundler or server.
7. Escape every user-entered string with `esc()` and every colour with `hex()` before it goes into HTML.
8. Say plainly what you tested and what you could not test (real gamepad, tilt sensor, Smart Board).
9. **After every change, raise `VERSION` in both `js/utils.js` and `service-worker.js`.** If you add a file, also add it to `FILES` in `service-worker.js`, or offline mode breaks.

## 2. Run and check

```bash
python3 -m http.server 8000     # then open http://localhost:8000
```

Opening `index.html` by double click does not work: modules and JSON need a server.

```bash
for f in js/*.js; do node --input-type=module --check < "$f" || echo "BAD $f"; done
npx prettier --print-width 130 --single-quote --write js css service-worker.js
```

There is no test suite in the repository. Check by hand at 800×360 (phone), 390×780 (portrait phone, the stage rotates itself), 1280×720 and 1920×1080. The browser console must stay free of errors.

## 3. Files

| File | Responsibility |
|---|---|
| `js/main.js` | Boot: load JSON, open storage, start the loop, register the service worker |
| `libs/three/three.module.min.js` | Three.js 0.170.0, pinned. Never load it from a CDN: offline mode needs it. |
| `js/renderer-3d.js` | `init3D()`, `setupWorld()`, `render3()`, cameras, lights, particles, garage and editor views, context loss |
| `js/scenery-3d.js`, `js/car-3d.js`, `js/mesh-tools.js` | Procedural world, cars and mesh helpers |
| `js/track-path.js` | `makePath(T)`: centre line, terrain, `at(d, x)`, corner speeds. Unit constants `KV`, `DS` |
| `js/vehicle-physics.js` | Four-wheel vehicle dynamics at 240 Hz |
| `js/vehicle-controller.js` | Connects input, track, weather grip, walls, collisions, damage and wear to the physics |
| `js/car-paint.js`, `css/game-3d.css` | 2D car drawing for the fallback; dark theme |
| `js/utils.js` | Shared helpers and the registries `SCR`, `A`, `ui`, `fields`. Imports nothing. |
| `js/game-engine.js` | `frame()` loop, stage size and rotation, 3D or 2D choice, 2D road rendering |
| `js/game-state.js` | `G`, `MODES`, `startRace()`, `rules()` per mode, `finish()`, ranking |
| `js/physics.js` | `update(dt)`, driving, drift, jumps, collisions, pickups |
| `js/ai-opponents.js` | Computer drivers |
| `js/controls.js` | Keyboard, touch and `control(i)`, which merges all inputs for player `i` |
| `js/gamepad.js` | Gamepad detection, button maps, remapping, `inputInfo()` diagnostics |
| `js/mobile-controls.js` | Tilt steering and choosing the control mode |
| `js/multiplayer.js` | Player profiles, two-player slots |
| `js/tracks.js` | Track generation, scenery sprites, backdrops, minimap |
| `js/track-editor.js` | Track and city editor, import and export |
| `js/cars.js`, `js/garage.js` | Car stats and drawing; garage and upgrades |
| `js/audio.js` | Synthesised sounds, engine, background music |
| `js/quran.js` | Juz Amma recitation, sound switching |
| `js/effects.js` | Particles and weather |
| `js/championship.js`, `js/leaderboard.js` | Championship and cup; results, achievements, records |
| `js/replay.js` | Recording and playback |
| `js/settings.js`, `js/storage.js` | Settings `S` and dashboard; player data `D`, IndexedDB, backup |
| `js/ui.js` | Screens, dialogs, in-race HUD, icons, `launch()` |
| `data/*.json` | Cars, environments, tracks, default settings, AI levels |
| `css/themes.css` | Colours. `style.css` layout in `em`, `responsive.css`, `animations.css` |

## 4. How it works

**Loop:** `frame()` → `pollPads()` → `update(dt)` → `renderAll()` → `hud()` → `engineSound()` and `quranTick()`.

**States, `G.st`:** `menu`, `count` (3-2-1), `race`, `pause`, `over` (finished, still rolling), `replay`, `over2` (results after a replay).

**Main objects**

- `G`: current race. `G.mode`, `G.cars` (all), `G.hum` (human cars, 1 or 2), `G.views` (one per split-screen half), `G.T` (built track), `G.t` (race seconds), `G.finish`, `G.left` (countdown in timed modes), `G.energy` (survival).
- Car: `d` distance travelled, `x` sideways position (−1 to 1 is the road), `v` speed, `s` steering (−1 to 1), `dr` drift, `h` height, `nitro` 0 to 1, `dmg` 0 to 100, `stars`, `coins`, `pts`, `done` finish time, `out` eliminated, `hum` player index or −1, `ai` driver data or null.
- `S`: settings. Save with `saveS()`. `D`: players, tracks, championship. Save with `saveD()`.

**Units:** one segment is 200 units; km/h = `v * KMH`. Positive `x` and `s` mean right.

**On-screen buttons**

- Sized with `--bz` (set in `layout()` from `S.btnSize`, capped on large screens) and see-through with `--bo` (`S.btnOp`).
- `away[i]` in `controls.js` is true while player `i` uses a gamepad or keyboard; `hud()` then hides that player's buttons if `S.autohide`. Any tap shows them again.

**3D and 2D**

- Rules, laps, AI and saves use track coordinates (`d`, `x`, `v`). The 3D layer converts: one segment is 2 m, `v * KV` is m/s.
- `G.P` is the 3D path of the current race. `G.P === null` means the old 2D renderer and arcade physics: no WebGL2, or `S.r3d` is off. Every gameplay change must work in both.
- Human cars have a physics body in `c.ph`; its result is written back to `d`, `x`, `v`. Computer cars follow the road line with speed limits from `G.P.vmax`.
- `S.assist`: `auto`, `easy`, `normal`, `sim`. Kids mode adds steering help. `S.manual` turns on the manual gearbox.
- Saved damage per car is in the player's `wear`. Repair it with the garage action `fix`.
- Reuse geometries and materials. `setupWorld()` disposes of the old world; anything made per race must be disposed of there. `RaceGame.info3()` shows counts, which must not grow from race to race.
- Cars with `wins` in `data/cars.json` unlock after that many first places.

**Screens and buttons**

- `SCR.name = (arg) => [title, bodyHtml, footerHtml]` defines a screen; open it with `go('name', arg)`.
- `A.name = (arg, button) => {}` defines an action; a button runs it with `data-act="name" data-arg="value"`. Use the helper `btn(act, text, cssClass, arg)`.
- Each file registers its own with `Object.assign(SCR, {...})` and `Object.assign(A, {...})`.

**Traps**

- Modules import each other in cycles. At the top level of a file, use only imports from `utils.js`, `track-path.js` and `mesh-tools.js`. Inside `A` or `SCR`, wrap imported arrow functions: `cam: () => nextCam()`, not `cam: nextCam`.
- `S` and `D` are constant objects. Replace their content with `replaceSettings()` and `setData()`, never by assignment.
- Never read only `navigator.getGamepads()[0]`. Smart Boards can list another device first. Use `pads()` or `activePads()`.
- Some Android boards may send the gamepad as key events with an empty `e.code`. Always use `codeOf(e)`.
- Tilt needs HTTPS, and on iPhone also a permission request from a tap.

## 5. Common changes

**Add a car:** one line in `data/cars.json`. `type` is `sport`, `super`, `classic`, `rally`, `racing` or `off`; `sp` speed, `ac` acceleration, `ha` handling, `br` brakes, 50 to 100.

```json
{"id":"nuwe","name":"نوێ","type":"sport","sp":80,"ac":80,"ha":80,"br":80}
```

Optional: `drv` (`fwd`, `rwd`, `awd`), `body` (special model in `car-3d.js`), `wins` (first places needed to unlock).

**Add a track:** one line in `tracks` in `data/tracks.json`. `env` is a key of `environments`. A different `seed` gives a different shape.

```json
{"id":"koya","name":"کۆیە","env":"erbil","len":1700,"curves":14,"curv":1,"hills":0.6,"width":1,"seed":501,"obst":0.2,"ramps":2,"items":1,"start":0,"sprint":false,"fin":100}
```

`len` 500 to 3000 segments, `curves` 1 to 30, `curv` 0.2 to 1.7, `hills` 0 to 2, `width` 0.75 to 1.4, `obst` 0 to 1, `ramps` 0 to 8, `items` 0 to 2. With `sprint: true` the race ends at `fin` percent of the track.

**Add a city:** an entry in `environments`: `back` (`hills`, `peaks`, `city`, `citadel`, `sea`, `dunes`, `factory`), colours `g` ground, `r` road, `k` kerb, `sky`, `far`, `near`, plus `decor` (names from `SPR` in `tracks.js`), `time` and `weather`.

**Add a game mode:** entry in `MODES`, rules in `rules()` and setup in `startRace()` (`game-state.js`), scoring in `showResults()` (`leaderboard.js`).

**Change difficulty:** `levels` in `data/settings.json`: name, AI speed factor, reaction time, mistake rate.

**Add a reciter:** entry in `RECITERS` in `quran.js`: name and base URL. Files are `078.mp3` to `114.mp3`. Confirm the URL really belongs to that reciter; never guess it. While recitation plays, all other game sound stays off. Keep it that way.

**Change gamepad buttons:** `STD` (standard mapping), `RAW_PS` (PS4 without mapping), `OLD` (simple joystick) in `gamepad.js`. Keep `README.md` in step.

## 6. Controls

| Action | Gamepad | Keyboard, one player |
|---|---|---|
| Steer | Left stick, D-pad left and right | ← → or A D |
| Gas | R2 or ✕ | ↑ or W |
| Brake | L2 or ○ | ↓, S or Space |
| Nitro | □ | Shift or N |
| Drift | R1 or L1 | C or Ctrl |
| Camera | △ | V |
| Change sound | SHARE or D-pad up | M |
| Next surah | D-pad down | B |
| Pause | OPTIONS | P or Esc |
| Gear up, down (manual) | Right stick | X, Z |
| Back to the road | Pause menu | T |
| Restart, full screen | none | R, F |

In menus: stick, D-pad or arrows move, ✕ or Enter selects, ○ or Esc goes back.

## 7. Driving the game from a browser

`window.RaceGame` is for developers and agents: `G` state, `S()` settings, `D()` data, `A` actions, `ui`, `RP` replay.

```js
// Start a race on a chosen track and mode
const u = await import('./js/ui.js');
u.sel.mode = 'single'; // single two duel trial champ knock surv speed drift free tour random
u.sel.track = 'erbil'; // an id from data/tracks.json
u.launch(); // champ and tour start from their own screens: RaceGame.A.go('champ')

// Press and release a control
const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
key('keydown', 'ArrowUp');
key('keyup', 'ArrowUp');

// Read the state
const c = RaceGame.G.hum[0];
({ state: RaceGame.G.st, time: RaceGame.G.t, x: c.x, speed: c.v, lap: c.lap, stars: c.stars, done: c.done });

// Navigate
RaceGame.A.go('garage'); // modes tracks players garage champ tour trophies editor settings
RaceGame.A.pause();
RaceGame.A.resume();
RaceGame.A.home();
```

To drive well: steer so that `x` stays near 0, and brake a little in sharp bends. On a page with input problems, `(await import('./js/gamepad.js')).inputInfo()` returns one line with the version, every detected gamepad and the last key.

`A.wipe`, `A.restore`, `A.delp` and `A.eddel` lead to deleting or replacing the player's data. Never confirm them without the owner's clear request.

## 8. Before you finish

- [ ] The 2D fallback still runs one race (`RaceGame.S().r3d = false`)
- [ ] No console errors; menus and one full race work
- [ ] Touch, keyboard and gamepad still work, with one and two players
- [ ] Text is correct Sorani and nothing overflows on a phone
- [ ] `VERSION` raised in both files, new files listed in `service-worker.js`
- [ ] `README.md` and this file still match the code
- [ ] The owner knows what changed, what was tested and what he should try himself
