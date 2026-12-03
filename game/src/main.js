// PADDY RUSH — game loop, race states, camera, screenshots hook.
// States: menu -> countdown -> racing -> finished (results), with pause.
import { WORLD, TRACK, DRIVERS, HUD } from './config.js';
import { buildTrack } from './track.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeCar, stepCar, collideCars, checkBoost } from './car.js';
import { driveAI } from './ai.js';
import { createParticles } from './particles.js';
import { createRenderer, ordinal } from './render.js';
import { mulberry32, hashSeed } from './rng.js';

const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? Number(params.get('seed')) || 1 : (hashSeed(String(Date.now())) % 100000);
const shotMode = params.get('shot'); // start | play | end — deterministic setups for screenshots
const rng = mulberry32(seed);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const track = buildTrack();
const input = createInput();
const audio = createAudio();
const renderer = createRenderer(seed);
const particles = createParticles();

let cars = [];
let state = 'menu';       // menu | countdown | racing | paused | finished
let prevState = 'menu';
let countdownT = 0;
let countdownShown = '';
let time = 0;
let toast = '', toastTime = 0;
let finalLapAnnounced = false;
let finishT = 0;
let results = [];
let resultsTitle = '';
let cam = { x: WORLD.width / 2, y: WORLD.height / 2, zoom: 1 };
let showTouch = false;
let lastSkid = new Map();

function resetRace() {
  cars = DRIVERS.map((d, i) => makeCar(d, track, i, DRIVERS.length));
  time = 0; countdownT = 0; countdownShown = '';
  toast = ''; toastTime = 0; finalLapAnnounced = false; finishT = 0;
  results = []; resultsTitle = '';
  const p = cars[0];
  cam = { x: p.x, y: p.y, zoom: 1 };
}

function startCountdown() {
  resetRace();
  state = 'countdown';
  countdownT = 3.2;
  countdownShown = '3';
  audio.unlock();
}

function placeForShots() {
  // Deterministic mid-race / end states, driven by the real physics.
  resetRace();
  state = 'racing';
  if (shotMode === 'play') {
    // Simulate the race, but only stop for the photo once the player is back
    // on the asphalt at speed, so the shot shows racing, not the mud.
    while (time < 60) {
      for (let i = 0; i < 60; i++) stepRace(1 / 60, true);
      if (time >= 25 && !cars[0].offTrack) break;
      if (cars[0].finished) break;
    }
  } else if (shotMode === 'end') {
    for (let i = 0; i < 125 * 60; i++) stepRace(1 / 60, true);
    finishRace();
  }
}

function stepRace(dt, silent) {
  time += dt;
  const player = cars[0];
  // Player control: real input while racing, AI when simulating (screenshots).
  const inp = input.state;
  const ctrl = silent
    ? driveAI(player, cars, track, null, rng, dt)
    : {
      throttle: inp.up ? 1 : inp.down ? -1 : 0,
      steer: (inp.left ? -1 : 0) + (inp.right ? 1 : 0),
      drift: inp.drift,
    };
  if (state === 'racing' || silent) {
    stepCar(player, ctrl, dt, track);
    if (checkBoost(player, track)) {
      particles.sparks(player.x, player.y, 14);
      if (!silent) audio.boost();
    }
    if (player.offTrack && Math.abs(player.speed) > 120) {
      particles.dust(player.x, player.y, 2);
    }
    if (player.skidding) {
      particles.dust(player.x, player.y, 1, 'rgba(40,36,30,0.5)');
      if (!silent && Math.random() < 0.1) audio.skid();
    }
  }
  // AI drivers.
  for (let i = 1; i < cars.length; i++) {
    const c = cars[i];
    const actrl = driveAI(c, cars, track, player, rng, dt);
    stepCar(c, actrl, dt, track);
    if (checkBoost(c, track)) particles.sparks(c.x, c.y, 10);
    if (c.offTrack && Math.abs(c.speed) > 120) particles.dust(c.x, c.y, 1);
  }
  collideCars(cars);
  // Stamp finish times the moment each car completes lap 3.
  for (const c of cars) {
    if (c.finished && !c.finishTime) c.finishTime = time;
  }
  // Places: finished cars rank by finish time, the rest by total progress.
  const order = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  order.forEach((c, i) => { c.place = i + 1; });
  // Lap / finish events for the player.
  if (!silent && state === 'racing') {
    if (player.lap === TRACK.laps && !finalLapAnnounced && !player.finished) {
      finalLapAnnounced = true;
      toast = 'FINAL LAP!'; toastTime = 2.5;
      audio.lapChime();
    }
    if (player.finished && state === 'racing') finishRace();
  }
  // Skid marks.
  for (const c of cars) {
    if (c.skidding) {
      const prev = lastSkid.get(c);
      const bx = c.x - Math.cos(c.angle) * 12, by = c.y - Math.sin(c.angle) * 12;
      if (prev) particles.skidMark(prev.x, prev.y, bx, by);
      lastSkid.set(c, { x: bx, y: by });
    } else lastSkid.delete(c);
  }
  particles.update(dt);
  // Name tags only for nearby AI cars.
  for (const c of cars) {
    c.nearPlayer = Math.hypot(c.x - player.x, c.y - player.y) < 520;
  }
}

