// Solaris Ridge GP — the race director: game states, the frame loop,
// lap timing, particles and skid marks, and the bridge between the
// menus and the driving. The world object is what the renderer draws.

import {
  VIEW_W, VIEW_H, CAR_ROSTER, RIVALS, CIRCUITS, LAPS_TO_WIN,
  COUNT_LIGHTS, COUNT_STEP, SPEEDO_FACTOR, BOOST_LAP_GIFT,
} from "./config.js";
import { buildCircuit } from "./track.js";
import { spawnCar, stepCar, advanceDistance, driveAI, collideCars, rankField } from "./cars.js";
import { makeInput } from "./input.js";
import { makeAudio } from "./audio.js";
import { makeRenderer, formatTime } from "./render.js";
import { makeHud } from "./hud.js";
import { buildShot } from "./shots.js";

const canvas = document.getElementById("game");
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = makeInput(canvas);
const audio = makeAudio();
const renderer = makeRenderer(canvas);
const hud = makeHud();

const world = {
  mode: "title",
  carIdx: 0,
  trackIdx: 0,
  cars_roster: CAR_ROSTER,
  circuits: CIRCUITS,
  circuit: buildCircuit(CIRCUITS[0]),
  cars: [],
  player: null,
  raceTime: 0,
  lapStart: 0,
  lapRecorded: 1,
  bestLap: 0,
  time: 0,
  countT: 0,
  countStep: 0,
  banner: "",
  bannerT: 0,
  particles: [],
  skids: [],
  standings: [],
  playerFinished: false,
  position: 8,
  speedKmh: 0,
  mouseX: 0,
  mouseY: 0,
  uiButtons: [],
  lastBeep: -1,
};

// A handle for headless playtests to read the live race state.
window.__world = world;

// The field, in finishing order, by distance covered.
world.standingsOrder = function () {
  return rankField(world.cars, LAPS_TO_WIN, world.circuit.length);
};

function showBanner(text, seconds) {
  world.banner = text;
  world.bannerT = seconds || 2.2;
}

function spawnParticles(car, dt) {
  if (car.dusty && Math.random() < 0.6) {
    world.particles.push({
      kind: "dust", x: car.x - Math.cos(car.angle) * 20, y: car.y - Math.sin(car.angle) * 20,
      vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
      size: 9 + Math.random() * 8, life: 1,
    });
  }
  if (car.scraping && Math.random() < 0.7) {
    world.particles.push({
      kind: "spark", x: car.x, y: car.y,
      vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260,
      size: 3, life: 1,
    });
    audio.scrape();
  }
  if (car.boosting || car.padBoost > 0) {
    world.particles.push({
      kind: "flame", x: car.x - Math.cos(car.angle) * 26, y: car.y - Math.sin(car.angle) * 26,
      vx: -Math.cos(car.angle) * 60, vy: -Math.sin(car.angle) * 60,
      size: 7 + Math.random() * 5, life: 1,
    });
  }
}

function dropSkids(car, prevX, prevY) {
  if (!car.sliding) return;
  const bx = car.x - Math.cos(car.angle) * 14;
  const by = car.y - Math.sin(car.angle) * 14;
  const px = prevX - Math.cos(car.angle) * 14;
  const py = prevY - Math.sin(car.angle) * 14;
  world.skids.push({ x1: px, y1: by - 8, x2: bx, y2: by - 8, life: 1 });
  world.skids.push({ x1: px, y1: py + 8, x2: bx, y2: by + 8, life: 1 });
  if (world.skids.length > 520) world.skids.splice(0, world.skids.length - 520);
}

function updateParticles(dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.6;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const s of world.skids) s.life -= dt * 0.12;
  world.skids = world.skids.filter((s) => s.life > 0);
}

