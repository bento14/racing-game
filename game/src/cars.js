// Solaris Ridge GP — the cars: arcade physics with a drift feel, the
// rival drivers who chase the racing line, brake for corners and keep
// the pack honest with rubber-banding, and the boost pads on the road.

import {
  ROAD_HALF, FENCE_DIST, BOOST_TOP_BONUS, BOOST_DRAIN, BOOST_REFILL,
  BAND_BEHIND, BAND_AHEAD, PAD_KICK, PAD_REFILL,
} from "./config.js";
import { locateOnTrack, pointAhead, bendAhead, gridSpot } from "./track.js";

const CAR_RADIUS = 26;

export function spawnCar(spec, circuit, slot, across, isPlayer) {
  const spot = gridSpot(circuit, slot, across);
  return {
    name: spec.name,
    paint: spec.paint,
    trim: spec.trim || "#1c1c22",
    topSpeed: spec.topSpeed,
    baseTop: spec.topSpeed,
    accel: spec.accel,
    grip: spec.grip,
    steer: spec.steer || 1,
    nerve: spec.nerve || 0.9,
    isPlayer: !!isPlayer,
    x: spot.x,
    y: spot.y,
    angle: spot.angle,
    speed: 0,
    lat: 0,
    boost: 100,
    boosting: false,
    padBoost: 0,
    sliding: false,
    scraping: false,
    dusty: false,
    offRoad: false,
    index: spot.index,
    // Behind the line, so lap one begins at the line itself, not before it.
    dist: -spot.back,
    lap: 1,
    finished: false,
    finishTime: 0,
    padFlash: 0,
    wrongWay: 0,
    wobble: Math.random() * Math.PI * 2,
    lane: across,
    lastDelta: 0,
    lastPad: -1,
  };
}

// One physics step. `drive` carries throttle/brake/steer/boost in -1..1.
export function stepCar(car, drive, dt, circuit) {
  const boosting = drive.boost && car.boost > 1 && car.speed > 60;
  car.boosting = boosting;
  if (boosting) car.boost = Math.max(0, car.boost - BOOST_DRAIN * dt);
  else car.boost = Math.min(100, car.boost + BOOST_REFILL * dt);
  if (car.padBoost > 0) car.padBoost = Math.max(0, car.padBoost - dt);

  const ceiling =
    car.topSpeed + (boosting ? BOOST_TOP_BONUS : 0) + (car.padBoost > 0 ? PAD_KICK : 0);
  if (drive.throttle > 0) {
    car.speed += car.accel * (boosting ? 1.35 : 1) * drive.throttle * dt;
  }
  if (drive.brake > 0) {
    car.speed -= 640 * drive.brake * dt;
  }
  // Drag grows with speed; reversing is slow and capped.
  car.speed -= car.speed * 0.22 * dt + Math.sign(car.speed) * 26 * dt * (car.speed !== 0 ? 1 : 0);
  if (car.speed < -170) car.speed = -170;

  // Steering bites less the faster you go, more the grippier the car.
  const spd = Math.abs(car.speed);
  const turnRate =
    2.4 * car.steer * Math.min(1, spd / 240 + 0.25) * (1 - Math.min(0.45, (spd / ceiling) * 0.5));
  car.angle += drive.steer * turnRate * dt * Math.sign(car.speed || 1);

  // Lateral slide: hard steering at speed builds it, grip bleeds it off.
  car.lat += drive.steer * spd * 0.9 * dt * (spd > 300 ? 1 : 0.35);
  car.lat *= Math.exp(-3.4 * car.grip * dt);
  if (Math.abs(car.lat) > 240) car.lat = Math.sign(car.lat) * 240;
  car.sliding = Math.abs(car.lat) > 95 && spd > 320;

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const nx = -fy;
  const ny = fx;
  const vx = fx * car.speed + nx * car.lat;
  const vy = fy * car.speed + ny * car.lat;

  // Where are we relative to the ribbon?
  const loc = locateOnTrack(circuit, car.x, car.y, car.index);
  car.index = loc.index;
  car.offRoad = loc.off > ROAD_HALF + 10;
  if (car.offRoad) {
    car.speed *= Math.exp(-0.9 * dt);
    if (car.speed > car.topSpeed * 0.58) car.speed = car.topSpeed * 0.58;
    car.dusty = spd > 150;
  } else {
    car.dusty = false;
  }

  car.x += vx * dt;
  car.y += vy * dt;

  // Boost pads: crossing one fires a kick and refills the nitro meter.
  // A pad only fires again once the car has driven well clear of it,
  // so it pays once per lap, never twice in a row.
  for (let p = 0; p < circuit.pads.length; p++) {
    const pad = circuit.pads[p];
    const d = Math.abs(car.dist - pad.dist);
    const wrapped = Math.min(d, circuit.length - d);
    if (car.lastPad === p && wrapped > 300) car.lastPad = -1;
    if (wrapped < 60 && car.lastPad !== p) {
      car.lastPad = p;
      car.padBoost = 1.1;
      car.boost = Math.min(100, car.boost + PAD_REFILL);
      car.padFlash = 1;
    }
  }
  if (car.padFlash > 0) car.padFlash -= dt * 2;

  // The fence: clamp back onto the verge, bleed speed, throw sparks.
  const loc2 = locateOnTrack(circuit, car.x, car.y, car.index);
  car.index = loc2.index;
  car.scraping = false;
  if (loc2.off > FENCE_DIST) {
    const c = circuit.centre[loc2.index];
    const dx = car.x - c[0];
    const dy = car.y - c[1];
    const d = Math.hypot(dx, dy) || 1;
    car.x = c[0] + (dx / d) * FENCE_DIST;
    car.y = c[1] + (dy / d) * FENCE_DIST;
    if (spd > 220) {
      car.speed *= 0.985;
      car.speed *= Math.exp(-1.5 * dt);
      car.scraping = true;
    }
    car.lat *= 0.5;
  }

  if (car.speed > ceiling) car.speed = ceiling;
  return loc2;
}