function finishRace() {
  state = 'finished';
  finishT = 0;
  const order = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  // Cars still racing get no time yet; the player always has one.
  results = order.map((c) => ({
    driver: c.driver,
    time: c.finished ? c.finishTime : (c === cars[0] ? time : null),
  }));
  const playerPlace = order.indexOf(cars[0]) + 1;
  resultsTitle = playerPlace === 1 ? 'MENANG! 🏆' : `FINISH — ${ordinal(playerPlace)}`;
  particles.confetti(cars[0].x, cars[0].y, 120);
  audio.fanfare();
  audio.engineOff();
}

function update(dt) {
  // Screenshot mode freezes the simulated moment: the frame the shot script
  // captures is exactly the state placeForShots built, not seconds later.
  if (shotMode) {
    const p = cars[0];
    const zoom = Math.min(canvas.width / 1100, canvas.height / 700);
    cam.zoom = zoom;
    const halfW = canvas.width / 2 / cam.zoom, halfH = canvas.height / 2 / cam.zoom;
    cam.x = Math.max(halfW, Math.min(WORLD.width - halfW, p.x + Math.cos(p.angle) * 90));
    cam.y = Math.max(halfH, Math.min(WORLD.height - halfH, p.y + Math.sin(p.angle) * 90));
    return;
  }
  // Edge-triggered keys.
  if (input.consume('mute')) audio.setMuted(!audio.isMuted());
  if (input.consume('pause') && (state === 'racing' || state === 'paused')) {
    if (state === 'racing') { prevState = 'racing'; state = 'paused'; audio.engineOff(); }
    else state = prevState;
  }
  if (input.consume('reset') && state === 'racing') {
    const p = cars[0];
    const s = track.samples[p.sample];
    p.x = s[0]; p.y = s[1]; p.angle = track.angle[p.sample]; p.speed = 0;
    const mapped = p.sample > track.total / 2 ? p.sample - track.total : p.sample;
    p.unwrapped = (p.lap - 1) * track.total + mapped;
    p.lapStart = (p.lap - 1) * track.total + p.startOffset;
  }
  if (input.consume('enter')) {
    audio.unlock();
    if (state === 'menu' || state === 'finished') startCountdown();
  }
  if (toastTime > 0) toastTime -= dt;

  if (state === 'countdown') {
    countdownT -= dt;
    const n = countdownT > 2.2 ? '3' : countdownT > 1.2 ? '2' : countdownT > 0.2 ? '1' : 'GO!';
    if (n !== countdownShown) {
      countdownShown = n;
      if (n !== 'GO!') audio.countBeep(false);
      else audio.countBeep(true);
    }
    if (countdownT <= -0.4) state = 'racing';
  } else if (state === 'racing') {
    stepRace(dt, false);
    audio.engine(Math.abs(cars[0].speed) / 560, cars[0].drift);
    if (cars[0].finished) finishRace();
  } else if (state === 'finished') {
    finishT += dt;
    // AI cars keep circulating behind the results for a living backdrop.
    if (finishT < 8) stepRace(dt, true);
  }

  // Camera follows the player smoothly, clamped inside the world.
  const p = cars[0];
  const zoom = Math.min(canvas.width / 1100, canvas.height / 700);
  cam.zoom += (zoom - cam.zoom) * Math.min(1, dt * 2);
  const halfW = canvas.width / 2 / cam.zoom, halfH = canvas.height / 2 / cam.zoom;
  const tx = Math.max(halfW, Math.min(WORLD.width - halfW, p.x + Math.cos(p.angle) * 90));
  const ty = Math.max(halfH, Math.min(WORLD.height - halfH, p.y + Math.sin(p.angle) * 90));
  cam.x += (tx - cam.x) * Math.min(1, dt * 4);
  cam.y += (ty - cam.y) * Math.min(1, dt * 4);
}

