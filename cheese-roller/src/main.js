import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { Level, newPlayer, step, jump, steer, canJump, KINGDOM, comeBack, clamp, lerp, R, FINISH, FORK_LEN, START_SPEED, chargeTime, speedAt, forkPoint, flyPoint } from './logic.js';
import { build } from './parts.js';
import { World, makeMaterials } from './world.js';
import { Character } from './character.js';
import { Particles } from './particles.js';
import { Sky } from './sky.js';
import { Weather, israelTime } from './weather.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { Trail } from './trail.js';
import { Shop, WEDGE } from './shop.js';
import { Vision, SKY } from './vision.js';
import { POWERS } from './powers.js';
import { Picker } from './picker.js';
import { Book } from './lore.js';
import { Online } from './online.js';
import { BRIE, Brie, LEAD, Line, Rival, pickRun } from './race.js';
import { Sheets, clock } from './sheets.js';
import { LANDS } from './lands.js';
import { Kingdom } from './kingdom.js';
import { Juice, calm } from './juice.js';
import { SHOTS } from './den.js';
import { Mountain } from './mountain.js';
import { challenge, timeLeft } from './daily.js';
import { thumbnail } from './thumbs.js';

let online = null;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`cheeseRoller.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { online?.touched(); try { localStorage.setItem(`cheeseRoller.${k}`, JSON.stringify(v)); } catch { /* private window: play on without saving */ } },
};

const canvas = document.getElementById('view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); } catch (e) { document.getElementById('fail').hidden = false; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.92;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400);
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.65, 0.95);
const view = new RenderPass(scene, camera), vision = new Vision(); composer.addPass(view); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(new FXAAPass()); composer.addPass(vision.pass);

const ui = new UI(), sound = new Sound(store.get('muted', false)), weather = new Weather(showWeather);
const mats = makeMaterials(), world = new World(scene, mats), hero = new Character(mats), dust = new Particles(scene);
const course = scene.children.length, sky = new Sky(scene, renderer, () => weather.target());
for (const o of scene.children.slice(course)) o.traverse((c) => { if (!c.isLight) c.layers.set(SKY); }); camera.layers.enable(SKY);
sky.onThunder = () => sound.play('thunder');
scene.add(hero.root); hero.root.rotation.order = 'YXZ';
const mountain = new Mountain(scene, mats, world);
const trail = new Trail(scene), kingdom = new Kingdom(scene, mats, world, trail, dust), juice = new Juice(scene, dust);
function wear(kind, item) {
  if (kind === 'sweater') { hero.setSweater(item); return; }
  hero.setCheese(item); trail.setSkin(item); dust.crumbs = item.crumb;
}
const shop = new Shop(store, {
  wear: (k, it) => { wear(k, it); hero.impulse(3); }, tab: (k) => { shopTab = k; }, sound: (n) => sound.play(n),
  thumb: (k, it) => thumbnail(renderer, scene.environment, mats, k, it), bought: () => { hero.impulse(6); dust.collect(player.x + 0.6, player.y + R + 0.6); dust.collect(player.x, player.y + R + 1.2); woolly(); },
});
// Story pages turn up while playing. The message waits a moment, so it never covers another one.
let pageT = 0;
const book = new Book(store, { sound: (n) => sound.play(n), found: () => { pageT = 1.5; } });
const woolly = () => { if (shop.find('sweater', shop.on.sweater).main) book.find('sweaters'); };
// Accounts. Without a server the game simply stays a one-player game.
online = new Online(store, {
  changed() { const b = document.getElementById('me'); b.textContent = online.me?.name ?? 'Log in'; b.classList.toggle('in', !!online.me); },
  loaded() { shop.load(); for (const k of ['cheese', 'sweater']) wear(k, shop.find(k, shop.on[k])); shop.money(); book.load(); book.badges(); best = store.get('best', 0) || 0; if (state !== 'play') bestAtStart = best; if (today) loadRecord(); if (state === 'shop') shop.open(); woolly(); },
});
let shopTab = 'cheese', faster = 0;
for (const k of ['cheese', 'sweater']) wear(k, shop.find(k, shop.on[k]));
shop.money();

let level, player, state = 'title', runTime = 0, endTime = 0, best = store.get('best', 0), bestAtStart = best, streak = 0, streakT = 0;
let holding = false, charge = 0, buffered = null, timeScale = 1, shake = 0, whoosh = 0, lastDeath = '', time = 0;
const cam = { x: 0, y: 0, zoom: 1 };

// The daily challenge. today is set while one is being played; its record starts fresh every day.
let today = null, record = { day: '', best: 0, won: false }, bonus = 0;
const show = (s) => ui.state(today ? `${s} today` : visit ? `${s} visit` : s);
function loadRecord() { const r = store.get('daily', null); record = r?.day === today.day ? { day: r.day, best: Number(r.best) || 0, won: !!r.won } : { day: today.day, best: 0, won: false }; }
function openDaily() {
  sound.start(); if (state !== 'title' && state !== 'over') return;
  newRun(false, null, true); today = challenge(); loadRecord(); ui.daily(today, record, timeLeft(), WEDGE); ui.state('title today daily'); sound.play('pick');
}
function recordDaily(s) {
  if (s > record.best) record.best = s;
  if (!record.won && s >= today.goal) { record.won = true; bonus = today.bonus; shop.earn(bonus); ui.toast(`Challenge beaten! +${bonus} cheese`); sound.play('best'); hero.impulse(4); }
  store.set('daily', record);
}

// The world the start screen shows and the next run begins in: a random one, never the same twice in a row.
let home = pickHome(lastHome(), false), after = -1;
function lastHome() { try { return Number(localStorage.getItem('cheeseRoller.home') ?? -1); } catch { return -1; } }
function pickHome(last, painted = true) {
  const busy = new Set(painted ? jobs.map((j) => j.w) : []), all = LANDS.map((_, i) => i).filter((i) => i !== last && !LANDS[i].look.hill && !busy.has(i));
  return all.length ? all[Math.floor(Math.random() * all.length)] : -1;
}
// The world after this one is picked early, so it can be painted during the run.
function moveHome() {
  if (after < 0 || after === home) after = pickHome(home, false);
  if (jobs.some((j) => j.w === after)) { const n = pickHome(home); if (n >= 0) { home = n; if (after === home) after = pickHome(home, false); return; } }
  home = after; after = pickHome(home, false);
}
// Which world should be painted next: the one that was just picked, the one behind the next portal, or the one the next run begins in.
function wanted() {
  const g = level.gates.find((o) => o.ex > player.x);
  for (const w of [sent?.g.road?.to ?? sent?.g.to, g?.kind === 'bait' && !player.den ? KINGDOM : -1, g?.look, g?.road ? g.road.to : g?.to, home, after]) { const i = jobs.findIndex((o) => o.w === w); if (i >= 0) return i; }
  return 0;
}

// Which world we are in. Changing it swaps the sky, the hills and the key of the music.
let hinted = null;
function setLand(n, road = null) { const L = LANDS[n]; if (road) mountain.show(road); else mountain.hide(); const den = n === KINGDOM; if (den) kingdom.show(player.x, SHOTS[shop.on.cheese], LANDS[player.ride.gate.to].glow); else kingdom.hide(); document.body.classList.toggle('den', den); trail.points.material.depthTest = !den; if (!den) ui.tip(''); world.flat.visible = !road && !den; world.hill.visible = !!road; cam.hill = 0; sky.setLand(n); world.wonders.setLand(n); sound.key = L.key; return L; }
// The other worlds are painted while the start screen waits, so nothing stutters later.
// Everything a world needs is made while nobody is waiting for it, the next world on the course first.
const jobs = LANDS.slice(1).filter((L) => !L.look.hill).flatMap((_, i) => {
  const w = i + 1, g = new THREE.Group(), ready = (o) => { renderer.setRenderTarget(composer.renderTarget1); const p = renderer.compileAsync(o, camera, scene); renderer.setRenderTarget(null); return p; };
  return [() => sky.prepare(w), () => sky.prepare(w), () => sky.prepare(w), ...world.lands.scenery(w).map((rig) => () => g.add(build(rig, world.lands))), () => world.wonders.prepare(w),
    () => { g.add(world.platform({ type: 'plat', x0: 0, x1: 9, top: 0, w }), world.gate({ kind: i % 2 ? 'swing' : 'ramp', land: i + 2, w, to: (w + 1) % LANDS.length, top: 0, x0: 0, x1: 9, hx: 0, hy: 0, py: 0, sx: 0, sy: 0, ex: 1, ey: 0, vy: 1 })); return ready(g); },
    () => { const s = world.wonders.sets[w]; if (s) { ready(s.root); ready(sky.ground); } }].map((run) => ({ w, run }));
});
for (let i = kingdom.todo.length; i >= 0; i--) jobs.push({ w: KINGDOM, run: () => { if (kingdom.todo.length) kingdom.work(); else if (!kingdom.on) { kingdom.root.visible = true; renderer.setRenderTarget(composer.renderTarget1); renderer.compileAsync(kingdom.root, camera, scene); renderer.setRenderTarget(null); kingdom.root.visible = false; } } });
const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 120);
// The mountain on this course is built early too. A second copy of the course runs ahead to find it.
let scout = null;
function nextRoad() {
  if (race || mountain.on || !scout) return null; if (typeof scout === 'number') { scout = new Level(scout, false, 0, level.home); scout.ask = level.ask; scout.picks = [...level.picked]; } if (!scout.pending && scout.x < player.x + 700) { scout.generate(scout.x + 250); return 'later'; }
  const r = scout.gates.find((g) => g.road && g.ex > player.x)?.road; return r && !mountain.ready(r) ? r : null;
}
function paintRoad() { renderer.setRenderTarget(composer.renderTarget1); renderer.compileAsync(mountain.root, camera, scene); renderer.setRenderTarget(null); }
function buildRoad() { const r = nextRoad(); if (!r) return false; if (r !== 'later' && !mountain.work(r)) paintRoad(); return true; }
function warmUp() { if (buildRoad()) { idle(warmUp); return; } const j = jobs.splice(wanted(), 1)[0]; if (!j) { setTimeout(() => idle(warmUp), 700); return; } try { j.run(); } catch (e) { console.warn(e); } idle(warmUp); }

// daily: show the daily challenge's own start. It and the races always begin on the Boardwalk, the same for everyone.
// cats: starts right in front of the bait. Such a run skips the way there, so it never counts for the best score or the leaderboard.
let visit = null;
function openKingdom() { sound.start(); if (state !== 'title' && state !== 'over') return; today = null; newRun(true, null, false, true); }
function toBait(level) {
  const g = level.gates[0], s = level.solids.find((o) => o.type === 'plat' && Math.abs(o.x1 - g.x0) < 0.01); player.x = Math.max(s.x0 + 1, g.x0 - 11); player.y = s.top + R; player.ground = s; player.vx = speedAt(player.x); visit = { from: player.x };
  faster = 1 + Math.floor((speedAt(player.x) / START_SPEED - 1) * 4) / 4; level.generate(player.x + 95); level.prune(player.x - 32); cam.x = player.x + 5; cam.y = cam.ground = s.top; vision.color('#1b0d38'); vision.veil = 1;
}
function newRun(playing, match = null, daily = false, cats = false) {
  if (state !== 'title' && state !== 'shop') moveHome(); dropPick(); const from = match || daily || playing && today ? 0 : home;
  if (race && !match) endRace(); race = match; sheets.close(true);
  if (!playing || state !== 'title') sky.scatter();   // new hills for every run
  book.close(); pageT = 0; player && (player.den = null); soften(from); vision.burst = 0; hinted = null;
  bonus = 0; if (!playing) today = null; else if (today) { today = challenge(); loadRecord(); ui.text('goal', String(today.goal)); }
  visit = null; let seed; for (let i = 0; i < 80; i++) { seed = race ? race.seed : today ? today.seed : (Math.random() * 2 ** 31) | 0; level = new Level(seed, false, race ? FINISH : 0, from); if (!cats) break; while (!level.gates.length) level.generate(level.x + 60); if (level.gates[0].kind === 'bait') break; }
  level.home = from; level.ask = level.fight = playing && !race; level.cheeseOn = shop.on.cheese; if (!match) try { localStorage.setItem('cheeseRoller.home', home); } catch { /* private window */ } scout = race ? null : seed; if (playing && !race && !cats) online.startRun(seed, today?.day); player = newPlayer(); player.ground = level.solids[0];
  shop.close(); trail.clear(); hero.lookY = -0.72; faster = 1; runTime = 0; charge = 0; buffered = null; holding = false; timeScale = 1; streak = 0; bestAtStart = best; heat = fever = tricks = chain = 0; trick = null; punch = bob = bobV = 0; juice.clear();
  const jump = cats && level.gates[0]?.kind === 'bait'; if (jump) toBait(level); world.setLevel(level); world.sync(); hero.reset(); sound.playing = playing;
  state = playing ? 'play' : 'title'; show(state); if (today) ui.toast(`Daily goal: ${today.goal}`); if (!jump) cam.y = 0;
  if (playing) { book.find(`w${from}`); if (!jump) cam.x = Math.min(cam.x, 3); hero.impulse(-2); }
}
// On a swing you choose the next world yourself. The mouse rocks until a card is picked and that world is ready.
let sent = null;
const picker = new Picker({ move: (w) => { player.ride.gate.look = w; sound.play('pick'); hero.impulse(1); }, choose: goTo });
function askWorld(g) { swipe = null; holding = false; picker.open(g.w, g.to); }
function dropPick() { picker.close(); sent = null; }
function goTo(w) {
  const g = level.pending; if (!g) return; picker.close(); g.look = w; level.choose(w); if (scout instanceof Level) { if (scout.pending) scout.choose(w); else scout.picks.push(w); }
  level.generate(player.x + 95); world.sync(); sent = { g, t: 0, painted: 0 }; sound.play('good'); hero.impulse(4); dust.power(player.x, player.y, true);
}
// Finishes the picked world, a piece per frame, then lets the swing go. It never waits longer than four seconds.
function sendOff(real) {
  const { g } = sent, to = g.road ? g.road.to : g.to; sent.t += real; let busy = false;
  if (g.road && !mountain.ready(g.road)) { busy = true; if (!mountain.work(g.road)) paintRoad(); }
  else { const i = jobs.findIndex((j) => j.w === to); if (i >= 0 && !g.road) { busy = true; try { jobs.splice(i, 1)[0].run(); } catch (e) { console.warn(e); } } }
  if (!busy || sent.t > 4) { g.open = false; sent = null; ui.toast('Hold on tight!'); }
}
// Goes straight to another world, with a short flash of its colour so it is not a hard cut.
function soften(n) { const cut = time > 0 && sky.land !== n; setLand(n); vision.color(LANDS[n].glow); vision.veil = cut ? 0.8 : 0; }
function openShop() {
  sound.start(); if (state === 'shop' || state === 'play' || state === 'dead') return;
  soften(0); visit = null; const x = player.x; level = new Level(7, true); player = newPlayer(); player.ground = level.solids[0]; holding = false; timeScale = 1;
  world.setLevel(level); world.sync(); hero.reset(); trail.clear(); cam.x -= x; cam.y = 0; cam.ground = 0; if (Math.abs(cam.x) > 8) cam.x = 0; cam.off = cam.x; sound.playing = false;
  state = 'shop'; show('shop'); sound.play('pick'); shop.open();
}
// Powers. player.fx holds the seconds left of each one; rush is how fast time runs because of them.
let rush = 1;
function givePower(kind, x, y) {
  book.find('bubbles'); const p = POWERS[kind], fx = player.fx; if (kind === 'fast') delete fx.slow; if (kind === 'slow') delete fx.fast;
  fx[kind] = p.time; ui.toast(p.shout); sound.play(p.good ? 'good' : 'bad'); dust.power(x, y, p.good); hero.impulse(p.good ? 4 : -4);
  if (kind === 'vanish') for (const c of level.cheeses) if (!c.taken && Math.abs(c.x - player.x) < 16) dust.collect(c.x, c.y);
}
// Races. race is set from the countdown until the result card is closed.
let race = null, line = null, rival = null, lastBrie = 0, wantBrie = 0;
let now = () => performance.now() / 1000;
const outfit = () => ({ cheese: shop.on.cheese, sweater: shop.on.sweater });
function hangUp() { line?.close(); line = null; clearTimeout(wantBrie); }
function endRace() { if (race && !race.time) shop.earn(player.cheese); race = null; rival?.leave(); hangUp(); document.getElementById('rname').style.opacity = 0; }
function openRace() { sound.start(); if (state !== 'title' && state !== 'over') return; if (today) today = null; if (state === 'title') ui.state('title'); hangUp(); sheets.race('menu', 'Race!', 'Same course for both of you. First over the finish line wins, and a fall only costs you time.'); sound.play('pick'); }
function call(hello, view, title, note) {
  sound.start(); hangUp(); sheets.race(view, title, note); sound.play('pick'); let found = false;
  if (hello.mode === 'quick') wantBrie = setTimeout(() => sheets.offerBrie('Nobody yet. Keep waiting, or race Grandma Brie, who is always ready.'), 7000);
  line = new Line({ ...hello, look: outfit() }, {
    room: (m) => { if (hello.mode === 'make') { sheets.race('invite', 'Invite a friend', 'Send your friend the link, or tell them the code. Keep this page open: the race starts when they join.'); sheets.invite(m.code); } },
    no: (m) => { hangUp(); sheets.race('menu', 'Race!', m.why === 'full' ? 'That race has already started.' : 'No race has that code. Codes stop working when the other player leaves.'); },
    match: (m) => { found = true; clearTimeout(wantBrie); startRace({ kind: 'live', seed: m.seed, lead: m.lead / 1000, rival: m.rival }); },
    pos: (m) => rival?.hear(m, now()), rival: (m) => { if (race) { race.their = m.time; if (!race.time) ui.toast(`${race.rival.name} finished!`); } },
    result: (m) => { if (race) { race.result = m; raceCard(); } }, again: () => { if (race) { race.asked = true; raceCard(); } },
    left: () => { if (!race) return; race.gone = true; if (race.time) raceCard(); else ui.toast(`${race.rival.name} left the race`); },
    lost: () => { line = null; clearTimeout(wantBrie); if (race?.kind === 'live') { race.lost = !race.result; race.gone = true; if (race.time) raceCard(); else ui.toast('Connection lost'); } else if (!found && sheets.id === 'race') { sheets.race('wait', 'No connection', ''); sheets.offerBrie('Can\u2019t reach the race server right now. Grandma Brie is still ready to race.'); } },
  });
}
function raceBrie() { hangUp(); const run = pickRun(lastBrie); lastBrie = run.seed; sound.start(); startRace({ kind: 'brie', seed: run.seed, lead: LEAD / 1000, rival: BRIE, brie: new Brie(run) }); }
function startRace(m) {
  today = null; rival ??= new Rival(scene, mats); newRun(true, { ...m, t0: now() + m.lead, shown: 9, sent: 0, time: 0, card: 0, falls: 0 }); rival.meet(m.rival.look); cam.x = player.x + 3;
  document.getElementById('rname').textContent = m.rival.name; ui.state('play racing');
}
function finishRace() {
  race.time = now() - race.t0; race.card = 1.2; holding = false; charge = 0; buffered = null; player.fx = {}; shop.earn(player.cheese); line?.send({ t: 'done', time: race.time });
  ui.toast('Finish!'); sound.play('launch'); hero.impulse(6); for (let i = 0; i < 6; i++) dust.power(player.x + (i - 2) * 0.9, player.y + 1 + (i % 3) * 0.8, i % 2 === 0);
}
// Back on the boardwalk after a fall, a little way behind.
function backOn() {
  const { x, ground } = comeBack(level, player.x), old = player; player = { ...newPlayer(), x, y: ground.top + R, vx: speedAt(x), ground, cheese: old.cheese, far: old.far, spin: old.spin };
  for (const t of level.traps) t.snapped = false; state = 'play'; timeScale = 1; hero.reset(); hero.impulse(5); trail.clear(); dust.power(x, player.y, true); sound.play('pick');
}
function raceCard() {
  if (!race?.time || race.card > 0) return; const n = race.rival.name, r = race.kind === 'brie' ? { place: race.their && race.their < race.time ? 2 : 1, rival: race.their } : race.result, first = sheets.id !== 'race';
  const title = r ? ['A perfect tie!', 'You win!', `${n} wins!`][r.place] : race.lost ? 'Connection lost' : 'You made it!';
  sheets.race('end', title, !r ? race.lost ? 'The connection dropped, so this race doesn\u2019t count.' : 'Checking the clock\u2026' : race.asked && !race.want && !race.gone ? `${n} wants a rematch!` : race.gone ? `${n} has left.` : r.place === 2 ? 'So close. Roll again?' : '');
  sheets.times(r?.time ?? race.time, n, r?.rival ?? race.their ?? (race.gone ? 'Left the race' : null)); sheets.again(race.want && !race.gone ? `Waiting for ${n}\u2026` : 'Rematch', race.want || (race.kind === 'live' && race.gone));
  if (r && !race.rung) { race.rung = true; sound.play(r.place === 2 ? 'over' : 'best'); }
}
const sheets = new Sheets(online, {
  sound: (n) => sound.play(n), quick: () => call({ mode: 'quick' }, 'wait', 'Finding a rival', 'Looking for someone to race\u2026'), invite: () => call({ mode: 'make' }, 'wait', 'Invite a friend', 'Setting up your race\u2026'),
  join: (code) => call({ mode: 'join', code }, 'wait', 'Joining', 'Finding your friend\u2026'), brie: raceBrie,
  again: () => { if (race?.kind === 'brie') { raceBrie(); return; } race.want = true; line?.send({ t: 'again' }); raceCard(); },
  closed: (id) => { sound.play('pick'); if (id === 'race') { hangUp(); if (race) newRun(false); } },
});
function openBoard(tab) { sound.start(); if (state !== 'title' && state !== 'over') return; if (tab) sheets.tab = tab; sound.play('pick'); sheets.board(); }
function openAccount(mode) { sound.start(); if (state !== 'title' && state !== 'over') return; sound.play('pick'); sheets.account(mode); }
// A friend's link ends in #race=CODE.
function followLink() { const code = /^#race=([a-z]{4})$/i.exec(location.hash)?.[1]; if (!code || (state !== 'title' && state !== 'over')) return; history.replaceState(null, '', location.pathname); if (today) { today = null; ui.state('title'); } sheets.race('menu', 'Your friend is waiting!', 'Press Join when you are ready to race.'); document.getElementById('rcode').value = code.toUpperCase(); }
addEventListener('hashchange', followLink);

const score = () => Math.floor(Math.max(0, Math.max(player.far, player.x) - (visit?.from ?? 0))) + player.cheese * 10;

// Cheese fever. Cheese, tricks and close calls fill the meter. When it is full, all cheese comes flying for a while.
const FEVER = 14, FEVER_TIME = 8, TRICKS = [['flip', 'BACKFLIP!'], ['front', 'FRONT FLIP!'], ['twist', 'TWISTER!'], ['super', 'SUPER MOUSE!'], ['hand', 'HANDSTAND!'], ['wheel', 'CARTWHEEL!']], WOW = ['#ff7a3c', '#ff5f8f', '#4fb8ff', '#5fcf5a', '#b07bff', '#ffb52e'];
let heat = 0, cooler = 0, fever = 0, trick = null, lastTrick = -1, tricks = 0, punch = 0, bob = 0, bobV = 0, chain = 0, chainT = 0, idleTrick = 4;
const soft = () => (calm.matches ? 0.25 : 1);
function warm(n) {
  if (state !== 'play' || player.den || fever > 0) return; heat = Math.min(FEVER, heat + n); cooler = 2.5; if (heat < FEVER) return;
  fever = FEVER_TIME; ui.toast('Cheese fever!'); sound.play('fever'); punch = 1; player.fx.magnet = Math.max(player.fx.magnet ?? 0, FEVER_TIME); juice.ring(player.x, player.y, player.z, { color: '#ff9ad0', size: 7, life: 0.6 }); juice.burst(player.x, player.y + 0.8, player.z, 22, { k: 1.4, vx: 5 }); juice.confetti(player.x + 2, player.y + 1, player.z, 50);
}
// A tap in the air does a trick. Landing it counts.
function doTrick() {
  if (state !== 'play' || trick || player.ground || player.ride || player.den || player.coyote > 0 || player.vy < -7.5 || player.fx.double > 0 && !player.aired) return; let i; do i = Math.floor(Math.random() * TRICKS.length); while (i === lastTrick); lastTrick = i;
  trick = { i, t: 0 }; hero.doTrick(TRICKS[i][0]); sound.play('trick'); juice.ring(player.x, player.y + 0.6, player.z, { color: WOW[i], size: 1.9, life: 0.3 });
}
function landTrick() {
  const q = trick; trick = null; hero.stopTrick(); if (!q || q.t < 0.26) return; tricks++; warm(2); sound.play('landed', tricks % 8); juice.say(TRICKS[q.i][1], player.x + 1, player.y + 3, player.z, { color: WOW[q.i], size: 1.15 }); juice.burst(player.x, player.y + 0.3, player.z, 10, { color: WOW[q.i], vx: player.vx * 0.6 }); juice.ring(player.x, player.y - R + 0.05, player.z, { color: WOW[q.i], size: 3.2, flat: true }); punch = Math.max(punch, 0.5);
}
// Something dangerous went by with hardly any room.
function closeCall() { warm(2); sound.play('close'); juice.say('CLOSE ONE!', player.x + 1.2, player.y + 3, player.z, { color: '#ff5f5f', size: 1.05 }); if (!race) timeScale = Math.min(timeScale, 0.45); punch = 0.8; }
function watchCloseCalls(from) {
  if (player.ride || player.road || player.den) return; const x = player.x, low = player.y - R, past = (at) => from < at && x >= at;
  for (const t of level.traps) if (past(t.x + t.w * 0.4) && !player.ground && low - t.top - t.h < 0.42) return closeCall();
  for (const s of level.solids) if (s.type === 'crate' && past(s.x1 + 0.3) && !player.ground && low > s.top && low - s.top < 0.4) return closeCall();
  for (const f of level.forks) if (past(f.px)) { const [tx, ty] = forkPoint(f, FORK_LEN); if (Math.hypot(tx - x, ty - player.y - 1.5) < 1.5) return closeCall(); }
}
function party(real, dt) {
  if (trick) trick.t += dt; if (fever > 0) { fever -= dt; if (fever <= 0) { fever = 0; heat = 0; sound.play('fade'); } } else if ((cooler -= dt) < 0) heat = Math.max(0, heat - dt * 0.7); if (state !== 'play') { fever = 0; heat = 0; trick = null; }
  juice.fever = fever > 0 && !player.den ? Math.min(1, fever) : 0; ui.heat(fever > 0 ? fever / FEVER_TIME : heat / FEVER, fever > 0); punch = Math.max(0, punch - real * 2.6); chainT -= real; if (chainT < 0) chain = 0;
  const a = -170 * bob - 13 * bobV; bobV += a * Math.min(real, 0.03); bob += bobV * Math.min(real, 0.03);
  if (state === 'title' && !hero.trick && (idleTrick -= real) < 0) { idleTrick = 3.5 + Math.random() * 4; hero.doTrick(TRICKS[Math.floor(Math.random() * 3)][0], 0.7); hero.impulse(4); }
  if (fever > 0 && Math.random() < real * 14) juice.burst(player.x - 0.4, player.y + Math.random(), player.z, 1, { k: 0.6, vx: player.vx * 0.4 });
  const pace = player.vx / START_SPEED, flying = player.ride?.phase === 'fly'; juice.update(dt, camera, { x: player.x, y: player.y, z: player.z, speed: player.vx, up: player.up, low: player.road || player.den ? player.y - R - player.up : cam.ground ?? 0, wide: mountain.on || kingdom.on, gust: state !== 'play' || player.den ? 0 : clamp((pace - 1.12) * 0.9 + (rush - 1) * 1.2 + (fever > 0 ? 0.35 : 0) + (flying ? 0.7 : 0), 0, 1) });
}

// In the Cats' Kingdom. The mouse pointer or a finger says where to shoot; the space bar goes for the nearest cat.
const point = { x: 0, y: 0, on: false };
const touchy = () => matchMedia('(pointer: coarse)').matches;
function aimAt(e) { point.x = e.clientX; point.y = e.clientY; point.on = true; }
function shootAt() { return point.on ? kingdom.pick(point.x, point.y, camera, player.den) : null; }
function denEvent(e) {
  const what = e.what, X = kingdom.ox;
  if (what === 'enter') { holding = false; charge = 0; buffered = null; point.on = false; trail.clear(); setLand(KINGDOM); cam.den = 0; vision.color('#1b0d38'); vision.burst = 0; vision.veil = 1; player.lane = 0; ui.toast('The Cats\u2019 Kingdom!'); sound.play('meow', 0.5); sound.play('warp'); book.find('w17'); book.find('cat'); ui.tip(touchy() ? 'Tap the cats! Swipe to dodge, swipe up to hop.' : 'Click the cats! Arrow keys dodge, up arrow hops.'); return; }
  if (state !== 'play') return; kingdom.hear(e);
  if (what === 'wave') { if (e.n) { ui.toast('More cats!'); ui.tip(''); } else ui.toast(SHOTS[level.cheeseOn].say); sound.play('meow', 1); }
  if (what === 'king') { ui.tip(''); sound.play('meow', 0.42); shake = 0.4; juice.say('ROAR!', X + 11, camera.aspect < 1 ? 1.2 : 3.4, camera.aspect < 1 ? 0 : -4.6, { color: '#ff4d5e', size: 1.7, life: 1.5 }); for (let i = 0; i < 3; i++) juice.ring(X + 14, 3.4, 0, { color: '#ffd23f', size: 5 + i * 3, life: 0.5 + i * 0.2 }); }
  if (what === 'over') { sound.play('close'); juice.say('NICE HOP!', X + 1.5, 4.4, player.z, { color: '#4fb8ff', size: 1.1 }); juice.burst(X + 0.5, 1.4, player.z, 8, { color: '#8fe4ff' }); }
  if (what === 'down') { sound.play('land', 0.4); hero.impulse(-5); juice.ring(X, 0.06, player.z, { color: '#c9b0ff', size: 2.2, flat: true }); }
  if (what === 'shoot') { sound.play('shoot'); hero.impulse(-1.5); punch = Math.max(punch, 0.16); juice.ring(X + 1.1, 1.9 + player.up, player.z, { color: SHOTS[level.cheeseOn].a, size: 0.8, life: 0.16 }); }
  if (what === 'splat') { sound.play('splat', e.cat ? 1 : 0); juice.ring(X + e.d - 0.4, e.up + 0.2, e.side, { color: SHOTS[level.cheeseOn].a, size: e.cat ? 1.7 : 1.1, life: 0.26 }); }
  if (what === 'beaten') { const c = e.cat; sound.play('pop'); sound.play('meow', c.kind === 'king' ? 0.4 : c.kind === 'knight' ? 0.75 : 1.2); if (!c.called) { streak++; ui.pop(); } chain = chainT > 0 ? chain + 1 : 1; chainT = 2.6; if (c.kind === 'king') { juice.say('BOOM!', X + 10, 1.6, 0, { color: '#ffb52e', size: 2.4, life: 1.2 }); juice.confetti(X + 13, 4, 0, 130, 1.5); for (let i = 0; i < 3; i++) juice.ring(X + 13, 3, 0, { color: PARTY_RINGS[i], size: 6 + i * 3, life: 0.6 + i * 0.2 }); juice.show(7, (i) => [X + 20, 9 + (i % 3) * 2.2, (i - 3) * 4.2], () => sound.play('bang')); } else { juice.say(chain > 3 ? 'WOW!' : ['POP!', 'DOUBLE!', 'TRIPLE!'][chain - 1], X + c.d - 0.5, c.up + c.tall * 1.9, c.side, { color: WOW[(c.id + chain) % 6], size: 1.35 + chain * 0.18 }); juice.confetti(X + c.d, c.up + 1.4, c.side, 12, 0.8); juice.burst(X + c.d - 0.5, c.up + 1.4, c.side, 8, { color: SHOTS[level.cheeseOn].a }); punch = Math.max(punch, 0.4); } if (c.kind === 'king') { shake = 0.7; timeScale = 0.35; } }
  if (what === 'throw') sound.play('throw'); if (what === 'call') sound.play('meow', 0.6); if (what === 'warn') sound.play('spit'); if (what === 'shield') sound.play('clang'); if (what === 'heal') { sound.play('good'); dust.power(player.x, player.y + 0.6, true); }
  if (what === 'slam') { sound.play('slam'); shake = 0.6; for (const l of e.lanes) { dust.z = l * 2.3; dust.dust(X + 0.3, 0, 1, 0, [0.7, 0.6, 0.95]); juice.ring(X, 0.07, l * 2.3, { color: '#b9a0ff', size: 5, life: 0.5, flat: true }); } bobV -= 4; dust.z = player.z; }
  if (what === 'hurt') { chain = 0; vision.color('#ff2f4a'); vision.veil = Math.max(vision.veil, 0.42); sound.play('bonk'); hero.impulse(-7); shake = 0.5; dust.burst(player.x + 0.4, player.y); ui.toast({ scratch: 'Scratched!', yarn: 'Yarn!', slam: 'Squashed!' }[e.why]); }
  if (what === 'won') { hero.doTrick('flip', 0.8); juice.show(5, (i) => [X + 22, 8 + (i % 2) * 3, (i - 2) * 5], () => sound.play('bang')); ui.toast('You beat the cats!'); ui.tip(''); sound.play('best'); hero.impulse(6); player.den.holding = false; }
}
// On a mountain road: arrow keys, A and D, or a swipe.
const PARTY_RINGS = ['#ffe14a', '#ff8fc0', '#8fe4ff'];
function leap() { if (state !== 'play' || !player.den?.leap(player)) return; player.den.holding = false; sound.play('jump', 0.5); hero.impulse(5); hero.doTrick(Math.random() < 0.5 ? 'flip' : 'front', 0.6); juice.ring(player.x, 0.06, player.z, { color: '#c9b0ff', size: 1.8, flat: true }); }
function turn(d) { if (state !== 'play' || !steer(player, d)) return; hero.impulse(1.6); if (!(player.up > 0.3)) hero.doTrick('spin', 0.36); if (sound.ctx) sound.hiss(sound.ctx.currentTime, 0.16, 700, 0.1, 'bandpass', sound.fx, 1900); }
let swipe = null;
function press() {
  if (book.isOpen || sheets.id || picker.isOpen || race && (race.time || now() < race.t0)) return;
  sound.start();
  if (state === 'play' && player.den) { player.den.fire(shootAt()); player.den.holding = true; return; }
  if (state === 'title' || state === 'shop') { newRun(true); return; }
  if (state === 'dead' || state === 'over') { if (time - endTime > 0.45) { newRun(true, null, false, !!visit); if (!visit) cam.x = player.x + 3; } return; }
  doTrick(); holding = true; charge = 0;
}
function release() {
  if (player.den) player.den.holding = false;
  if (!holding) return; holding = false;
  if (state !== 'play') return;
  if (canJump(player)) doJump(charge); else buffered = { c: charge, t: 0.16 };
}
function doJump(c) {
  jump(player, c); hero.impulse(3.4 + c * 2.4); sound.play('jump', c); dust.dust(player.x - 0.2, player.y - R, 0.3 + c * 0.3, sky.wet, tint()); buffered = null;
}
const tint = () => { const h = sky.pal.hs, k = 0.55 + sky.pal.hI * 0.35; return [k * (0.55 + h.r * 0.5), k * (0.5 + h.g * 0.45), k * (0.42 + h.b * 0.45)]; };

const WHY = { scratch: ['Scratched!', 'Melt the cats before they reach you.'], yarn: ['Knocked over!', 'Hop or change lanes when yarn comes rolling.'], slam: ['Squashed!', 'Leave the red paw print, quickly.'], trap: ['Snap!', 'The mousetrap got you.'], crate: ['Bonk!', 'That crate was solid.'], rock: ['Bonk!', 'That rock was not going to move.'], boulder: ['Rolled over!', 'Change lanes before the boulder comes.'], snowman: ['Brrr!', 'The snowman says sorry.'], tree: ['Bonk!', 'Trees don\u2019t step aside.'], walker: ['Oops!', 'Go around the penguins.'], log: ['Tripped!', 'Hop over the logs.'], fence: ['Tripped!', 'Hop over the fences.'], fork: ['Forked!', 'Stay low when the fork swings by.'], plat: ['Bonk!', 'Let go just before the edge.'], mover: ['Bonk!', 'Let go just before the edge.'], swing: ['So close!', 'Jump at the end to land on the swing.'], fall: ['Whoops!', 'A long way down, into soft clouds.'] };
function tumble(kind) {
  if (kind === 'fall') sound.play('whee');
  else { hero.startTumble(); hero.impulse(-5); timeScale = 0.25; shake = 0.5; dust.burst(player.x + 0.6, player.y); sound.play(kind === 'trap' ? 'snap' : kind === 'fork' ? 'clang' : 'bonk'); }
}
function die(kind) {
  if (state !== 'play') return;
  player.alive = false; player.fx = {}; state = 'dead'; endTime = time; lastDeath = kind; holding = false; sound.playing = false;
  if (kind === 'fall') { const g = level.gates.find((o) => o.kind === 'swing' && player.x > o.x0 - 1 && player.x < o.hx + 14); if (g) kind = 'swing'; }
  if (kind === 'trap' || kind === 'fork') book.find('cat');
  if (race) { race.falls++; sound.playing = true; if (kind === 'swing') lastDeath = kind = 'fall'; tumble(kind); return; }
  ui.tip(''); lastWhy = kind; if (kind === 'swing') lastDeath = kind = 'fall';
  tumble(kind);
  const s = score(); if (!visit && s > best) { best = s; store.set('best', best); }
  shop.earn(player.cheese); dayBest = record.best; if (today) recordDaily(s);
}
let dayBest = 0, lastWhy = '';
function showOver() {
  state = 'over'; const s = score(), rank = document.getElementById('rank'), mine = level;
  rank.hidden = !!online.me || !!visit || s < 100; rank.textContent = 'Make an account to get on the leaderboard'; rank.onclick = () => openAccount('join');
  if (!visit) online.endRun(Math.floor(Math.max(0, player.far, player.x)), player.cheese, level.picked).then((r) => { if (!r?.rank || level !== mine || state !== 'over') return; rank.hidden = false; rank.textContent = r.day ? `You\u2019re number ${r.rank} today` : `You\u2019re number ${r.rank} in the world`; rank.onclick = () => openBoard(r.day ? 'today' : 'best'); });
  const top = !visit && s > bestAtStart && bestAtStart > 0, [title, tip] = WHY[lastWhy]; let detail = top ? 'New best score!' : tip;
  if (today) { ui.text('oday', `Daily challenge, ${today.label}`); detail = bonus ? `You beat today\u2019s goal! +${bonus} bonus cheese.` : !record.won ? `${today.goal - s} more to beat today\u2019s goal.` : s > dayBest ? 'Your best score today!' : `Your best today is ${record.best}.`; }
  ui.over({ title, score: s, detail, earned: player.cheese + bonus }); show('over'); sound.play(top || bonus ? 'best' : 'over');
}

function showWeather() { ui.weather(israelTime(), weather.target(), weather.forced); }

// Space rolls, unless someone is moving through the buttons with the keyboard.
const onButton = () => state !== 'play' && document.activeElement?.matches('button:focus-visible') && !document.activeElement.dataset.roll;
addEventListener('keydown', (e) => {
  if (sheets.id) { if (e.code === 'Escape') sheets.close(); else if (e.code === 'Space' && !e.target.closest?.('input, button')) e.preventDefault(); return; }
  if (e.code === 'Space' && onButton()) return;
  if (book.isOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.code === 'Escape') { book.close(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) book.turn(e.code === 'ArrowLeft' ? -1 : 1); return; }
  }
  if (picker.isOpen && !e.ctrlKey && !e.metaKey && !e.altKey && (e.repeat ? /^(Space|Enter)$/.test(e.code) : picker.key(e.code))) { e.preventDefault(); return; }
  if (e.code === 'Escape' && race) { newRun(false); return; }
  if (e.code === 'Escape' && (state === 'shop' || (state === 'title' && today))) { newRun(false); return; }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { point.on = false; press(); } }
  else if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  else if (/^(Digit|Numpad)[0-6]$/.test(e.code)) weather.force(Number(e.code.at(-1)));
  else if (e.code === 'ArrowLeft' || e.code === 'KeyA') turn(-1);
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') turn(1);
  else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && player.den) { e.preventDefault(); leap(); }
  else if (e.code === 'KeyM') toggleMute();
});
addEventListener('keyup', (e) => { if (e.code === 'Space' && !onButton()) { e.preventDefault(); release(); } });
addEventListener('pointerdown', (e) => { if ((e.target.closest('button, .panel, #pick, #daily, #story, .sheetbox') && !e.target.closest('[data-roll]')) || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType }; aimAt(e); press(); });
// A swipe steers and is never a jump. It ends when the finger or button lets go.
addEventListener('pointermove', (e) => { if (player.den && e.pointerType === 'mouse') { aimAt(e); return; } if (!swipe || e.pointerId !== swipe.id || !(player.road || player.den) || state !== 'play') return; const d = e.clientX - swipe.x, dy = e.clientY - swipe.y; if (player.den && dy < -34 && -dy > Math.abs(d)) { swipe.y = 1e9; player.den.holding = false; leap(); return; } if (Math.abs(d) < 26) return; swipe.x = e.clientX; holding = false; charge = 0; if (player.den) player.den.holding = false; turn(Math.sign(d)); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (swipe?.id === e.pointerId) swipe = null; release(e); });
addEventListener('blur', () => { if (player.den) player.den.holding = false; swipe = null; holding = false; charge = 0; });
addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input')) e.preventDefault(); });
function toggleMute() { sound.start(); sound.setMuted(!sound.muted); store.set('muted', sound.muted); ui.muted(sound.muted); }
for (const b of document.querySelectorAll('[data-shop]')) b.addEventListener('click', openShop);
for (const b of document.querySelectorAll('[data-daily]')) b.addEventListener('click', openDaily);
for (const b of document.querySelectorAll('[data-cats]')) b.addEventListener('click', (e) => { e.currentTarget.blur(); openKingdom(); });
document.getElementById('normal').addEventListener('click', () => { if (state !== 'over') return; newRun(true); cam.x = player.x + 3; });
for (const b of document.querySelectorAll('[data-race]')) b.addEventListener('click', openRace);
for (const b of document.querySelectorAll('[data-board]')) b.addEventListener('click', () => openBoard());
document.getElementById('me').addEventListener('click', () => openAccount());
document.getElementById('quit').addEventListener('click', () => { if (race) newRun(false); });
document.getElementById('dback').addEventListener('click', () => { if (state === 'title') newRun(false); });
document.getElementById('free').addEventListener('click', () => { if (state !== 'over') return; today = null; newRun(true); cam.x = player.x + 3; });
document.getElementById('share').addEventListener('click', async (e) => {
  const b = e.currentTarget, text = `Cheese Roller daily challenge, ${today.label}: I scored ${record.best}! Can you beat me? ${location.origin}${location.pathname}#daily`;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied!'; } catch { b.textContent = 'Copying is blocked'; }
  setTimeout(() => { b.textContent = 'Copy my score'; }, 2000);
});
// A mouse or touch click must not leave a button holding on to the space bar.
addEventListener('click', (e) => { if (e.detail && !document.activeElement?.matches('input')) document.activeElement?.blur(); });
document.getElementById('mute').addEventListener('click', (e) => { toggleMute(); if (e.detail) e.currentTarget.blur(); });
document.addEventListener('visibilitychange', () => { if (!sound.ctx) return; if (document.hidden) sound.ctx.suspend(); else sound.ctx.resume(); });

