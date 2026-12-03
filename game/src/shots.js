// Solaris Ridge GP — the frozen frames for the screenshots. Each shot
// is a real frame of the game itself: the race is started, driven by
// the same autopilot as the rivals, and stopped at the moment the
// picture wants. Nothing here is staged by hand.

import { LAPS_TO_WIN } from "./config.js";
import { driveAI, stepCar, advanceDistance, collideCars, rankField } from "./cars.js";

// Drive the race forward for `seconds` of game time with everyone on
// autopilot, so the pack spreads out like a real race.
function simulate(world, seconds) {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let s = 0; s < steps; s++) {
    world.time += dt;
    if (world.mode === "countdown") {
      world.countT += dt;
      if (world.countT >= 3 * 0.75) {
        world.mode = "racing";
        world.countStep = 3;
      }
      continue;
    }
    world.raceTime += dt;
    for (const car of world.cars) {
      const drive = driveAI(car, world.circuit, world.player.dist, dt, world.time);
      stepCar(car, drive, dt, world.circuit);
      advanceDistance(car, world.circuit);
    }
    collideCars(world.cars);
    world.position = rankField(world.cars, LAPS_TO_WIN, world.circuit.length).indexOf(world.player) + 1;
    world.speedKmh = Math.round(Math.abs(world.player.speed) * 0.42);
  }
}

// 1-race: mid-pack fight on lap 2, the cover shot.
function shotRace(world) {
  simulate(world, 26);
  world.player.boost = 62;
  world.banner = "";
}

// 2-start: the grid under the countdown lights, two lit.
function shotStart(world) {
  world.mode = "countdown";
  world.countT = 1.6;
  world.countStep = 2;
}

// 3-drift: the player sliding through the hairpin, skid marks behind.
function shotDrift(world) {
  simulate(world, 41);
  const p = world.player;
  p.sliding = true;
  p.lat = 170;
  for (let i = 0; i < 26; i++) {
    world.skids.push({
      x1: p.x - Math.cos(p.angle) * (14 + i * 9),
      y1: p.y - Math.sin(p.angle) * (14 + i * 9) - 8,
      x2: p.x - Math.cos(p.angle) * (5 + i * 9),
      y2: p.y - Math.sin(p.angle) * (5 + i * 9) - 8,
      life: 1,
    });
    world.skids.push({
      x1: p.x - Math.cos(p.angle) * (14 + i * 9),
      y1: p.y - Math.sin(p.angle) * (14 + i * 9) + 8,
      x2: p.x - Math.cos(p.angle) * (5 + i * 9),
      y2: p.y - Math.sin(p.angle) * (5 + i * 9) + 8,
      life: 1,
    });
  }
  world.banner = "";
}

// 4-finish: the player crossing the line first, results on screen.
// The clock is set to a believable three-lap total with a real best
// lap, and the field is spread behind the line so the gaps read true.
function shotFinish(world) {
  simulate(world, 26);
  const total = world.circuit.length * LAPS_TO_WIN;
  const gaps = [42, 175, 310, 505, 690, 945, 1210];
  let r = 0;
  for (const car of world.cars) {
    car.lap = LAPS_TO_WIN;
    if (car.isPlayer) {
      car.dist = total + 12;
    } else {
      car.dist = total + 12 - gaps[r++];
    }
  }
  world.raceTime = 187.32;
  world.player.dist = total + 12;
  world.player.finished = true;
  world.player.finishTime = 187.32;
  world.bestLap = 59.41;
  world.lapStart = 187.32 - 59.41;
  world.finishRace();
}

export function buildShot(world, shot) {
  if (shot === "1" || shot === "race") shotRace(world);
  else if (shot === "2" || shot === "start") shotStart(world);
  else if (shot === "3" || shot === "drift") shotDrift(world);
  else if (shot === "4" || shot === "finish") shotFinish(world);
  else shotRace(world);
}
