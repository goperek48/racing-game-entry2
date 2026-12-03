// All canvas drawing: the paddy-field world, the track, the cars, and the HUD.
// The world is pre-rendered once to an offscreen canvas; only cars, particles
// and the HUD are drawn every frame.
import { WORLD, TRACK, CAR, DRIVERS, HUD } from './config.js';
import { mulberry32 } from './rng.js';

const PADDY_COLORS = ['#5d8a3c', '#6d9a45', '#7fae4e', '#8f9a3f', '#a8a04a', '#c2a44e'];
const WATER_COLORS = ['#3f7fa8', '#4a8fb8', '#35708f'];

export function createRenderer(seed) {
  const rng = mulberry32(seed);
  const bg = document.createElement('canvas');
  bg.width = WORLD.width; bg.height = WORLD.height;
  const b = bg.getContext('2d');

  // Dusk ground.
  const g = b.createLinearGradient(0, 0, WORLD.width, WORLD.height);
  g.addColorStop(0, '#7c9a4e'); g.addColorStop(0.55, '#6d8a44'); g.addColorStop(1, '#5c7a3e');
  b.fillStyle = g; b.fillRect(0, 0, WORLD.width, WORLD.height);

  // Rice-paddy patchwork: rows of flooded fields in greens and golds.
  for (let y = 40; y < WORLD.height - 40; y += 86) {
    for (let x = 30; x < WORLD.width - 30; x += 118) {
      if (rng() < 0.18) continue;
      const w = 96 + rng() * 26, h = 64 + rng() * 22;
      b.fillStyle = PADDY_COLORS[(rng() * PADDY_COLORS.length) | 0];
      b.globalAlpha = 0.85;
      b.fillRect(x, y, w, h);
      b.globalAlpha = 1;
      // Water sheen on some paddies.
      if (rng() < 0.4) {
        b.fillStyle = WATER_COLORS[(rng() * WATER_COLORS.length) | 0];
        b.globalAlpha = 0.5;
        b.fillRect(x + 6, y + 8, w - 12, h - 16);
        b.globalAlpha = 1;
      }
      // Crop rows.
      b.strokeStyle = 'rgba(30,50,20,0.25)';
      b.lineWidth = 2;
      for (let r = y + 12; r < y + h - 6; r += 11) {
        b.beginPath(); b.moveTo(x + 6, r); b.lineTo(x + w - 6, r); b.stroke();
      }
    }
  }

  // Irrigation channels.
  b.strokeStyle = '#3f7fa8'; b.lineWidth = 10; b.globalAlpha = 0.9;
  b.beginPath(); b.moveTo(0, 180); b.bezierCurveTo(600, 150, 1500, 210, WORLD.width, 170); b.stroke();
  b.beginPath(); b.moveTo(0, 1560); b.bezierCurveTo(700, 1520, 1600, 1580, WORLD.width, 1530); b.stroke();
  b.globalAlpha = 1;

  // Palm clusters and huts, scattered away from the track centre.
  for (let i = 0; i < 90; i++) {
    const x = 40 + rng() * (WORLD.width - 80), y = 40 + rng() * (WORLD.height - 80);
    if (rng() < 0.72) {
      b.fillStyle = '#2c4d22';
      b.beginPath(); b.arc(x, y, 9 + rng() * 6, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#3f6b2e';
      b.beginPath(); b.arc(x - 4, y - 4, 6 + rng() * 4, 0, Math.PI * 2); b.fill();
    } else {
      b.fillStyle = '#8a6a44'; b.fillRect(x - 14, y - 10, 28, 20);
      b.fillStyle = '#a83c2a';
      b.beginPath(); b.moveTo(x - 18, y - 10); b.lineTo(x, y - 24); b.lineTo(x + 18, y - 10); b.closePath(); b.fill();
    }
  }

  // Sunset glow in the top-left corner.
  const sun = b.createRadialGradient(240, 140, 10, 240, 140, 560);
  sun.addColorStop(0, 'rgba(255,190,90,0.5)');
  sun.addColorStop(1, 'rgba(255,190,90,0)');
  b.fillStyle = sun; b.fillRect(0, 0, 900, 700);

  return {
    // Full world draw, camera centred on (cx, cy) at the given zoom.
    drawWorld(ctx, game, cam) {
      const { canvas } = ctx;
      ctx.save();
      ctx.fillStyle = '#5c7a3e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      ctx.drawImage(bg, 0, 0);
      drawTrack(ctx, game.track);
      game.particles.draw(ctx);
      for (const car of game.cars) drawCar(ctx, car, game.time);
      ctx.restore();
    },
    drawHUD(ctx, game) {
      drawHUD(ctx, game);
    },
  };
}

function trackPath(ctx, track) {
  ctx.beginPath();
  const s = track.samples;
  ctx.moveTo(s[0][0], s[0][1]);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0], s[i][1]);
  ctx.closePath();
}