// Automatic detail. Slower computers first give up things nobody notices (extra sharpness, glow detail,
// how often shadows refresh). The picture itself always stays close to the screen's own sharpness.
// Each step: sharpness, edge samples, glow detail.
const STEPS = [[1, 4, 1], [0.84, 4, 1], [0.67, 4, 0.5], [0.67, 2, 0.5], [0.67, 0, 0.35], [0.57, 0, 0.35]];
let detail = 1, ceiling = 0, slow = 0, fast = 0, slowMs = 0, lastMs = 0, useless = 0, frameNo = 0;
function resize() {
  const w = innerWidth, h = innerHeight, [sharp, samples, glow] = STEPS[detail], px = clamp(devicePixelRatio || 1, 1.5, 2) * sharp;
  for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== samples) { t.samples = samples; t.dispose(); }
  renderer.setPixelRatio(px); renderer.setSize(w, h, false); composer.setPixelRatio(px); composer.setSize(w, h); bloom.setSize(w * px * glow, h * px * glow);
  renderer.shadowMap.autoUpdate = detail < 4; camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
function tuneDetail(ms) {
  if (ms > 21) { slow++; slowMs += ms; fast = 0; } else { slow = Math.max(0, slow - 0.5); fast++; if (!slow) slowMs = 0; }
  if (slow > 40 && detail < STEPS.length - 1 && useless < 2) {
    // If giving up detail does not help, the screen itself is slow: go back to the good picture and stay there.
    const avg = slowMs / slow; useless = lastMs && avg > lastMs * 0.94 ? useless + 1 : 0; lastMs = avg; slow = slowMs = 0;
    detail = useless === 2 ? Math.max(1, detail - 2) : detail + 1; ceiling = useless === 2 ? detail : Math.min(detail, ceiling + 1); resize();
  } else if (fast > 500 && detail > ceiling) { detail--; fast = 0; lastMs = 0; resize(); }
}

