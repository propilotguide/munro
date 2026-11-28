import type { Session, SetItem, TimedItem } from "./types";

/**
 * Block 1 · Week 1 (Dec 1–7, 2026), from plans/block1-week1-sessions.md
 * in the Munro Claude project. Week 1 is the baseline week: 2 working sets at 7/10.
 */

const min = (m: number) => m * 60;

function sets(p: Omit<SetItem, "type">): SetItem {
  return { type: "sets", ...p };
}
function timed(p: Omit<TimedItem, "type">): TimedItem {
  return { type: "timed", ...p };
}

const cooldownStd = timed({
  id: "cooldown",
  label: "Cooldown",
  name: "Cooldown",
  cue: "60 s each. Breathe slowly through the nose.",
  phases: [{ name: "Cooldown", sec: min(5) }],
  rounds: 1,
  moves: [
    "Couch stretch, 30 s each side",
    "90/90 hip switches",
    "Open-book thoracic rotation",
    "Calf stretch on box edge",
    "Ankle rocks, knee over toes",
  ],
  role: "cooldown",
});

export const PLAN: { block: string; week: number; startDate: string; raceLabel: string; raceDate: string; sessions: Session[] } = {
  block: "Block 1 · Foundation",
  week: 1,
  startDate: "2026-12-01",
  raceLabel: "5K · March 2027",
  raceDate: "2027-03-14",
  sessions: [
    {
      id: "b1w1-tue",
      date: "2026-12-01",
      dow: "TUE",
      title: "Strength A",
      subtitle: "Squat · Push · Pull",
      kind: "Strength",
      location: "Garage",
      window: "6:15–7:05 AM",
      minutes: 50,
      optional: false,
      focus: "Effort 7/10, about 3 reps left in the tank. Baseline week: find your real numbers.",
      groups: [
        {
          label: "Warm-up",
          items: [
            timed({
              id: "warmup",
              label: "Warm-up",
              name: "Warm-up",
              cue: "About 40 s per move, then ramp-up sets at half your working weight.",
              phases: [{ name: "Warm-up", sec: min(8) }],
              rounds: 1,
              moves: [
                "World's greatest stretch, 3/side",
                "Quadruped hip rotation, 5/side",
                "Bodyweight squat to 20 in box, 8",
                "Split squat, bodyweight, hands on bench, 5/leg",
                "Plank walkout, 4",
                "Scap rotation + band pull-apart, 10",
                "Dead hang, 20 s",
                "Ramp-up: 6 DB bench + 5/leg split squat at half weight",
              ],
              role: "warmup",
            }),
          ],
        },
        {
          label: "Superset A",
          items: [
            sets({ id: "bss", label: "A1", name: "DB Bulgarian split squat", cue: "Rear foot on bench. Drop straight down, front knee tracks over toes.", core: true, sets: 2, repRange: [6, 10], reps: "8/leg", weight: 20, load: "20 lb/hand", step: 5, effort: 7, restSec: 0 }),
            sets({ id: "deadbug-a", label: "A2", name: "Dead bug", cue: "Low back pressed into the floor. Slow and controlled.", core: false, sets: 2, reps: "6/side", load: "Bodyweight", step: 0, effort: 4, restSec: 75 }),
          ],
        },
        {
          label: "Superset B",
          items: [
            sets({ id: "bench", label: "B1", name: "DB bench press", cue: "Shoulder blades pinched, feet planted. Lower to chest level, press up.", core: true, sets: 2, repRange: [6, 10], reps: "8", weight: 40, load: "40 lb/hand", step: 5, effort: 7, restSec: 0 }),
            sets({ id: "pullup", label: "B2", name: "Band-assisted pull-up", cue: "Heaviest band. Full hang to chin over bar, no kipping.", core: true, sets: 2, repRange: [3, 6], reps: "3–4", load: "Heaviest band", step: 0, effort: 7, restSec: 90 }),
          ],
        },
        {
          label: "Superset C",
          items: [
            sets({ id: "skull", label: "C1", name: "DB skullcrusher", cue: "Elbows point at the ceiling, lower to the sides of your head.", core: false, sets: 2, reps: "10–12", weight: 20, load: "20 lb/hand", step: 5, effort: 7, restSec: 0, optional: true }),
            sets({ id: "farmer", label: "C2", name: "Single-arm farmer carry", cue: "Tall posture, no leaning. Walk slow and steady.", core: false, sets: 2, reps: "40 s/side", weight: 45, load: "45 lb", step: 5, effort: 6, restSec: 60, optional: true }),
          ],
        },
        { label: "Cooldown", items: [cooldownStd] },
      ],
    },
    {
      id: "b1w1-wed",
      date: "2026-12-02",
      dow: "WED",
      title: "Ruck + mobility",
      subtitle: "Easy day · optional",
      kind: "Easy",
      location: "Outdoors",
      window: "12:10–12:55 PM",
      minutes: 45,
      optional: true,
      focus: "Conversational pace. You should be able to talk in full sentences the whole way.",
      groups: [
        {
          label: "Easy ruck",
          items: [timed({ id: "ruck", label: "Main", name: "Easy walk or ruck (30 lb plate)", cue: "Conversational pace, 30–40 min.", phases: [{ name: "Ruck", sec: min(30) }], rounds: 1, role: "main" })],
        },
        {
          label: "Mobility #1",
          items: [
            timed({
              id: "mob1",
              label: "Mobility",
              name: "Mobility · 15 min",
              cue: "2 rounds, 45 s per move.",
              phases: [{ name: "Mobility", sec: min(15) }],
              rounds: 1,
              moves: ["Shinbox", "90/90 hip switches", "World's greatest stretch", "Thoracic open book", "Goblet squat hold (15 lb KB)", "Calf/ankle rocks", "Child's pose with lat reach"],
              role: "main",
            }),
          ],
        },
      ],
    },
    {
      id: "b1w1-thu",
      date: "2026-12-03",
      dow: "THU",
      title: "Bike intervals + core",
      subtitle: "Quality cardio",
      kind: "Quality",
      location: "Garage",
      window: "6:15–6:50 AM",
      minutes: 35,
      optional: false,
      focus: "Hard means 8/10, strong but not sprinting. The last round should look like the first.",
      groups: [
        {
          label: "Warm-up",
          items: [
            timed({ id: "warmup", label: "Warm-up", name: "Echo bike warm-up", cue: "Build from easy to moderate, then two short pickups.", phases: [{ name: "Easy spin", sec: min(5) }, { name: "Leg swings", sec: 60 }, { name: "Pickup", sec: 10 }, { name: "Easy", sec: 50 }, { name: "Pickup", sec: 10 }, { name: "Easy", sec: 50 }], rounds: 1, role: "warmup" }),
          ],
        },
        {
          label: "Main set",
          items: [
            timed({ id: "intervals", label: "Main", name: "Echo bike 8 × 30/90", cue: "Log average watts or calories for each hard interval.", phases: [{ name: "Hard", sec: 30 }, { name: "Easy spin", sec: 90 }], rounds: 8, role: "main" }),
          ],
        },
        {
          label: "Core circuit",
          items: [
            timed({ id: "core", label: "Core", name: "Core circuit · 2 rounds", cue: "30 s rest between moves.", phases: [{ name: "Side plank L", sec: 25 }, { name: "Side plank R", sec: 25 }, { name: "Rest", sec: 30 }, { name: "Hollow hold", sec: 20 }, { name: "Rest", sec: 30 }, { name: "Bird dog 6/side", sec: 40 }, { name: "Rest", sec: 30 }, { name: "Suitcase carry L (35 lb)", sec: 30 }, { name: "Suitcase carry R (35 lb)", sec: 30 }, { name: "Rest", sec: 30 }], rounds: 2, role: "main", optional: true }),
          ],
        },
        { label: "Cooldown", items: [{ ...cooldownStd, moves: ["Easy bike 2 min", "Calf stretch", "Hip flexor stretch", "Thoracic open book"] }] },
      ],
    },
    {
      id: "b1w1-fri",
      date: "2026-12-04",
      dow: "FRI",
      title: "Run-walk 6 × 1/2",
      subtitle: "Easy day · optional",
      kind: "Easy",
      location: "Outdoors",
      window: "5:30–6:00 PM",
      minutes: 30,
      optional: true,
      focus: "Jog at a talking pace with short strides. Legs beat up? Row 25 min easy instead.",
      groups: [
        { label: "Warm-up", items: [timed({ id: "walk1", label: "Warm-up", name: "Brisk walk", cue: "Loosen up.", phases: [{ name: "Brisk walk", sec: min(5) }], rounds: 1, role: "warmup" })] },
        { label: "Run-walk", items: [timed({ id: "runwalk", label: "Main", name: "Run-walk 6 × (1 min jog / 2 min walk)", cue: "Talking pace. Short strides.", phases: [{ name: "Easy jog", sec: 60 }, { name: "Walk", sec: 120 }], rounds: 6, role: "main" })] },
        { label: "Cooldown", items: [{ ...cooldownStd, phases: [{ name: "Walk + calf stretch", sec: min(5) }], moves: ["Walk", "Calf and ankle stretch"] }] },
      ],
    },
    {
      id: "b1w1-sat",
      date: "2026-12-05",
      dow: "SAT",
      title: "Engine: row + stations",
      subtitle: "HYROX-style, controlled",
      kind: "Engine",
      location: "Garage",
      window: "8:00–8:40 AM",
      minutes: 35,
      optional: false,
      focus: "6–7/10 effort. Keep every round within about 30 s of round 1. Never all-out.",
      groups: [
        {
          label: "Warm-up",
          items: [
            timed({ id: "warmup", label: "Warm-up", name: "Engine warm-up", cue: "Easy row, then rehearse the stations.", phases: [{ name: "Row easy", sec: min(3) }, { name: "Lunge, inchworm, wall ball, bear-hug march", sec: min(5) }], rounds: 1, moves: ["Walking lunge 6/leg", "Inchworm to plank 4", "Wall ball, light, half squat 8", "Sandbag bear-hug march 20 s"], role: "warmup" }),
          ],
        },
        {
          label: "4 rounds",
          items: [
            timed({
              id: "engine",
              label: "Main",
              name: "4 rounds, steady",
              cue: "If round 3 is much slower, cut round 4 to the row and the carry.",
              phases: [{ name: "Row 300 m · 6/10", sec: 80 }, { name: "Wall ball × 10", sec: 40 }, { name: "Sandbag carry × 2 lengths (60–70 lb)", sec: 45 }, { name: "Walking lunge × 8/leg", sec: 50 }, { name: "Sandbag drag × 2 lengths", sec: 45 }, { name: "Walk · recover", sec: 60 }],
              rounds: 4,
              role: "main",
            }),
          ],
        },
        { label: "Cooldown", items: [{ ...cooldownStd, moves: ["Walk 2 min", "Couch stretch", "Calf stretch", "Thoracic open book"] }] },
      ],
    },
    {
      id: "b1w1-sun",
      date: "2026-12-06",
      dow: "SUN",
      title: "Strength B + run-walk",
      subtitle: "Hinge · Pull · Press",
      kind: "Strength",
      location: "Garage",
      window: "8:30–9:30 AM",
      minutes: 60,
      optional: false,
      focus: "Effort 7/10. Run-walk right after lifting. Heavy legs? Swap it for an easy bike.",
      groups: [
        {
          label: "Warm-up",
          items: [
            timed({ id: "warmup", label: "Warm-up", name: "Warm-up", cue: "Then ramp-up sets at half weight.", phases: [{ name: "Warm-up", sec: min(8) }], rounds: 1, moves: ["Hip hinge with dowel, 10", "Glute bridge, 12", "Bent-over Y-W, 8", "Beast box drill, 4", "Goblet squat hold (15 lb), 30 s", "Ramp-up: 8 RDL + 6 row at half weight"], role: "warmup" }),
          ],
        },
        {
          label: "Superset A",
          items: [
            sets({ id: "rdl", label: "A1", name: "DB Romanian deadlift", cue: "Soft knees, push hips back, flat back. Stop when hamstrings are fully loaded.", core: true, sets: 2, repRange: [8, 12], reps: "10", weight: 40, load: "40 lb/hand", step: 5, effort: 7, restSec: 0 }),
            sets({ id: "hkpress", label: "A2", name: "Half-kneeling DB press", cue: "Squeeze the down-knee glute. Press up without leaning back.", core: false, sets: 2, reps: "8/side", weight: 25, load: "25 lb", step: 5, effort: 7, restSec: 75, optional: true }),
          ],
        },
        {
          label: "Superset B",
          items: [
            sets({ id: "row", label: "B1", name: "One-arm DB row", cue: "Hand on bench, flat back. Pull elbow to hip.", core: true, sets: 2, repRange: [8, 12], reps: "10/side", weight: 45, load: "45 lb", step: 5, effort: 7, restSec: 0 }),
            sets({ id: "facepull", label: "B2", name: "Banded face pull", cue: "Pull to forehead, thumbs back, squeeze shoulder blades.", core: false, sets: 2, reps: "15", load: "Medium band", step: 0, effort: 5, restSec: 75, optional: true }),
          ],
        },
        {
          label: "Superset C",
          items: [
            sets({ id: "sbsquat", label: "C1", name: "Sandbag front-loaded squat", cue: "Bear-hug the bag high on the chest. Sit down between your heels.", core: true, sets: 2, repRange: [6, 10], reps: "8", weight: 70, load: "70 lb sandbag", step: 10, effort: 7, restSec: 90 }),
          ],
        },
        {
          label: "Superset D",
          items: [
            sets({ id: "curl", label: "D1", name: "Alternating DB curl", cue: "Elbows pinned at your sides. No swinging.", core: false, sets: 2, reps: "10/side", weight: 25, load: "25 lb/hand", step: 5, effort: 7, restSec: 0, optional: true }),
            sets({ id: "deadbug-b", label: "D2", name: "Dead bug", cue: "Low back pressed into the floor.", core: false, sets: 2, reps: "8/side", load: "Bodyweight", step: 0, effort: 4, restSec: 60, optional: true }),
          ],
        },
        { label: "Run-walk", items: [timed({ id: "runwalk", label: "Run-walk", name: "Run-walk 5 × (1 min jog / 2 min walk)", cue: "Easy pace. Swap: Echo bike 15 min easy.", phases: [{ name: "Easy jog", sec: 60 }, { name: "Walk", sec: 120 }], rounds: 5, role: "main", optional: true })] },
        { label: "Cooldown", items: [{ ...cooldownStd, moves: ["Hamstring floss on bench", "Couch stretch", "Thoracic open book", "Calf stretch", "Ankle rocks"] }] },
      ],
    },
    {
      id: "b1w1-mon",
      date: "2026-12-07",
      dow: "MON",
      title: "Rest + mobility #2",
      subtitle: "Recovery",
      kind: "Rest",
      location: "Garage",
      window: "Any 15 min window",
      minutes: 15,
      optional: true,
      focus: "Recovery day. 15 minutes of mobility and some easy walking.",
      groups: [
        {
          label: "Mobility #2",
          items: [
            timed({ id: "mob2", label: "Mobility", name: "Mobility · 15 min", cue: "2 rounds, 45 s per move.", phases: [{ name: "Mobility", sec: min(15) }], rounds: 1, moves: ["Cat-cow", "Thread the needle", "Frog stretch", "Elevated pigeon on the bench", "Hang from power tower, 3 × 20 s"], role: "main" }),
          ],
        },
      ],
    },
  ],
};

export function getSession(id: string): Session | undefined {
  return PLAN.sessions.find((s) => s.id === id);
}

/** Today's session, or the next one if today has none (e.g. before the block starts). */
export function sessionForDate(isoDate: string): { session: Session; isToday: boolean } {
  const exact = PLAN.sessions.find((s) => s.date === isoDate);
  if (exact) return { session: exact, isToday: true };
  const next = PLAN.sessions.find((s) => s.date > isoDate && !s.optional);
  return { session: next ?? PLAN.sessions[PLAN.sessions.length - 1], isToday: false };
}

export const CORE_LIFT_IDS = ["bss", "bench", "pullup", "rdl", "row", "sbsquat"];
