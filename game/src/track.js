// Track geometry: Catmull-Rom spline through the control points, sampled into
// a closed loop, plus the queries the cars and the renderer need:
// nearest sample, distance from centreline, gates, boost pads.
import { TRACK_POINTS, TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  const per = TRACK.samples / n;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const count = Math.round(per);
    for (let k = 0; k < count; k++) {
      samples.push(catmullRom(p0, p1, p2, p3, k / count));
    }
  }
  // Tangent angle and curvature at every sample, for steering and AI braking.
  const total = samples.length;
  const angle = new Float64Array(total);
  const curve = new Float64Array(total);
  for (let i = 0; i < total; i++) {
    const a = samples[(i - 1 + total) % total], b = samples[(i + 1) % total];
    angle[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
    let d = angle[(i + 1) % total] - angle[(i - 1 + total) % total];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    curve[i] = d;
  }
  // Cumulative length, for speed-invariant progress.
  const cum = new Float64Array(total + 1);
  for (let i = 1; i <= total; i++) {
    const a = samples[i - 1], b = samples[i % total];
    cum[i] = cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = cum[total];
  // Gates: fractions of the loop; gate 0 is the start/finish line.
  const gates = [];
  for (let g = 0; g < TRACK.gates; g++) gates.push(Math.floor((g / TRACK.gates) * total));
  const boosts = TRACK.boostPads.map((f) => Math.floor(f * total));
  return { samples, angle, curve, cum, length, total, gates, boosts };
}

// Nearest sample index to (x, y), searching locally around a hint index.
// The loop is closed, so the search wraps.
export function nearestSample(track, x, y, hint) {
  const { samples, total } = track;
  let best = hint, bestD = Infinity;
  for (let o = -48; o <= 48; o++) {
    const i = (((hint + o) % total) + total) % total;
    const dx = samples[i][0] - x, dy = samples[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport / reset), fall back to a full scan.
  if (bestD > 120 * 120) {
    for (let i = 0; i < total; i++) {
      const dx = samples[i][0] - x, dy = samples[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed lateral offset from the centreline at sample i (positive = left).
export function lateralOffset(track, x, y, i) {
  const p = track.samples[i];
  const a = track.angle[i];
  const dx = x - p[0], dy = y - p[1];
  return -dx * Math.sin(a) + dy * Math.cos(a);
}

export function pointAt(track, i) {
  const n = track.total;
  return track.samples[((i % n) + n) % n];
}

export function angleAt(track, i) {
  const n = track.total;
  return track.angle[((i % n) + n) % n];
}
