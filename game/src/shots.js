// Duskline GP — fixed states for the screenshots, so every picture the
// maker takes is a real render of the game at a chosen moment: the grid
// under the lights, a mid-race pack fight, and the final standings.
// Each state is built from a fixed seed, never from the wall clock.

import { makeRng } from "./rng.js";
import { LAPS_TO_WIN } from "./config.js";

// Run the field forward with the autopilot driving every car, so the
// pack arrives somewhere believable instead of being posed by hand.
export function advanceField(world, steps, dt) {
  for (let i = 0; i < steps; i++) {
    world.tickRace(dt, true);
  }
}

// Build one named screenshot state on a fresh world.
export function buildShot(world, name) {
  const rng = makeRng(name === "race" ? 90210 : name === "finish" ? 5150 : 777);
  if (name === "start") {
    world.beginRace(0, 0);
    world.mode = "countdown";
    world.countT = 0.75 * 2 + 0.2;
    world.countStep = 2;
    return;
  }
  if (name === "race") {
    world.beginRace(0, 0);
    world.mode = "racing";
    world.raceTime = 61.4;
    // The clock is staged mid-race, so stage the lap clock with it.
    world.lapStart = 61.4;
    world.lapRecorded = 1;
    // Let the pack fight for a while, then freeze it mid-corner.
    advanceField(world, 2100, 1 / 60);
    // Drop the player into the middle of the pack for a busy frame,
    // taking over that car's place, speed and heading wholesale.
    const order = world.standingsOrder();
    const mid = order[Math.floor(order.length / 2)];
    if (mid && !mid.isPlayer) {
      const keep = {
        x: world.player.x, y: world.player.y,
        angle: world.player.angle, speed: world.player.speed,
        lat: world.player.lat, index: world.player.index,
        dist: world.player.dist,
      };
      world.player.x = mid.x;
      world.player.y = mid.y;
      world.player.angle = mid.angle;
      world.player.speed = mid.speed;
      world.player.lat = mid.lat;
      world.player.index = mid.index;
      world.player.dist = mid.dist;
      mid.x = keep.x;
      mid.y = keep.y;
      mid.angle = keep.angle;
      mid.speed = keep.speed;
      mid.lat = keep.lat;
      mid.index = keep.index;
      mid.dist = keep.dist;
      // The swap moved both cars' progress, so re-derive lap and place.
      for (const car of [world.player, mid]) {
        car.lap = car.dist < 0 ? 1 : Math.floor(car.dist / world.circuit.length) + 1;
      }
      world.position = world.standingsOrder().indexOf(world.player) + 1;
      world.speedKmh = Math.round(Math.abs(world.player.speed) * 0.42);
    }
    void rng;
    return;
  }
  if (name === "finish") {
    world.beginRace(1, 0);
    world.mode = "racing";
    advanceField(world, 2600, 1 / 60);
    // Hand the player a completed race and believable rival times.
    world.player.dist = world.circuit.length * LAPS_TO_WIN + 40;
    world.player.lap = LAPS_TO_WIN + 1;
    world.player.finished = true;
    world.player.finishTime = 148.62;
    world.raceTime = 148.62;
    world.bestLap = 46.9;
    let t = 149.8;
    for (const car of world.cars) {
      if (car.isPlayer || car.finished) continue;
      car.finished = true;
      car.finishTime = t;
      t += 1.4 + rng() * 2.2;
    }
    world.finishRace();
    return;
  }
  if (name === "select") {
    world.mode = "title";
    world.carIdx = 1;
    world.trackIdx = 1;
    return;
  }
  world.mode = "title";
}
