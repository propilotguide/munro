import type { Location, SetItem } from "./types";

/**
 * The long-term program, as data. There is no weekly calendar here: position in the program
 * comes from what Kyle has actually logged (see lib/recommend.ts), so a missed week never
 * pushes him into loads or runs he hasn't built up to.
 */

export const GOAL = { label: "5K · March 2027", raceDate: "2027-03-14", taperDays: 14, weightLb: 240 };

/** What a good 7 days looks like. Used to work out what is most useful next, never to assign days. */
export const WEEKLY = { strength: 2, run: 2, quality: 1, engine: 1, mobility: 2 };

/** Easy running ladder. One step up after each completed run. */
export const LADDER: { rounds: number; run: number; walk: number }[] = [
  { rounds: 5, run: 60, walk: 120 },
  { rounds: 6, run: 60, walk: 120 },
  { rounds: 5, run: 120, walk: 120 },
  { rounds: 6, run: 120, walk: 90 },
  { rounds: 5, run: 180, walk: 90 },
  { rounds: 4, run: 300, walk: 90 },
  { rounds: 3, run: 480, walk: 120 },
  { rounds: 2, run: 720, walk: 120 },
  { rounds: 1, run: 1200, walk: 0 },
  { rounds: 1, run: 1500, walk: 0 },
  { rounds: 1, run: 1800, walk: 0 },
  { rounds: 1, run: 2100, walk: 0 },
];
/** 30 minutes nonstop: ready to race a 5K. */
export const RACE_READY_STEP = 10;
/** Weekly run-walk minutes he can always do, before the +10% rule applies. */
export const RUN_BASE_MIN = 33;

/** Strength sessions per block: 4 weeks at 2 a week. */
export const BLOCK_SESSIONS = 8;
export const BLOCK_NAMES = ["Block 1 · Foundation", "Block 2 · Build", "Block 3 · Sharpen"];

export type Strength = "A" | "B";
type Lift = Omit<SetItem, "type" | "label" | "sets" | "effort" | "restSec" | "optional">;

const core = (id: string, name: string, repRange: [number, number], reps: string, load: string, cue: string, o: Partial<Lift> = {}): Lift => ({ id, name, core: true, repRange, reps, load, cue, step: 5, max: 52.5, ...o });

const L = {
  bss: core("bss", "DB Bulgarian split squat", [6, 10], "8/leg", "20 lb/hand", "Rear foot on the bench. Drop straight down, front knee tracks over toes.", { weight: 20 }),
  goblet: core("goblet", "Goblet squat, 3-s lowering", [8, 12], "8", "40 lb", "One dumbbell at the chest. Three seconds down, drive up.", { weight: 40 }),
  sbsquat: core("sbsquat", "Sandbag front-loaded squat", [6, 10], "8", "70 lb sandbag", "Bear-hug the bag high, sit between your heels.", { weight: 70, step: 10, max: 125 }),
  bench: core("bench", "DB bench press", [6, 10], "8", "40 lb/hand", "Shoulder blades pinched, feet planted. Lower to chest level, press up.", { weight: 40 }),
  incline: core("incline", "Incline DB press", [8, 12], "8", "35 lb/hand", "Bench at about 30 degrees. Elbows 45 degrees from your sides.", { weight: 35 }),
  floorpress: core("floorpress", "DB floor press", [6, 10], "6", "45 lb/hand", "On the floor, upper arms touch down lightly, pause, press.", { weight: 45 }),
  pullup: core("pullup", "Band-assisted pull-up", [3, 6], "3", "Heaviest band", "Dead hang, chest to the bar, 2 s down.", { step: 0, max: undefined }),
  pullneg: core("pullneg", "Pull-up with slow negatives", [3, 5], "3", "Bodyweight", "Step up to the top, then 4 to 5 seconds down.", { step: 0, max: undefined }),
  rdl: core("rdl", "DB Romanian deadlift", [8, 12], "10", "40 lb/hand", "Soft knees, hips back, flat back.", { weight: 40 }),
  hipthrust: core("hipthrust", "DB hip thrust", [8, 12], "8", "50 lb", "Upper back on the bench, dumbbell on the hips. Squeeze 1 s at the top.", { weight: 50 }),
  slrdl: core("slrdl", "Single-leg RDL", [8, 12], "8/side", "25 lb/hand", "Hips square, back foot long. Fingertips on the wall if you wobble.", { weight: 25 }),
  row: core("row", "One-arm DB row", [8, 12], "10/side", "45 lb", "Hand on bench, flat back, elbow to hip.", { weight: 45 }),
  csrow: core("csrow", "Chest-supported DB row", [8, 12], "8", "35 lb/hand", "Chest on the incline bench. Pull elbows back, no swing.", { weight: 35 }),
  gorilla: core("gorilla", "Gorilla row", [8, 12], "8/side", "35 lb/hand", "Hinge over two dumbbells on the floor. Row one, push the other down.", { weight: 35 }),
  hkpress: core("hkpress", "Half-kneeling DB press", [8, 12], "8/side", "25 lb", "Back glute tight, ribs down, press by your ear.", { weight: 25 }),
  pushpress: core("pushpress", "DB push press", [5, 8], "5", "30 lb/hand", "Small dip, drive with the legs, lower under control.", { weight: 30 }),
  // Hotel stand-ins get their own ids, so they don't distort the garage lift's progression.
  pulldown: core("pulldown-hotel", "Cable lat pulldown", [8, 12], "10", "Pick a load for 10", "Chest tall, pull to the collarbone. Pick a weight that leaves about 3 reps.", { step: 0, max: undefined }),
  gobletHotel: core("goblet-hotel", "Goblet squat", [8, 12], "8", "45 lb", "One dumbbell at the chest, sit between your heels.", { weight: 45 }),
};