const shade = new THREE.Color(), sunny = new THREE.Color(), v3 = new THREE.Vector3(), look = new THREE.Vector3();
function moveCamera(dt) {
  const ride = player.ride, swing = ride?.phase === 'swing', near = state === 'play' && !ride && level.gates.some((g) => g.kind === 'swing' && g.hx > player.x && g.x0 - player.x < player.vx * 2.4);
  const inShop = state === 'shop', title = state === 'title' || inShop, portrait = clamp((1.15 - camera.aspect) / 0.6, 0, 1), k = (r) => 1 - Math.exp(-dt * r);
  cam.zoom += ((title ? 0 : 1) - cam.zoom) * k(2.6);
  const width = 2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, dist = Math.max(18.5, 11.8 / width) * (1 + 0.2 * clamp((player.vx - START_SPEED) / 7, 0, 1)), ahead = Math.min(6, dist * width * 0.29);
  cam.shop = (cam.shop ?? 0) + ((inShop ? 1 : 0) - (cam.shop ?? 0)) * k(inShop ? 3 : 6);
  // On a phone held sideways the shop panel sits further left, so the mouse moves into the space beside it.
  const beside = innerHeight <= 480 && camera.aspect >= 1.15 ? 0.5 - (innerWidth - 214 - Math.min(500, innerWidth * 0.47)) / 2 / innerWidth : 0;
  if (inShop) { cam.off += ((beside ? beside * width * 9 - 0.35 : 1.75 * (1 - portrait)) - cam.off) * k(3); cam.x = player.x + cam.off; }
  else if (swing) cam.x += (ride.gate.hx + 1.5 - cam.x) * k(3);
  else cam.x += (player.x + (title ? -2.15 * (1 - portrait) : ahead) - cam.x) * k(title ? 3 : 7);
  if (!title && player.alive && state === 'play' && !player.ride) cam.x = Math.max(cam.x, player.x + ahead - 3);
  cam.wide = (cam.wide ?? 0) + ((ride || near ? 1 : 0) - (cam.wide ?? 0)) * k(ride ? 3 : 1.6);
  const groundY = ride ? (swing ? ride.gate.py - 4.6 : player.y - R - 1.4) : player.ground ? player.ground.top : Math.min(player.y - R, (cam.ground ?? 0) + 2.6);
  if (player.alive) cam.ground = groundY;
  cam.y += (Math.max((cam.ground ?? 0) + (near ? 1.6 : 0), cam.y - 5) - cam.y) * k(ride ? (swing ? 3 : 7) : player.ground ? 3.4 : 1.8);
  const z = lerp(lerp(8.6, 13, portrait) + cam.shop * lerp(shopTab === 'sweater' ? -0.9 : 0.5, 4.5, portrait), dist, cam.zoom) * (1 + 0.16 * vision.triple + 0.24 * cam.wide); camera.fov = 36 + (state === 'play' ? (rush - 1) * 14 - punch * 2.6 * soft() : 0); camera.updateProjectionMatrix(); shake = Math.max(0, shake - dt * 1.4);
  const sx = Math.sin(time * 71) * shake * 0.35 * soft(), sy = Math.cos(time * 57) * shake * 0.35 * soft() + bob * soft();
  camera.position.set(cam.x - lerp(-0.7, 0.7, cam.zoom) + sx, cam.y + lerp(2.6, 4.5, cam.zoom) + sy, z);
  look.set(cam.x + sx, cam.y + lerp(lerp(1.72, 2.5, portrait) - cam.shop * portrait * 3.7, lerp(2.15, 1.2, portrait), cam.zoom) + sy, 0); camera.lookAt(look); cam.roll = lerp(cam.roll ?? 0, state !== 'play' || player.ride ? 0 : (player.ground ? 0 : clamp(player.vy * 0.0032, -0.032, 0.032)) + (fever > 0 ? Math.sin(time * 5) * 0.009 : 0), k(6)); camera.rotateZ(cam.roll * soft()); vision.tilt(camera);
  // The world cards cover the lower part of the screen, so the swing moves up while they are open.
  cam.pick = (cam.pick ?? 0) + ((picker.isOpen ? 1 : 0) - (cam.pick ?? 0)) * (1 - Math.exp(-dt * 5)); const cover = cam.pick * picker.cover; if (cover > 0.002) { camera.position.z += cover * 9; camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * cover * 0.56, innerWidth, innerHeight); } else if (camera.view) camera.clearViewOffset();
  if (mountain.on) hillCamera(dt); if (kingdom.on) denCamera(dt);
  const { near: n, far: f } = camera; sky.u.uBeamZ.value = (f + n) / (f - n) - 2 * f * n / ((f - n) * (z + 1.7));
  if (!mountain.on && !kingdom.on) { scene.fog.near += z - 18.5; scene.fog.far += z - 18.5; }
}
// On a mountain the camera swings round while the mouse is still in the air, then follows from behind.
const from3 = new THREE.Vector3(), to3 = new THREE.Vector3();
function hillCamera(dt) {
  const r = mountain.road, x = player.x, tall = clamp((1.15 - camera.aspect) / 0.6, 0, 1), first = !cam.hill, k = (v) => first ? 1 : 1 - Math.exp(-dt * v); cam.hill = Math.min(1, (cam.hill || 0.001) + dt / 1.25);
  const e = cam.hill * cam.hill * (3 - 2 * cam.hill), back = lerp(8.2, 9.8, tall), up = player.road ? player.up * 0.4 : Math.max(0, player.y - R) * 0.8, rise = r.height(x) + (state === 'dead' || state === 'over' ? 0 : up);
  cam.hz = lerp(cam.hz ?? 0, lerp(r.centre(x - 4), player.z, 0.62), k(8)); cam.hy = lerp(cam.hy ?? 0, rise, k(player.ride ? 12 : 9));
  to3.set(x - back, cam.hy + (r.down ? 5.5 : 4) + tall * 1.2, cam.hz); from3.copy(camera.position).lerp(to3, e); camera.position.copy(from3);
  to3.set(x + 9, cam.hy + (r.height(x + 9) - r.height(x)) + (r.down ? 0.6 : 0.5), lerp(r.centre(x + 9), cam.hz, 0.45)); look.lerp(to3, e); if (e < 1) look.lerp(to3.set(x, player.y, player.z), 3.4 * e * (1 - e)); camera.position.y += Math.cos(time * 57) * shake * 0.3; camera.up.set(0, 1, 0); camera.lookAt(look);
  camera.fov = lerp(camera.fov, lerp(58, 74, tall) + (player.vx - START_SPEED) * 0.7 + (rush - 1) * 14, e); camera.updateProjectionMatrix(); camera.rotateZ(clamp((player.lane * 2.3 - player.side) * -0.012, -0.03, 0.03)); vision.tilt(camera);
}

