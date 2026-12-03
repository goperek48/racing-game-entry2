// AI drivers: follow the racing line, brake for sharp corners, nudge around
// slower cars, and get a small rubber-band push when far behind the player.
import { TRACK } from './config.js';
import { pointAt, angleAt } from './track.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// How sharp the track is ahead of sample i (max |curvature| over the lookahead).
function cornerAhead(track, i, span) {
  let m = 0;
  for (let k = 0; k < span; k++) {
    const c = Math.abs(track.curve[(i + k) % track.total]);
    if (c > m) m = c;
  }
  return m;
}

export function driveAI(car, cars, track, player, rng, dt) {
  if (car.finished) return { throttle: 0, steer: 0, drift: false };
  const look = 26 + Math.abs(car.speed) * 0.055;
  const targetIdx = Math.floor(car.sample + look) % track.total;
  const target = pointAt(track, targetIdx);

  // Racing line: hug the inside of the coming corner.
  const aheadCurve = cornerAhead(track, car.sample, 34);
  const side = Math.sign(track.curve[(car.sample + 40) % track.total] || 1);
  const lineOffset = Math.abs(aheadCurve) > 0.03 ? -side * TRACK.halfWidth * 0.35 : 0;
  const tx = target[0] + -Math.sin(angleAt(track, targetIdx)) * lineOffset;
  const ty = target[1] + Math.cos(angleAt(track, targetIdx)) * lineOffset;

  // Steer clear of a car directly ahead.
  let avoid = 0;
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x, dy = other.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 70 && d > 1) {
      const fwd = Math.cos(car.angle) * dx + Math.sin(car.angle) * dy;
      if (fwd > 0) {
        const lat = -Math.sin(car.angle) * dx + Math.cos(car.angle) * dy;
        avoid += (lat > 0 ? -1 : 1) * (1 - d / 70) * 0.9;
      }
    }
  }

  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let steer = angleDiff(wantAngle, car.angle) * 2.2 + avoid;
  steer = Math.max(-1, Math.min(1, steer));

  // Brake for a sharp corner ahead; otherwise flat out. Rubber-band:
  // a little extra pace when trailing the player by a lot.
  const cornerSpeed = 560 - Math.min(260, aheadCurve * 6000);
  let targetSpeed = Math.min(560 * car.driver.skill, Math.max(240, cornerSpeed));
  if (player && !player.finished) {
    const gap = player.totalProgress - car.totalProgress;
    if (gap > track.length * 0.5) targetSpeed *= 1.06;
    if (gap < -track.length * 0.5) targetSpeed *= 0.96;
  }
  const throttle = car.speed < targetSpeed ? 1 : (car.speed > targetSpeed + 60 ? -0.4 : 0);
  // AI drivers do not drift: sliding wide costs more time than it saves.
  return { throttle, steer, drift: false };
}