/** Three core lift slots per day, one list per slot. Entry [block] is the block's lift; the others are the swap choices. */
export const CORE: Record<Strength, Lift[][]> = {
  A: [
    [L.bss, L.goblet, L.sbsquat],
    [L.bench, L.incline, L.floorpress],
    [L.pullup, L.pullneg, L.pullup],
  ],
  B: [
    [L.rdl, L.hipthrust, L.slrdl],
    [L.row, L.csrow, L.gorilla],
    [L.sbsquat, L.hkpress, L.pushpress],
  ],
};

export const STRENGTH_NAME: Record<Strength, string> = { A: "Strength A · squat, push, pull", B: "Strength B · hinge, row, press" };

/** Swap out lifts the hotel can't do. Hotel dumbbells are assumed to stop at 50 lb. */
export function forLocation(l: Lift, loc: Location): Lift {
  if (loc !== "Hotel") return l;
  if (l.id === "pullup" || l.id === "pullneg") return L.pulldown;
  if (l.id === "sbsquat") return L.gobletHotel;
  return l.max === 52.5 ? { ...l, max: 50 } : l;
}

type Acc = Lift & { garageOnly?: boolean };
const acc = (id: string, name: string, reps: string, load: string, cue: string, weight?: number, garageOnly = false): Acc => ({ id, name, reps, load, cue, weight, core: false, step: 0, garageOnly });

const SHOULDERS: Acc[] = [
  acc("facepull", "Banded face pull", "15", "Medium band", "Pull to your eyebrows, thumbs back."),
  acc("latraise", "DB lateral raise", "12", "10 lb/hand", "Slight lean, lead with the elbows, no swing.", 10),
  acc("yraise", "Suspension Y raise", "10", "Bodyweight", "Lean back, arms long, open to a Y.", undefined, true),
  acc("halo", "Half-kneeling KB halo", "6/side", "15 lb KB", "Slow, tight circle around the head. Ribs down.", 15, true),
];
const TRICEPS: Acc[] = [
  acc("skull", "DB skullcrusher", "10", "20 lb/hand", "Elbows point at the ceiling. Lower beside the ears, extend.", 20),
  acc("ohext", "DB overhead triceps extension", "10", "30 lb", "One dumbbell, elbows by your ears, long stretch.", 30),
  acc("closepush", "Close-grip push-up", "8", "Bodyweight", "Hands under shoulders. Raise your hands on the bench if needed."),
];
const BICEPS: Acc[] = [
  acc("altcurl", "Alternating DB curl", "10/side", "25 lb/hand", "No swing. Turn the palm up as you lift.", 25),
  acc("zottman", "Zottman curl", "8", "20 lb/hand", "Palms up on the way up, palms down on the way down.", 20),
  acc("hammer", "DB hammer curl", "10", "25 lb/hand", "Thumbs up, elbows still.", 25),
];
const CORE_WORK: Acc[] = [
  acc("farmer", "Farmer carry", "40 s", "50 lb/hand", "Walk tall, ribs stacked, short steps.", 50),
  acc("deadbug", "Dead bug", "6/side", "Bodyweight", "Lower back glued to the floor. Slow."),
  acc("suitcase", "Suitcase carry", "30 s/side", "45 lb", "One side only. Don't lean.", 45),
  acc("sideplank", "Side plank", "25 s/side", "Bodyweight", "Straight line from head to heel."),
  acc("hollow", "Hollow hold", "20 s", "Bodyweight", "Bend the knees if your back lifts."),
];