// In the Cats' Kingdom it stands behind the mouse, so the whole courtyard is in view.
function denCamera(dt) {
  const tall = clamp((1.15 - camera.aspect) / 0.6, 0, 1), k = 1 - Math.exp(-dt * 7), x = player.x, close = 1 - Math.min(1, cam.den = (cam.den ?? 0) + dt / 1.6), e = close * close * close; cam.dz = lerp(cam.dz ?? 0, player.z, k);
  // It never stands quite still: it drifts, leans into a dodge, pushes in on the king, and circles round at the end.
  const s = soft(), den = player.den, king = den?.king && den.stage === 'fight' ? Math.sin(clamp(den.king.age / 1.7, 0, 1) * Math.PI) : 0, end = den?.stage === 'won' ? Math.sin(clamp(den.t / 1.5, 0, 1) * Math.PI) : 0; cam.lean = lerp(cam.lean ?? 0, player.lane * 2.3 - player.side, 1 - Math.exp(-dt * 9));
  camera.position.set(x - lerp(8.4, 9.6, tall) + e * 5 + (king * 4 + end * 1.5) * s, lerp(6.1, 7.6, tall) + e * 5 + Math.cos(time * 57) * shake * 0.3 * s + (bob + player.up * 0.22 + Math.sin(time * 0.8) * 0.16 - king * 2.2 - end * 2.4) * s, cam.dz * 0.62 + Math.sin(time * 71) * shake * 0.25 * s + e * 6 + (Math.sin(time * 0.53) * 0.45 + end * lerp(5, 1.4, tall)) * s);
  look.set(x + 9.5, lerp(1.25, 0.5, tall) + e * 2, cam.dz * 0.42); camera.up.set(0, 1, 0); camera.lookAt(look); camera.fov = lerp(52, 69, tall) - (punch * 3 + king * 7) * s; camera.rotateZ((cam.lean * -0.022 + Math.sin(time * 0.6) * 0.006) * s); camera.updateProjectionMatrix();
}

