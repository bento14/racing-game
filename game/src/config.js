// Solaris Ridge GP — tuning, circuits and the car roster.
//
// Every number here is picked for how the race feels: how hard a car
// pulls, how much it slides, and how each circuit bends. Two circuits
// that play differently, three player cars that drive differently, and
// seven rivals so the grid is always full.

// The canvas the game draws into.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// A race is three laps around whichever circuit is picked.
export const LAPS_TO_WIN = 3;

// How wide the drivable ribbon is, in world units.
export const ROAD_HALF = 78;
export const SHOULDER = 20;

// How far off the ribbon a car may wander before the fence stops it.
export const FENCE_DIST = ROAD_HALF + 48;

// World speed is in units per second; the dashboard multiplies it.
export const SPEEDO_FACTOR = 0.42;

// Nitro: how much it adds, how fast it drains and refills.
export const BOOST_TOP_BONUS = 155;
export const BOOST_DRAIN = 36;
export const BOOST_REFILL = 8;
export const BOOST_LAP_GIFT = 45;

// A boost pad on the road: the kick it gives and the meter it refills.
export const PAD_KICK = 190;
export const PAD_REFILL = 60;

// Rubber-banding: the field is nudged so the pack never strings out.
export const BAND_BEHIND = 1.04;
export const BAND_AHEAD = 0.97;

// Countdown timing, in seconds.
export const COUNT_LIGHTS = 3;
export const COUNT_STEP = 0.75;

// Two circuits. Ember Loop is fast: a long straight, a tight hairpin
// and a chicane that punishes late braking. Solaris Ridge is technical:
// a run of S-curves where grip beats top speed.
export const CIRCUITS = [
  {
    id: "ember",
    name: "Ember Loop",
    blurb: "Hairpin, long straight, chicane",
    ground: "#c98d4e",
    groundAlt: "#bd8143",
    water: "#2f7fa8",
    seed: 9107,
    points: [
      [800, 2200], [1400, 2350], [2000, 2300], [2500, 2050],
      [2700, 1500], [2650, 950], [2300, 700], [1950, 850],
      [1600, 600], [1100, 650], [750, 900], [950, 1250],
      [650, 1550], [600, 1900],
    ],
  },
  {
    id: "ridge",
    name: "Solaris Ridge",
    blurb: "S-curves where grip wins",
    ground: "#7a5a3a",
    groundAlt: "#6e5134",
    water: "#4d6b8a",
    seed: 3113,
    points: [
      [700, 2000], [1200, 2150], [1700, 2000], [2100, 2300],
      [2500, 2600], [2700, 2100], [2400, 1700], [2600, 1200],
      [2200, 800], [1600, 700], [1200, 1000], [900, 800],
      [550, 1100], [600, 1600],
    ],
  },
];

// Three cars the player can pick. Each one genuinely drives differently:
// one is quickest in a straight line, one grips hardest in corners, one
// sits in the middle and forgives mistakes.
export const CAR_ROSTER = [
  {
    id: "vortex",
    name: "Vortex S",
    blurb: "Balanced all-rounder",
    paint: "#12b5a5",
    trim: "#0a6e66",
    topSpeed: 608,
    accel: 432,
    grip: 1.0,
    steer: 1.0,
  },
  {
    id: "aurora",
    name: "Aurora GT",
    blurb: "Fastest top speed, slides wide",
    paint: "#f5a623",
    trim: "#8a5c00",
    topSpeed: 672,
    accel: 366,
    grip: 0.82,
    steer: 0.92,
  },
  {
    id: "terra",
    name: "Terra R",
    blurb: "Grippy cornering, lower top speed",
    paint: "#e4572e",
    trim: "#8f2f14",
    topSpeed: 564,
    accel: 498,
    grip: 1.18,
    steer: 1.12,
  },
];

// The seven rivals. Colour, roof shape and temperament all differ, so the
// pack reads at a glance instead of as seven copies of one car.
export const RIVALS = [
  { name: "Zara", paint: "#e63946", topSpeed: 600, accel: 418, grip: 1.0, nerve: 0.93 },
  { name: "Theo", paint: "#7b5cff", topSpeed: 614, accel: 402, grip: 0.95, nerve: 0.87 },
  { name: "Nia", paint: "#ff7ab8", topSpeed: 592, accel: 432, grip: 1.04, nerve: 0.97 },
  { name: "Omar", paint: "#3fa7ff", topSpeed: 606, accel: 410, grip: 0.98, nerve: 0.9 },
  { name: "Ivy", paint: "#8ac926", topSpeed: 596, accel: 424, grip: 1.02, nerve: 0.88 },
  { name: "Leo", paint: "#ff9f1c", topSpeed: 610, accel: 406, grip: 0.96, nerve: 0.91 },
  { name: "Sana", paint: "#c77dff", topSpeed: 588, accel: 428, grip: 1.05, nerve: 0.95 },
];