function drawTrack(ctx, track) {
  // Asphalt ribbon.
  trackPath(ctx, track);
  ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  // Edge lines: a slightly wider pale ribbon drawn behind the asphalt,
  // so it shows as a light border on both sides of the track.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  trackPath(ctx, track);
  ctx.strokeStyle = '#f2ead8'; ctx.lineWidth = TRACK.halfWidth * 2 + 8; ctx.stroke();
  ctx.restore();
  // Centre dashes.
  ctx.save();
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(240,235,210,0.75)'; ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]); ctx.stroke();
  ctx.restore();
  // Red/white curbs on the sharp corners.
  ctx.save();
  for (let i = 0; i < track.total; i += 6) {
    if (Math.abs(track.curve[i]) < 0.055) continue;
    const p = track.samples[i], a = track.angle[i];
    const nx = -Math.sin(a), ny = Math.cos(a);
    const side = track.curve[i] > 0 ? 1 : -1;
    const cx = p[0] + nx * side * (TRACK.halfWidth + 3);
    const cy = p[1] + ny * side * (TRACK.halfWidth + 3);
    ctx.fillStyle = ((i / 6) | 0) % 2 === 0 ? '#d33' : '#f2ead8';
    ctx.fillRect(cx - 6, cy - 6, 12, 12);
  }
  ctx.restore();
  // Boost pads: cyan chevrons across the track.
  for (const bi of track.boosts) {
    const p = track.samples[bi], a = track.angle[bi];
    ctx.save();
    ctx.translate(p[0], p[1]); ctx.rotate(a);
    ctx.fillStyle = 'rgba(90,220,255,0.85)';
    for (const off of [-22, 0, 22]) {
      ctx.beginPath();
      ctx.moveTo(off - 10, -34); ctx.lineTo(off + 8, 0); ctx.lineTo(off - 10, 34);
      ctx.lineTo(off + 2, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Start/finish: checkered band across the track.
  const sp = track.samples[0], sa = track.angle[0];
  ctx.save();
  ctx.translate(sp[0], sp[1]); ctx.rotate(sa + Math.PI / 2);
  for (let r = -2; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f2e8';
      ctx.fillRect(c * 14 - 56, r * 9, 14, 9);
    }
  }
  ctx.restore();
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(2, 4, CAR.length / 2 + 2, CAR.width / 2 + 2, car.angle, 0, Math.PI * 2); ctx.fill();
  // Headlight cones at speed (dusk race).
  if (Math.abs(car.speed) > 60) {
    const grad = ctx.createRadialGradient(CAR.length / 2, 0, 4, CAR.length / 2 + 60, 0, 90);
    grad.addColorStop(0, 'rgba(255,240,170,0.30)');
    grad.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(CAR.length / 2, -8); ctx.lineTo(CAR.length / 2 + 95, -34);
    ctx.lineTo(CAR.length / 2 + 95, 34); ctx.lineTo(CAR.length / 2, 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.rotate(car.angle);
  // Body.
  ctx.fillStyle = car.driver.dark;
  roundRect(ctx, -CAR.length / 2 - 2, -CAR.width / 2 - 2, CAR.length + 4, CAR.width + 4, 8);
  ctx.fill();
  ctx.fillStyle = car.driver.color;
  roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
  ctx.fill();
  // Cockpit + windshield.
  ctx.fillStyle = '#1c2733';
  roundRect(ctx, -4, -CAR.width / 2 + 4, 12, CAR.width - 8, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  roundRect(ctx, 8, -CAR.width / 2 + 4, 5, CAR.width - 8, 2);
  ctx.fill();
  // Number on the roof.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(car.driver.number), -8, 0);
  // Boost flame.
  if (car.boost > 0) {
    ctx.fillStyle = '#7df3ff';
    ctx.beginPath();
    ctx.moveTo(-CAR.length / 2, -6); ctx.lineTo(-CAR.length / 2 - 16 - Math.random() * 10, 0);
    ctx.lineTo(-CAR.length / 2, 6); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Name tag above AI cars when close to the player (keeps the field readable).
  if (!car.driver.human && car.nearPlayer) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(car.driver.name).width + 10;
    roundRect(ctx, car.x - w / 2, car.y - 34, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(car.driver.name, car.x, car.y - 25);
  }
  // Finish flag marker.
  if (car.finished) {
    ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🏁', car.x, car.y - 30);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHUD(ctx, game) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const player = game.cars[0];
  ctx.textBaseline = 'alphabetic';

  // Top bar: lap, position, time.
  ctx.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(ctx, 14, 12, 250, 54, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TRACK.laps)}/${TRACK.laps}`, 28, 38);
  ctx.font = '15px sans-serif'; ctx.fillStyle = '#ffd76a';
  ctx.fillText(`TIME ${fmtTime(game.time)}`, 28, 58);

  ctx.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(ctx, W / 2 - 70, 12, 140, 54, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${ordinal(player.place)} / ${game.cars.length}`, W / 2, 40);
  ctx.font = '12px sans-serif'; ctx.fillStyle = '#ffd76a';
  ctx.fillText('POSITION', W / 2, 58);

  // Speedo bottom-right.
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  ctx.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(ctx, W - 190, H - 78, 176, 64, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${kmh}`, W - 62, H - 34);
  ctx.font = '13px sans-serif'; ctx.fillStyle = '#ffd76a';
  ctx.fillText('km/h', W - 28, H - 34);
  ctx.fillStyle = '#333'; ctx.fillRect(W - 176, H - 24, 148, 8);
  ctx.fillStyle = player.boost > 0 ? '#7df3ff' : '#f2a007';
  ctx.fillRect(W - 176, H - 24, 148 * Math.min(1, Math.abs(player.speed) / CAR.maxSpeed), 8);

  // Minimap bottom-left.
  drawMinimap(ctx, game, 20, H - 138, 150, 118);

  // Off-track warning.
  if (player.offTrack && game.state === 'racing') {
    ctx.fillStyle = '#ffb03a'; ctx.textAlign = 'center';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('MUD! BACK ON THE TRACK!', W / 2, 110);
  }

  // Centre banners by state.
  if (game.state === 'menu') {
    ctx.fillStyle = 'rgba(10,12,18,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 64px sans-serif';
    ctx.fillText('PADDY RUSH', W / 2, H / 2 - 90);
    ctx.fillStyle = '#fff'; ctx.font = '22px sans-serif';
    ctx.fillText('Balapan senja di sawah — 3 lap, 7 mobil, rebut garis finis.', W / 2, H / 2 - 48);
    ctx.font = 'bold 20px sans-serif'; ctx.fillStyle = '#7df3ff';
    ctx.fillText('ENTER — mulai balapan', W / 2, H / 2 + 8);
    ctx.fillStyle = '#ddd'; ctx.font = '16px sans-serif';
    ctx.fillText('↑/W gas   ↓/S rem   ←/→ belok   SPASI drift   P jeda   M bisu', W / 2, H / 2 + 44);
    ctx.fillText('Boost biru di trek = ngebut. Lumpur di luar trek = lambat.', W / 2, H / 2 + 70);
  } else if (game.state === 'countdown') {
    ctx.textAlign = 'center';
    const n = game.countdown;
    ctx.fillStyle = n === 'GO!' ? '#7ac74f' : '#ffd76a';
    ctx.font = 'bold 110px sans-serif';
    ctx.fillText(n, W / 2, H / 2 + 20);
    ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif';
    ctx.fillText('Siap-siap…', W / 2, H / 2 + 70);
  } else if (game.state === 'paused') {
    ctx.fillStyle = 'rgba(10,12,18,0.6)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('JEDA — tekan P', W / 2, H / 2);
  } else if (game.state === 'finished') {
    ctx.fillStyle = 'rgba(10,12,18,0.72)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 40px sans-serif';
    ctx.fillText(game.resultsTitle, W / 2, 120);
    ctx.font = '18px sans-serif'; ctx.fillStyle = '#fff';
    game.results.forEach((r, i) => {
      const y = 168 + i * 34;
      ctx.fillStyle = i === 0 ? '#ffd76a' : '#fff';
      ctx.font = i === 0 ? 'bold 20px sans-serif' : '18px sans-serif';
      ctx.fillText(`${ordinal(i + 1)}   ${r.driver.name}   ${r.time ? fmtTime(r.time) : '—'}`, W / 2, y);
    });
    ctx.fillStyle = '#7df3ff'; ctx.font = '16px sans-serif';
    ctx.fillText('ENTER — balapan lagi', W / 2, 168 + game.results.length * 34 + 24);
  }

  // Toast message (FINAL LAP, etc).
  if (game.toast && game.toastTime > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 30px sans-serif';
    ctx.fillText(game.toast, W / 2, 150);
  }

  // Touch buttons (shown when the pointer is used).
  if (game.showTouch) {
    drawTouch(ctx, game);
  }
}

function drawMinimap(ctx, game, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 10); ctx.fill();
  const sx = w / WORLD.width, sy = h / WORLD.height;
  ctx.strokeStyle = '#e8e4d8'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  const s = game.track.samples;
  ctx.moveTo(x + s[0][0] * sx, y + s[0][1] * sy);
  for (let i = 1; i < s.length; i += 4) ctx.lineTo(x + s[i][0] * sx, y + s[i][1] * sy);
  ctx.closePath(); ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(x + car.x * sx, y + car.y * sy, car.driver.human ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.driver.human) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
}

function drawTouch(ctx, game) {
  const H = ctx.canvas.height;
  const btns = game.touchButtons;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const b of btns) {
    ctx.fillStyle = b.active ? 'rgba(255,215,106,0.55)' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif';
    ctx.fillText(b.label, b.x, b.y + 1);
  }
  ctx.textBaseline = 'alphabetic';
}

export function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export { HUD };