let last = performance.now(), clockT = 0, splashT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now; if (raw < 0.2) tuneDetail(raw * 1000);
  if (detail > 3 && ++frameNo % 2) renderer.shadowMap.needsUpdate = true;
  // In a race the clock is real, so a slow screen catches up instead of slowing down.
  let left = Math.min(raw, race ? 0.3 : 0.05); do { tick(Math.min(left, 0.05)); left -= 0.05; } while (left > 0.001);
  composer.render();
}
function tick(real) {
  timeScale += (1 - timeScale) * Math.min(1, real * 2.2); time += real;
  for (const k of Object.keys(player.fx)) if (state === 'play' && !picker.isOpen && !sent && !player.den && (player.fx[k] -= real * timeScale) <= 0) { delete player.fx[k]; sound.play('fade'); }
  rush += ((player.den ? 1 : player.fx.fast > 0 ? 1.4 : player.fx.slow > 0 ? 0.65 : 1) - rush) * Math.min(1, real * 5);
  const dt = real * timeScale * (state === 'play' ? rush : 1); vision.update(real, player.den ? {} : mountain.on ? { ...player.fx, triple: 0 } : player.fx); world.hide += ((player.fx.vanish > 0 ? 1 : 0) - world.hide) * Math.min(1, real * 9); ui.powers(player.fx);
  if (holding && state === 'play') charge = Math.min(1, charge + dt / chargeTime(player.x));

  if (state === 'play' && pageT > 0 && !(player.ride && !player.ride.through) && (pageT -= real) <= 0) { ui.toast('New story page!'); sound.play('good'); }
  if (sent) sendOff(real);
  if (state === 'play') {
    if (player.den && point.on) player.den.aim = shootAt();
    const was = player.x, n = race && now() < race.t0 ? 0 : Math.max(1, Math.ceil(dt * 100)), events = [];
    for (let i = 0; i < n && player.alive; i++) {
      runTime += dt / n; level.update(runTime); step(player, level, dt / n, events);
      if (buffered) { if (player.ground) doJump(buffered.c); else if ((buffered.t -= dt / n) < 0) buffered = null; }
    }
    streakT -= dt; if (streakT < 0) streak = 0; watchCloseCalls(was);
    for (const e of events) {
      if (e.type === 'land' && e.impact > 1.2) { const k = clamp(e.impact / 15, 0.1, 1); hero.impulse(-2 - k * 5.5); dust.dust(player.x, player.y - R, k, sky.wet, tint()); sound.play('land', k); world.thump(player.ground, player.x, k); bobV -= k * 3.4; if (k > 0.35) juice.ring(player.x, player.y - R + 0.05, player.z, { size: 1.4 + k * 2.4, life: 0.36, flat: true }); } if (e.type === 'land') landTrick();
      if (e.type === 'collect') { dust.z = e.z; dust.collect(e.x, e.y); dust.z = player.z; sound.play('collect', streak); streak++; streakT = 1.1; ui.pop(); warm(1); juice.burst(e.x, e.y, e.z ?? 0, fever > 0 ? 6 : 3, { color: fever > 0 ? null : '#ffd23f', k: 0.8, vx: player.vx * 0.7 }); if (streak === 5 || streak === 10 || streak === 20) juice.say(`${streak} IN A ROW!`, player.x + 1.4, player.y + 3, player.z, { color: '#ffb52e', size: 1.05 }); }
      if (e.type === 'power') givePower(e.kind, e.x, e.y);
      if (e.type === 'crash') die(e.kind);
      if (e.type === 'ramp' || e.type === 'grab') { holding = false; charge = 0; buffered = null; sound.play(e.type); hero.impulse(-3); if (e.type === 'grab') { if (player.ride.gate.open) askWorld(player.ride.gate); else ui.toast('Hold on tight!'); book.find('stars'); } }
      if (e.type === 'den') denEvent(e);
      if (e.type === 'paw') { holding = false; charge = 0; buffered = null; sound.play('spit'); sound.play('ramp'); hero.impulse(-5); shake = 0.3; ui.toast('It\u2019s a trap!'); }
      if (e.type === 'launch') { sound.play('launch'); hero.impulse(6); shake = 0.35; punch = 1; trick = null; juice.ring(player.x, player.y, 0, { color: '#ffe14a', size: 5, life: 0.5 }); juice.confetti(player.x, player.y, 0, 40); dust.power(player.x, player.y - 0.4, true); ui.toast('Wheeee!'); }
      if (e.type === 'kick') { holding = false; charge = 0; buffered = null; sound.play('launch'); hero.impulse(6); hero.doTrick(['flip', 'twist', 'super'][Math.floor(Math.random() * 3)], 0.9); shake = 0.25; punch = 0.8; juice.confetti(player.x, player.y, player.z, 24); dust.power(player.x, player.y - 0.4, true); ui.toast('Wheeee!'); }
      if (e.type === 'world') { const out = kingdom.on, L = setLand(e.w, e.cave ? null : player.ride?.gate.road); if (out) { trail.clear(); cam.x = player.x + 3; cam.y = player.y - 3; hero.impulse(5); } if (e.cave) { trail.clear(); cam.x = player.x + 4; cam.y = cam.ground = 0; cam.wide = 0; vision.color(L.glow); } vision.burst = 0; vision.veil = 1; sound.play('warp'); ui.toast(`World ${e.land + 1}: ${L.name}`); book.find(`w${e.w}`); }
      if (e.type === 'arrive') { shake = 0.25; juice.cut(); hero.doTrick('front', 0.6); juice.confetti(player.x + 1, player.y, player.z, 46); if (!player.road) juice.show(5, (i) => [player.x + 2 + i * 2.2, (cam.ground ?? 0) + 5.5 + (i % 2) * 2, -5], () => sound.play('bang')); else juice.show(5, (i) => [player.x + 24, player.y + 7 + (i % 2) * 3, player.z + (i - 2) * 5], () => sound.play('bang')); if (player.road) trail.cut(); if (player.road) ui.toast(matchMedia('(pointer: coarse)').matches ? 'Swipe to steer!' : 'Steer with the arrow keys!'); }
    }
    const pace = speedAt(player.x) / START_SPEED; ui.speed(pace * rush); sound.pace = player.den ? 1.3 : (1 + (pace - 1) * 0.28) * (0.5 + rush * 0.5);
    if (pace >= faster + 0.25 && !player.ride) { faster += 0.25; ui.toast(faster % 0.5 ? 'Faster!' : `${faster.toFixed(1)}\u00d7 speed!`); sound.play('faster'); }
    if (race && !race.time && player.x >= level.finishX) finishRace();
    level.generate(player.x + 95); level.prune(player.x - 32); world.sync();
    const near = level.solids.find((s) => s.x1 > player.x - 6), low = near ? near.top : 0;
    if (state === 'play' && !player.ride && !player.road && player.y < low - 5.5) die('fall');
    const soon = level.gates.find((g) => g.kind === 'swing' && g.x0 > player.x); const lure = level.gates.find((g) => g.kind === 'bait' && g.x0 > player.x); if (lure && lure !== hinted && !player.ride && lure.x0 - player.x < player.vx * 1.6 + 3) { hinted = lure; ui.toast('Ooh, free cheese!'); }
    if (soon && soon !== hinted && !player.ride && soon.x0 - player.x < player.vx * 1.7) { hinted = soon; ui.toast('Jump on the swing!'); }
    // Light grows as the portal comes closer.
    const r = player.ride; if (r?.phase === 'fly') { if (!r.through) { const [x] = flyPoint(r.gate, 0.5); vision.burst = clamp(1 - (x - player.x) / 6.5, 0, 1) ** 1.6; vision.color(LANDS[r.gate.to].glow); } if (Math.random() < real * 90) dust.add('glow', { x: player.x + (Math.random() - 0.5), y: player.y + (Math.random() - 0.3) * 1.8, z: 0.2, vx: 3, drag: 1, size: 0.1 + Math.random() * 0.3, life: 0.7, c: [1.5, 1.3, 0.8], a: 1 }); }
    whoosh -= dt; for (const f of level.forks) { const [fx] = forkPoint(f, FORK_LEN); if (whoosh < 0 && Math.abs(fx - player.x) < 1) { whoosh = 1.2; if (sound.ctx) sound.hiss(sound.ctx.currentTime, 0.3, 500, 0.16, 'bandpass', sound.fx, 1500); } }
    if (player.ground && sky.wet > 0.4 && Math.random() < dt * 34) dust.spray(player.x - 0.5, player.y - R + 0.06);
  } else {
    if (state === 'title') { runTime += dt; level.update(runTime); }
    if (state === 'shop') {
      // Roll along an endless boardwalk so the trail can show off.
      player.vx = 5.4; player.x += player.vx * dt; player.y = R; player.spin -= player.vx * dt / R; player.ground = level.solids[0];
      hero.lookY = shopTab === 'sweater' ? -1.15 : -0.72; level.generate(player.x + 40); level.prune(player.x - 32); world.sync();
    }
    if (state !== 'over') sound.pace = 1;
    if (state === 'dead') { if (lastDeath === 'fall') { player.vy -= 24 * dt; player.x += player.vx * dt; player.y += player.vy * dt; player.spin -= dt * 5; } if (time - endTime > (lastDeath === 'fall' ? 0.75 : 0.95)) { if (race) backOn(); else showOver(); } }
    if (state === 'over' && lastDeath === 'fall') { player.vy -= 24 * dt; player.y = Math.max(player.y + player.vy * dt, -90); }
  }

  vision.veil = Math.max(0, vision.veil - real * 1.5); if (vision.veil < 0.01) vision.veil = 0; if (state !== 'play') vision.burst = 0; party(real, dt); world.ride = player.ride; world.focus = player.x; (world.eat ??= new THREE.Vector3()).set(player.x + 0.25, player.y + 1.7, player.z); if (player.den) ui.den(player.den.hearts, player.den.king && player.den.stage === 'fight' ? player.den.king.hp / player.den.king.full : null);
  const grounded = !(player.den && player.up > 0) && (!!player.ground || player.ride?.phase === 'ramp') && state !== 'dead' && state !== 'over';
  hero.root.position.set(player.x, player.y + (player.ground && player.alive ? world.sag(player.ground, player.x) : 0), player.z); dust.z = player.z; const way = player.road; hero.root.visible = !(player.den?.safe > 0 && state === 'play' && Math.sin(time * 34) > 0.45); hero.root.rotation.y = player.den ? (player.lane * 2.3 - player.side) * -0.2 : way ? -way.turn(player.x) - (player.lane * 2.3 - player.side) * 0.16 : 0; hero.root.rotation.x = way || player.den ? (player.lane * 2.3 - player.side) * 0.1 : 0;
  if (!hero.tumble) hero.wheel.rotation.z = player.spin + (state === 'title' ? Math.sin(time * 1.1) * 0.07 : 0);
  hero.root.rotation.z = state === 'title' ? Math.sin(time * 1.1) * -0.025 : way ? way.slope(player.x) * 0.55 : player.ride?.turn ?? 0;
  for (const m of hero.skinMats) m.emissiveIntensity = 0.05 + sky.night * 0.1;
  const held = race && now() < race.t0; hero.update(dt, time, { speed: held ? 0 : player.vx, vy: player.vy, grounded: grounded || state === 'title', charge: holding ? charge : 0, idle: state === 'title' || held, dead: !player.alive && lastDeath !== 'fall' });

  if (race) runRace(real); moveCameraAfterSky(real); if (race) nameTag();
  world.wonders.update(time, camera); world.update(dt, runTime + (state === 'over' || state === 'dead' ? time - endTime : 0), sky.s.wind);
  mats.setWeather(sky.wet, sky.night); mats.puff.color.copy(sky.pal.cl).lerp(new THREE.Color(1, 1, 1), 0.35);
  if (sky.s.rain > 0.05) for (splashT += dt * sky.s.rain * 75; splashT > 1; splashT--) { const s = level.solids[Math.floor(Math.random() * level.solids.length)] ?? player.ground, x = lerp(s.x0, s.x1, Math.random()); if (Math.abs(x - cam.x) < 18 && s.type !== 'crate') dust.splash(x, s.top); }
  shade.copy(sky.pal.hs).multiplyScalar(0.55 * sky.pal.hI).add(sunny.copy(sky.pal.sun).multiplyScalar(0.18 * sky.pal.sunI)); for (const c of ['r', 'g', 'b']) shade[c] = Math.min(1, shade[c]);
  trail.update(dt, player.x, player.y, state === 'title' || held ? 0 : player.vx, state === 'play' || state === 'shop' || state === 'title' ? 1 : 0, renderer.domElement.height * 1.55, shade, player.z, mountain.on || kingdom.on, player.road ? player.up : 9);
  dust.update(dt, renderer.domElement.height * 1.55);
  kingdom.update(dt, time, player, camera); mountain.update(time, player, camera, renderer.domElement.height * 1.1); if (mountain.on) { sky.light.intensity *= 1 - 0.85 * mountain.dark; sky.hemi.intensity *= 1 - 0.35 * mountain.dark; }
  bloom.strength = (sky.look.bloom ?? lerp(0.3, 0.62, sky.night)) + mountain.dark * 0.2 + sky.u.uGold.value * sky.u.uSunVis.value * 0.12 + juice.fever * 0.12;

  if (today && state === 'play' && !record.won && score() >= today.goal) recordDaily(score());
  v3.set(player.x + 2.4, player.y + 0.7, player.z); view.camera = vision.apply(camera, v3, 6.4 + (player.vx - START_SPEED) * 0.45, renderer.domElement.width, renderer.domElement.height, mountain.on || kingdom.on ? 9 : undefined);
  ui.score(score(), player.cheese, Math.max(today ? record.best : best, score()));
  v3.set(player.x, player.y + R + 2.15, player.z).project(camera); ui.charge(holding && state === 'play', charge, (v3.x * 0.5 + 0.5) * innerWidth, (0.5 - v3.y * 0.5) * innerHeight);
  sound.night = sky.night; sound.ambience({ rain: sky.s.rain, wind: sky.s.wind, rolling: grounded && state === 'play' ? 1 : 0 });
  if ((clockT -= real) < 0) { clockT = 1; showWeather(); if (today && state === 'title') { today = challenge(); loadRecord(); ui.daily(today, record, timeLeft(), WEDGE); } }
}
const nameTagAt = new THREE.Vector3();
function runRace(real) {
  const t = now(), left = race.t0 - t, n = Math.max(0, Math.ceil(left));
  if (n < race.shown) { race.shown = n; if (n > 0 && n <= 3) { ui.toast(String(n)); sound.play('pick'); } else if (n === 0) { ui.toast('Go!'); sound.play('good'); hero.impulse(-3); } }
  if (race.brie && left < 0) { rival.hear(race.brie.advance(-left), t); if (race.brie.time && !race.their) { race.their = race.brie.time; if (race.time) raceCard(); else ui.toast(`${race.rival.name} finished!`); } }
  if (line && left < 0 && t - race.sent > 0.09) { race.sent = t; line.send({ t: 'pos', x: Math.round(player.x * 100) / 100, y: Math.round(Math.max(-60, player.y) * 100) / 100, r: Math.round((player.ride?.turn ?? 0) * 100) / 100, g: player.ground || player.ride?.phase === 'ramp' ? 1 : 0, d: state === 'dead' ? lastDeath === 'fall' ? 2 : 1 : 0 }); }
  rival.update(real, t, time + 1.7, cam.x); if (race.card > 0 && (race.card -= real) <= 0) raceCard();
  ui.race(player.x / level.race, rival.ahead / level.race, race.time ? race.time : Math.max(0, -left), race.time && race.their ? race.time <= race.their : player.x >= rival.ahead);
}
function nameTag() {
  const e = document.getElementById('rname'), p = nameTagAt.set(rival.x, rival.y + R + 1.95, -1.05).project(camera); e.style.opacity = rival.root.visible && !race.card && !sheets.id && Math.abs(p.x) < 1.1 ? 1 : 0;
  e.style.transform = `translate(${(p.x * 0.5 + 0.5) * innerWidth}px, ${(0.5 - p.y * 0.5) * innerHeight}px) translate(-50%, -100%)`;
}
// The sky sets the fog first; the camera then shifts it by its own distance.
function moveCameraAfterSky(real) { sky.update(real, time, camera, kingdom.on ? { x: player.x + 6, y: player.y, z: 0, yaw: 0 } : mountain.on ? { x: player.x, y: player.y, z: player.z, yaw: mountain.road.turn(player.x + 4) } : player.alive ? player : { x: player.x, y: cam.y }, renderer.domElement.height * 1.55); moveCamera(real); }

