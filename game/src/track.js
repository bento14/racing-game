// Solaris Ridge GP — the circuit: a smooth closed loop built from the
// designer's control points, plus everything a car needs to know where
// it is on that loop: progress, curvature, distance from the middle,
// and the boost pads painted on the road.

import { makeRng, range } from "./rng.js";

const SAMPLES_PER_SPAN = 26;

// One point of the sampled centreline, from four neighbours.
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

// Build a closed Catmull-Rom loop from control points and measure it.
export function buildCircuit(def) {
  const pts = def.points;
  const n = pts.length;
  const centre = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SPAN; s++) {
      centre.push(splinePoint(p0, p1, p2, p3, s / SAMPLES_PER_SPAN));
    }
  }
  const count = centre.length;
  const dist = new Float64Array(count + 1);
  for (let i = 1; i <= count; i++) {
    const a = centre[i - 1];
    const b = centre[i % count];
    dist[i] = dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = dist[count];
  // Heading and bend at every sample, so the game can brake AI cars
  // before a corner and paint kerbs on the sharp ones.
  const heading = new Float64Array(count);
  const bend = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const a = centre[(i - 1 + count) % count];
    const b = centre[(i + 1) % count];
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
    let dh = heading[(i + 1) % count] - heading[(i - 1 + count) % count];
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    bend[i] = dh;
  }
  // Three boost pads, spread around the loop on the straights: one just
  // after the start line, one mid-lap, one before the final corner.
  const pads = [0.06, 0.42, 0.78].map((f) => {
    const index = Math.floor(f * count) % count;
    return { index, dist: dist[index], hit: 0 };
  });
  return {
    def,
    centre,
    count,
    dist,
    length,
    heading,
    bend,
    pads,
    scenery: scatterScenery(def, centre),
  };
}

// The bounding box of a centreline, used to scatter scenery around it.
function trackBounds(centre) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of centre) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  return { minX, minY, maxX, maxY };
}

// Scatter trees, rocks, tyre stacks and crowd dots clear of the ribbon.
// Seeded, so a circuit always grows the same scenery.
function scatterScenery(def, centre) {
  const rng = makeRng(def.seed);
  const items = [];
  const box = trackBounds(centre);
  const kinds = ["tree", "tree", "tree", "rock", "bush", "crowd", "tyres"];
  for (let i = 0; i < 300; i++) {
    const x = range(rng, box.minX - 280, box.maxX + 280);
    const y = range(rng, box.minY - 280, box.maxY + 280);
    let clear = true;
    for (let s = 0; s < centre.length; s += 6) {
      const dx = x - centre[s][0];
      const dy = y - centre[s][1];
      if (dx * dx + dy * dy < 155 * 155) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    items.push({
      x,
      y,
      kind: kinds[Math.floor(rng() * kinds.length)],
      size: range(rng, 0.7, 1.5),
      spin: range(rng, 0, Math.PI * 2),
    });
  }
  return items;
}

// Where on the loop is this world position? Searches near the last known
// sample, so it stays cheap and never jumps across the track.
export function locateOnTrack(circuit, x, y, hint) {
  const { centre, count } = circuit;
  let best = hint;
  let bestD = Infinity;
  for (let k = -48; k <= 48; k++) {
    const i = (hint + k + count * 2) % count;
    const dx = x - centre[i][0];
    const dy = y - centre[i][1];
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // If the hint was stale (a respawn, a teleport), sweep the whole loop.
  if (bestD > 260 * 260) {
    for (let i = 0; i < count; i++) {
      const dx = x - centre[i][0];
      const dy = y - centre[i][1];
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, off: Math.sqrt(bestD) };
}

// Distance along the loop, in world units, for a sample index.
export function progressOf(circuit, index) {
  return circuit.dist[index];
}

// A point on the centreline a little way ahead, for AI steering.
export function pointAhead(circuit, index, metres) {
  const step = Math.round((metres / circuit.length) * circuit.count);
  const i = (index + step) % circuit.count;
  return circuit.centre[i];
}

// How sharply the road bends a little way ahead, for AI braking.
export function bendAhead(circuit, index, metres) {
  const step = Math.round((metres / circuit.length) * circuit.count);
  let total = 0;
  for (let k = 1; k <= 6; k++) {
    total += Math.abs(circuit.bend[(index + step + k) % circuit.count]);
  }
  return total;
}

// Put a car on the starting grid, slot 0 at the front. `back` is how far
// behind the start line the slot sits, so the car can start its distance
// count below zero and cross the line into lap one.
export function gridSpot(circuit, slot, across) {
  const back = 54 + slot * 56;
  const idx = (circuit.count - Math.round((back / circuit.length) * circuit.count)) % circuit.count;
  const c = circuit.centre[(idx + circuit.count) % circuit.count];
  const h = circuit.heading[(idx + circuit.count) % circuit.count];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  return {
    x: c[0] + nx * across,
    y: c[1] + ny * across,
    angle: h,
    index: (idx + circuit.count) % circuit.count,
    back,
  };
}