function frame(t) {
  const dt = Math.min(0.05, (t - (frame.last || t)) / 1000 || 0.016);
  frame.last = t;
  update(dt);
  renderer.drawWorld(ctx, game, cam);
  renderer.drawHUD(ctx, game);
  requestAnimationFrame(frame);
}

// Touch buttons: steer left/right bottom-left, gas/brake bottom-right.
const touchButtons = [
  { id: 'left', label: '◀', x: 90, y: 0, r: 42 },
  { id: 'right', label: '▶', x: 190, y: 0, r: 42 },
  { id: 'down', label: '▼', x: 0, y: 0, r: 42 },
  { id: 'up', label: '▲', x: 0, y: 0, r: 42 },
];
function layoutTouch() {
  const H = canvas.height;
  touchButtons[0].y = H - 70; touchButtons[1].y = H - 70;
  touchButtons[2].x = canvas.width - 190; touchButtons[2].y = H - 70;
  touchButtons[3].x = canvas.width - 90; touchButtons[3].y = H - 70;
}
function bindTouch() {
  canvas.addEventListener('pointerdown', (e) => {
    showTouch = true;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    for (const b of touchButtons) {
      if (Math.hypot(x - b.x, y - b.y) < b.r) {
        b.active = true;
        input.touch[b.id] = true;
        input.refresh();
        canvas.setPointerCapture(e.pointerId);
      }
    }
    audio.unlock();
  });
  const release = (e) => {
    for (const b of touchButtons) {
      if (b.active) { b.active = false; input.touch[b.id] = false; }
    }
    input.refresh();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
}

function resize() {
  canvas.width = Math.min(window.innerWidth, HUD.canvasWidth);
  canvas.height = Math.min(window.innerHeight, HUD.canvasHeight);
  layoutTouch();
}
window.addEventListener('resize', resize);
resize();
bindTouch();
resetRace();

const game = {
  get state() { return state; },
  get cars() { return cars; },
  get track() { return track; },
  get time() { return time; },
  get countdown() { return countdownShown; },
  get toast() { return toast; },
  get toastTime() { return toastTime; },
  get results() { return results; },
  get resultsTitle() { return resultsTitle; },
  get showTouch() { return showTouch; },
  get touchButtons() { return touchButtons; },
  particles,
  start: startCountdown,
  reset: resetRace,
};

// Deterministic screenshot setups, then the loop.
if (shotMode) {
  if (shotMode === 'menu') { resetRace(); state = 'menu'; }
  else if (shotMode === 'start') { resetRace(); state = 'countdown'; countdownShown = '3'; countdownT = 2.9; }
  else placeForShots();
}
requestAnimationFrame((t) => {
  frame(t);
  window.__shotReady = true;
  window.__game = game;
});
window.__game = game;