ui.muted(sound.muted); online.hooks.changed(); newRun(false); woolly(); online.begin(); if (location.hash === '#daily') openDaily(); followLink(); idle(warmUp); cam.x = player.x - (innerWidth > innerHeight ? 2.15 : 0);
if (location.hash === '#debug') window.cheeseRoller = { openKingdom, get visit() { return visit; }, get best() { return best; }, get wallet() { return shop.wallet; }, juice, warm, doTrick, leap, closeCall, get fever() { return fever; }, get heat() { return heat; }, get trick() { return trick; }, camera, kingdom, point, denEvent, get world() { return world; }, mountain, turn, paintRoad,  get player() { return player; }, get level() { return level; }, get state() { return state; }, get detail() { return detail; }, set detail(d) { detail = d; resize(); }, shop, tuneDetail, hero, givePower: (k) => givePower(k, player.x, player.y), vision, cam, setLand, over: () => { die('trap'); endTime -= 9; showOver(); }, jobs, get time() { return runTime; }, get race() { return race; }, get rival() { return rival; }, online, sheets, raceBrie, backOn, set clock(f) { now = f; }, picker, goTo, get sent() { return sent; }, get after() { return after; }, get scout() { return scout; }, get home() { return home; }, set home(n) { home = n; newRun(false); }, get today() { return today; }, get record() { return record; }, openShop, trail, renderer, scene, camera, sky, weather, sound, doJump, press, release, tick, render: () => composer.render() };
requestAnimationFrame(frame);