// Set up a fresh race on the chosen circuit with the chosen car.
world.beginRace = function (trackIdx, carIdx) {
  world.trackIdx = trackIdx;
  world.carIdx = carIdx;
  world.circuit = buildCircuit(CIRCUITS[trackIdx]);
  world.cars = [];
  world.particles = [];
  world.skids = [];
  world.raceTime = 0;
  world.lapStart = 0;
  world.lapRecorded = 1;
  world.bestLap = 0;
  world.countT = 0;
  world.countStep = 0;
  world.lastBeep = -1;
  world.standings = [];
  world.playerFinished = false;
  const lanes = [-40, 40, -40, 40, -40, 40, -40, 40];
  RIVALS.forEach((spec, i) => {
    world.cars.push(spawnCar(spec, world.circuit, i, lanes[i], false));
  });
  // The player starts at the back of the grid and fights forward.
  const player = spawnCar(CAR_ROSTER[carIdx], world.circuit, 7, lanes[7], true);
  world.player = player;
  world.cars.push(player);
  world.position = 8;
  world.speedKmh = 0;
  world.mode = "countdown";
  showBanner("", 0);
  hud.show(true);
};

// The player's keys, turned into a drive command for one physics step.
function playerDrive(car) {
  const drive = {
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    boost: input.boost,
  };
  // Braking while reversing flips to reverse.
  if (input.down && car.speed < 5) drive.throttle = 0;
  return drive;
}

world.tickRace = function (dt, autopilot) {
  if (world.mode === "countdown") {
    world.countT += dt;
    const step = Math.min(COUNT_LIGHTS, Math.floor(world.countT / COUNT_STEP));
    if (step !== world.countStep) {
      world.countStep = step;
      if (step !== world.lastBeep) {
        world.lastBeep = step;
        audio.beep(false);
      }
    }
    if (world.countT >= COUNT_LIGHTS * COUNT_STEP) {
      world.mode = "racing";
      world.countStep = COUNT_LIGHTS;
      audio.beep(true);
      showBanner("GO!", 1.2);
    }
    return;
  }
  if (world.mode !== "racing") return;
  world.raceTime += dt;
  const total = world.circuit.length * LAPS_TO_WIN;
  for (const car of world.cars) {
    const prevX = car.x;
    const prevY = car.y;
    // With autopilot on, the player is driven by the same brain as the
    // rivals — used for the screenshots.
    const drive = car.isPlayer && !autopilot
      ? playerDrive(car)
      : driveAI(car, world.circuit, world.player.dist, dt, world.time);
    stepCar(car, drive, dt, world.circuit);
    advanceDistance(car, world.circuit);
    dropSkids(car, prevX, prevY);
    spawnParticles(car, dt);
    if (!car.finished && car.dist >= total) {
      car.finished = true;
      car.finishTime = world.raceTime;
      if (car.isPlayer) {
        world.playerFinished = true;
        audio.fanfare();
      }
    }
  }
  collideCars(world.cars);
  // A boost pad just fired for the player: play its chirp once.
  const p = world.player;
  if (p.padFlash > 0.9) {
    audio.pad();
    p.padFlash = 0.9;
  }
  // Lap timing for the player only: record a lap exactly once, when the
  // lap number itself changes, never again while the lap runs on.
  if (p.lap > world.lapRecorded) {
    const lapTime = world.raceTime - world.lapStart;
    if (lapTime > 5 && lapTime < 600) {
      if (!world.bestLap || lapTime < world.bestLap) world.bestLap = lapTime;
    }
    world.lapStart = world.raceTime;
    world.lapRecorded = p.lap;
    if (p.lap <= LAPS_TO_WIN) {
      showBanner(p.lap === LAPS_TO_WIN ? "FINAL LAP!" : `LAP ${p.lap}`, 2);
      p.boost = Math.min(100, p.boost + BOOST_LAP_GIFT);
    }
  }
  world.position = world.standingsOrder().indexOf(p) + 1;
  world.speedKmh = Math.round(Math.abs(p.speed) * SPEEDO_FACTOR);
  if (world.bannerT > 0) {
    world.bannerT -= dt;
    if (world.bannerT <= 0) world.banner = "";
  }
  audio.engine(Math.abs(p.speed) / p.topSpeed, input.up, p.sliding);
  updateParticles(dt);
  if (world.playerFinished) world.finishRace();
};

