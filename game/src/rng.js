// Duskline GP — a small seeded random source so the same seed always
// deals the same race: same rival wobble, same scenery, same screenshots.

// Mulberry32: tiny, fast, and good enough for track dressing and AI noise.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let v = s;
    v = Math.imul(v ^ (v >>> 15), v | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one entry from a list.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Pick a number in [lo, hi).
export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}
