// Duskline GP — shared tuning numbers, circuit layouts and the car roster.
// Every value here is picked for the feel of the race: how fast a car
// pulls away, how much it slides, and how each circuit bends.

// Canvas the game draws into.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// A race is three laps around whichever circuit is picked.
export const LAPS_TO_WIN = 3;

// How wide the drivable ribbon is, in world units.
export const ROAD_HALF = 80;
export const SHOULDER = 18;

// How far off the ribbon a car may wander before the fence stops it.
export const FENCE_DIST = ROAD_HALF + 46;

// World speed is in units per second; the dashboard multiplies it.
export const SPEEDO_FACTOR = 0.42;

// Nitro: how much it adds, how fast it drains and refills.
export const BOOST_TOP_BONUS = 150;
export const BOOST_DRAIN = 34;
export const BOOST_REFILL = 7;
export const BOOST_LAP_GIFT = 45;

// Rubber-banding: the field is nudged so the pack never strings out.
export const BAND_BEHIND = 1.035;
export const BAND_AHEAD = 0.975;

// Countdown timing, in seconds.
export const COUNT_LIGHTS = 3;
export const COUNT_STEP = 0.75;
export const GO_HOLD = 0.6;

// Two circuits. The coast is fast and sweeping; the ridge is tight and
// technical, and it punishes anyone who brakes late.
export const CIRCUITS = [
  {
    id: "coast",
    name: "Coral Coast",
    blurb: "Fast sweepers beside the sea",
    ground: "#d9b380",
    groundAlt: "#cfa878",
    sea: "#2f7fa8",
    seed: 4102,
    points: [
      [700, 1500], [760, 1050], [1050, 700], [1550, 560], [2100, 620],
      [2550, 820], [2750, 1250], [2580, 1700], [2150, 1900], [1750, 1750],
      [1500, 2050], [1650, 2500], [1250, 2750], [800, 2550], [560, 2100],
    ],
  },
  {
    id: "ridge",
    name: "Cinder Ridge",
    blurb: "Tight hairpins in the dusk hills",
    ground: "#5d4a68",
    groundAlt: "#54425f",
    sea: "#3a2f4d",
    seed: 7703,
    points: [
      [700, 1400], [900, 900], [1400, 700], [1900, 900], [2150, 1300],
      [1950, 1750], [2300, 2150], [2600, 2600], [2100, 2780], [1500, 2600],
      [1100, 2250], [1300, 1850], [850, 1800], [550, 1650],
    ],
  },
];

// Three cars the player can pick. Each one genuinely drives differently:
// one is quickest in a straight line, one grips hardest in corners, one
// sits in the middle and forgives mistakes.
export const CAR_ROSTER = [
  {
    id: "comet",
    name: "Comet S",
    blurb: "Balanced all-rounder",
    paint: "#19c2b8",
    trim: "#0e7f7a",
    topSpeed: 605,
    accel: 430,
    grip: 1.0,
    steer: 1.0,
  },
  {
    id: "falcon",
    name: "Falcon GT",
    blurb: "Fastest top speed, slides wide",
    paint: "#f2b705",
    trim: "#9a7400",
    topSpeed: 668,
    accel: 365,
    grip: 0.82,
    steer: 0.92,
  },
  {
    id: "badger",
    name: "Badger R",
    blurb: "Grippy cornering, lower top speed",
    paint: "#e4572e",
    trim: "#8f2f14",
    topSpeed: 562,
    accel: 495,
    grip: 1.18,
    steer: 1.12,
  },
];

// The five rivals. Colour, roof shape and temperament all differ, so the
// pack reads at a glance instead of as five copies of one car.
export const RIVALS = [
  { name: "Mira", paint: "#e63946", topSpeed: 596, accel: 415, grip: 1.0, nerve: 0.92 },
  { name: "Kofi", paint: "#7b5cff", topSpeed: 610, accel: 400, grip: 0.95, nerve: 0.86 },
  { name: "Yuki", paint: "#ff7ab8", topSpeed: 588, accel: 430, grip: 1.04, nerve: 0.97 },
  { name: "Rosa", paint: "#3fa7ff", topSpeed: 602, accel: 408, grip: 0.98, nerve: 0.9 },
  { name: "Dmitri", paint: "#8ac926", topSpeed: 592, accel: 422, grip: 1.02, nerve: 0.88 },
];