// Build the results table and stop the race.
world.finishRace = function () {
  const total = world.circuit.length * LAPS_TO_WIN;
  world.playerFinished = world.player.finished;
  const order = world.standingsOrder();
  world.standings = order.map((car) => {
    let timeText;
    if (car.finished) {
      timeText = formatTime(car.finishTime);
    } else {
      // Gap in seconds at a typical racing speed, so the gaps always
      // read in the same order as the positions above them.
      const remain = Math.max(0, total - car.dist);
      const gap = remain / 480;
      timeText = `+${gap.toFixed(2)}s behind`;
    }
    return { car, timeText };
  });
  world.position = order.indexOf(world.player) + 1;
  world.mode = "finished";
  audio.idle();
  hud.show(false);
};

// ---- Menus ---------------------------------------------------------------

function titleClick(label) {
  if (!label) return false;
  if (label.startsWith("car:")) {
    world.carIdx = parseInt(label.slice(4), 10);
    return true;
  }
  if (label.startsWith("track:")) {
    world.trackIdx = parseInt(label.slice(6), 10);
    world.circuit = buildCircuit(CIRCUITS[world.trackIdx]);
    return true;
  }
  if (label.startsWith("START RACE")) {
    audio.unlock();
    world.beginRace(world.trackIdx, world.carIdx);
    return true;
  }
  if (label.startsWith("RACE AGAIN")) {
    world.beginRace(world.trackIdx, world.carIdx);
    return true;
  }
  return false;
}

function handleTitleKeys(key) {
  if (key === "Digit1") world.carIdx = 0;
  else if (key === "Digit2") world.carIdx = 1;
  else if (key === "Digit3") world.carIdx = 2;
  else if (key === "KeyT") {
    world.trackIdx = (world.trackIdx + 1) % CIRCUITS.length;
    world.circuit = buildCircuit(CIRCUITS[world.trackIdx]);
  } else if (key === "Enter" || key === "Space") {
    audio.unlock();
    world.beginRace(world.trackIdx, world.carIdx);
  }
}

function handleKeys(key) {
  if (key === "KeyM") audio.toggleMute();
  if (world.mode === "title") {
    handleTitleKeys(key);
    return;
  }
  if (key === "KeyP" || key === "Escape") {
    if (world.mode === "racing" || world.mode === "countdown") {
      world.mode = "paused";
      audio.idle();
    } else if (world.mode === "paused") {
      world.mode = world.countT >= COUNT_LIGHTS * COUNT_STEP ? "racing" : "countdown";
    }
    return;
  }
  if (key === "KeyR") {
    if (world.mode === "finished" || world.mode === "paused" || world.mode === "racing") {
      world.beginRace(world.trackIdx, world.carIdx);
    }
  }
}

// ---- Frame loop ----------------------------------------------------------

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
  last = now;
  world.time += dt;
  world.mouseX = input.mouseX;
  world.mouseY = input.mouseY;

  const key = input.takeKey();
  if (key) {
    audio.unlock();
    handleKeys(key);
  }
  if (input.takeClick()) {
    audio.unlock();
    if (world.mode === "title" || world.mode === "finished") {
      for (const b of world.uiButtons) {
        if (world.mouseX >= b.x && world.mouseX <= b.x + b.w &&
            world.mouseY >= b.y && world.mouseY <= b.y + b.h) {
          titleClick(b.label);
          break;
        }
      }
    }
  }
  if (world.mode === "countdown" || world.mode === "racing") {
    world.tickRace(dt, false);
  }
  renderer.draw(world);
  if (world.mode === "countdown" || world.mode === "racing") hud.update(world);
  requestAnimationFrame(frame);
}

// A screenshot state renders one frozen frame instead of looping.
const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
if (shot) {
  world.beginRace(0, 0);
  buildShot(world, shot);
  renderer.draw(world);
  if (shot !== "4" && shot !== "finish") {
    hud.update(world);
  }
  window.__shotReady = true;
} else {
  hud.show(false);
  requestAnimationFrame(frame);
}