export function accessoryPools(day: Strength, loc: Location): Lift[][] {
  return [SHOULDERS, day === "A" ? TRICEPS : BICEPS, CORE_WORK].map((p) => p.filter((a) => loc === "Garage" || !a.garageOnly).map(({ garageOnly: _, ...l }) => l));
}

type Engine = { id: string; name: string; phases: { name: string; sec: number }[] };
const ENGINES: Record<"Garage" | "Hotel", Engine[]> = {
  Garage: [
    { id: "row", name: "Row + sandbag", phases: [{ name: "Row, steady 6/10", sec: 75 }, { name: "Sandbag bear-hug carry (60 lb)", sec: 40 }, { name: "Wall ball × 8", sec: 40 }, { name: "Walking lunge × 6/leg", sec: 45 }, { name: "Walk · recover", sec: 60 }] },
    { id: "bike", name: "Bike + sled-style drag", phases: [{ name: "Echo bike, steady 6/10", sec: 60 }, { name: "Sandbag drag × 2 lengths (60 lb)", sec: 45 }, { name: "Farmer carry (50 lb/hand)", sec: 40 }, { name: "Box step-up × 6/leg", sec: 45 }, { name: "Walk · recover", sec: 60 }] },
    { id: "kb", name: "Row + kettlebell", phases: [{ name: "Row, steady 6/10", sec: 75 }, { name: "KB swing × 12 (25 lb)", sec: 40 }, { name: "Goblet reverse lunge × 5/leg (25 lb)", sec: 45 }, { name: "Suitcase carry, switch halfway (35 lb)", sec: 45 }, { name: "Walk · recover", sec: 60 }] },
  ],
  Hotel: [
    { id: "hotel-bike", name: "Bike + dumbbells", phases: [{ name: "Bike, steady 6/10", sec: 75 }, { name: "Farmer carry (heavy pair)", sec: 40 }, { name: "DB thruster × 8 (light)", sec: 40 }, { name: "Walking lunge × 6/leg", sec: 45 }, { name: "Walk · recover", sec: 60 }] },
    { id: "hotel-tread", name: "Incline walk + dumbbells", phases: [{ name: "Treadmill incline walk, 6/10", sec: 90 }, { name: "DB goblet squat × 10", sec: 40 }, { name: "Suitcase carry, switch halfway", sec: 45 }, { name: "Incline push-up × 8", sec: 40 }, { name: "Walk · recover", sec: 60 }] },
  ],
};
export const enginesFor = (loc: Location): Engine[] => ENGINES[loc === "Hotel" ? "Hotel" : "Garage"];

export const MOBILITY = [
  ["World's greatest stretch", "Shinbox", "90/90 hip switches", "Thoracic open book", "Deep squat hold", "Calf and ankle rocks", "Child's pose with lat reach"],
  ["Cat-cow", "Thread the needle", "Adductor rock-back", "Elevated pigeon", "Couch stretch", "Ankle rocks, knee over toes"],
];
export const WARMUP = {
  A: ["World's greatest stretch, 3/side", "Reverse lunge to knee drive, 5/leg", "Band pull-apart, 12", "Shoulder-blade pull-up or pulldown, 6"],
  B: ["Hip hinge drill, 8", "Glute bridge, 12", "Bent-over Y-W, 8", "Bodyweight squat to box, 8"],
  run: ["Brisk walk", "Leg swings, 10 each way", "Ankle rocks, 5/side"],
  cardio: ["Easy pace, building slowly", "Leg swings, 10 each way", "Bodyweight lunge, 4/leg"],
};
export const COOLDOWN = ["Couch stretch, 30 s/side", "Thoracic open book", "Calf stretch", "Ankle rocks", "90/90 hip switches"];
