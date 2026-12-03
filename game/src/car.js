// Car physics: one car, player or AI. Position, heading and speed are the
// state; steering, grip and surface come from the track.
import { CAR, TRACK } from './config.js';
import { nearestSample, lateralOffset } from './track.js';

export function makeCar(driver, track, gridSlot, gridTotal) {
  const startIdx = 0;
  const p = track.samples[startIdx];
  const a = track.angle[startIdx];
  // Grid: two columns behind the line, slot 0 at the front.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2 === 0 ? -1 : 1;
  const back = 46 + row * 52;
  const side = col * 30;
  const x = p[0] - Math.cos(a) * back - Math.sin(a) * side;
  const y = p[1] - Math.sin(a) * back + Math.cos(a) * side;
  // The grid sits just behind the line: the nearest sample is near the end
  // of the loop, mapped to a small negative so progress starts at ~0.
  const spawn = nearestSample(track, x, y, startIdx).index;
  const mapped = spawn > track.total / 2 ? spawn - track.total : spawn;
  return {
    driver, x, y, angle: a, speed: 0,
    sample: spawn, distFromCentre: side, offTrack: false,
    lap: 1, nextGate: 1, progress: 0, finished: false, finishTime: 0,
    boost: 0, drift: false, skidding: false, bumped: 0,
    totalProgress: 0, // laps completed * length + distance along lap
    place: gridSlot + 1,
    unwrapped: mapped,
    lapStart: mapped,
    startOffset: mapped,
  };
}

// Advance one car by dt seconds. ctrl: {throttle -1..1, steer -1..1, drift bool}
export function stepCar(car, ctrl, dt, track) {
  if (car.finished) {
    car.speed *= Math.max(0, 1 - 2.2 * dt);
  } else {
    const onTrack = Math.abs(car.distFromCentre) < TRACK.halfWidth;
    car.offTrack = !onTrack;
    const maxSpd = (onTrack ? CAR.maxSpeed : CAR.offTrackMax) * car.driver.skill;
    const accel = CAR.accel * (onTrack ? 1 : CAR.offTrackAccel) * car.driver.skill;
    if (ctrl.throttle > 0) car.speed += accel * ctrl.throttle * dt;
    else if (ctrl.throttle < 0) {
      // Braking while rolling forward, reversing once stopped.
      if (car.speed > 5) car.speed -= CAR.brake * dt;
      else car.speed += CAR.reverseAccel * ctrl.throttle * dt;
    }
    if (car.boost > 0) {
      car.boost -= dt;
      car.speed += CAR.boostAdd * dt * 1.2;
    }
    // Drag + rolling resistance.
    car.speed -= car.speed * 0.28 * dt;
    // Hard cap: a boost pad lifts the ceiling, it never lets speed run away.
    const cap = maxSpd + (car.boost > 0 ? 280 : 0);
    if (car.speed > cap) car.speed = cap;
    if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
    if (Math.abs(car.speed) < 4 && ctrl.throttle === 0) car.speed = 0;
  }

  // Steering: less effective at a standstill, sharper with the handbrake.
  const spd = Math.abs(car.speed);
  const steerAuthority = Math.min(1, spd / 170);
  const driftFactor = ctrl.drift && spd > 140 ? 1.45 : 1;
  car.angle += ctrl.steer * CAR.steerRate * steerAuthority * driftFactor * dt * Math.sign(car.speed || 1);

  // Velocity: mostly along the heading, with lateral slide that grip damps.
  const vx = Math.cos(car.angle) * car.speed;
  const vy = Math.sin(car.angle) * car.speed;
  const lat = -vx * Math.sin(car.angle) + vy * Math.cos(car.angle);
  const grip = ctrl.drift ? CAR.grip * 0.45 : CAR.grip;
  const latDamped = lat * Math.exp(-grip * dt);
  const fwd = vx * Math.cos(car.angle) + vy * Math.sin(car.angle);
  const nx = Math.cos(car.angle) * fwd - Math.sin(car.angle) * latDamped;
  const ny = Math.sin(car.angle) * fwd + Math.cos(car.angle) * latDamped;
  car.x += nx * dt;
  car.y += ny * dt;
  car.skidding = Math.abs(latDamped) > 130 && spd > 200;
  car.drift = !!ctrl.drift && spd > 140;

  // Track position + lap/gate logic. `unwrapped` is the sample index with the
  // loop seam removed, so progress never jumps when the car crosses the line:
  // sample 719 and sample 0 are neighbours, but cum[719] and cum[0] are a
  // whole lap apart, and totalProgress must not flip between them.
  const prevSample = car.sample;
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.distFromCentre = lateralOffset(track, car.x, car.y, car.sample);
  let ds = car.sample - prevSample;
  if (ds > track.total / 2) ds -= track.total;
  if (ds < -track.total / 2) ds += track.total;
  if (Math.abs(ds) < 100) car.unwrapped += ds;
  if (!car.finished) {
    // Gates must be passed in order: 1, 2, 3, then the start line (gate 0)
    // completes the lap. Cutting a corner skips a gate, so the lap does not
    // count until the car comes back around and passes it.
    const gateIdx = car.nextGate % TRACK.gates;
    const gate = track.gates[gateIdx];
    const ahead = (((car.sample - gate) % track.total) + track.total) % track.total;
    if (ahead < 14) {
      if (gateIdx === 0 && car.nextGate >= TRACK.gates) {
        car.lap++;
        car.nextGate = 1;
        car.lapStart = car.unwrapped;
        if (car.lap > TRACK.laps) car.finished = true;
      } else if (gateIdx !== 0) {
        car.nextGate++;
      }
    }
    const lapDist = Math.max(0, Math.min(track.length, ((car.unwrapped - car.lapStart) / track.total) * track.length));
    car.totalProgress = (car.lap - 1) * track.length + lapDist;
    car.progress = lapDist / track.length;
  }
  if (car.bumped > 0) car.bumped -= dt;
}

// Simple circle-vs-circle collision: push apart, scrub a little speed.
export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR.radius * 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (a.speed - b.speed) * 0.25;
        a.speed -= rel; b.speed += rel;
        if (Math.abs(rel) > 30) { a.bumped = 0.25; b.bumped = 0.25; }
      }
    }
  }
}

// Boost pads: a car crossing one gets a push and a sound cue.
export function checkBoost(car, track) {
  if (car.finished || car.boost > 0.15) return false;
  for (const b of track.boosts) {
    const d = Math.abs(((car.sample - b + track.total * 1.5) % track.total));
    if (d < 7 && Math.abs(car.distFromCentre) < TRACK.halfWidth) {
      car.boost = CAR.boostTime;
      return true;
    }
  }
  return false;
}