// Keep a car's continuous distance along the loop, handling the wrap.
export function advanceDistance(car, circuit) {
  const now = circuit.dist[car.index];
  const prev = ((car.dist % circuit.length) + circuit.length) % circuit.length;
  let delta = now - prev;
  if (delta > circuit.length / 2) delta -= circuit.length;
  if (delta < -circuit.length / 2) delta += circuit.length;
  car.dist += delta;
  car.lastDelta = delta;
  // Before the line the car is still on lap one; after it, laps count up.
  car.lap = car.dist < 0 ? 1 : Math.floor(car.dist / circuit.length) + 1;
  if (delta < -2) car.wrongWay += 1;
  else if (car.wrongWay > 0) car.wrongWay = Math.max(0, car.wrongWay - 2);
  return delta;
}

// The rival brain: aim at a point up the road, brake when the bend ahead
// is sharp, and boost down a straight when the pack is close.
export function driveAI(car, circuit, playerDist, dt, time) {
  const look = 130 + Math.abs(car.speed) * 0.55;
  const target = pointAhead(circuit, car.index, look);
  // Each rival holds its own line across the road, wandering gently.
  const h = circuit.heading[car.index];
  const wander = Math.sin(time * 0.45 + car.wobble) * 26 * car.nerve;
  const tx = target[0] + -Math.sin(h) * (car.lane + wander);
  const ty = target[1] + Math.cos(h) * (car.lane + wander);
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const bend = bendAhead(circuit, car.index, 190);
  const cornerCap = 560 - Math.min(300, bend * 620);
  let throttle = 1;
  let brake = 0;
  if (Math.abs(car.speed) > cornerCap * car.nerve + 60) brake = 1;
  if (Math.abs(diff) > 0.9) {
    throttle = 0.35;
    if (Math.abs(car.speed) > 300) brake = 0.6;
  }
  // Rubber-band: a rival left behind finds a little extra, a runaway
  // leader eases off, so the field stays close for a whole race.
  const gap = playerDist - car.dist;
  let topScale = 1;
  if (gap > 260) topScale = BAND_BEHIND;
  else if (gap < -420) topScale = BAND_AHEAD;
  car.topSpeed = car.baseTop * topScale;
  const boost = bend < 0.25 && car.boost > 55 && Math.abs(car.speed) > 380 && gap > 40;
  return { throttle, brake, steer, boost };
}

// Cars are circles: push overlapping pairs apart and trade a little speed.
export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR_RADIUS * 2 - 4;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        const swap = a.speed * 0.12;
        a.speed -= swap;
        b.speed += swap * 0.5;
        a.lat += ux * 40;
        b.lat -= ux * 40;
      }
    }
  }
}

// Rank the field by continuous distance; finished cars keep their order.
export function rankField(cars, lapsToWin, trackLen) {
  const scored = cars.map((c) => ({
    car: c,
    score: c.finished ? 1e9 - c.finishTime : c.dist,
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.car);
}
