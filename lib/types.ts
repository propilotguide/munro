export type Kind = "Strength" | "Quality" | "Engine" | "Easy" | "Rest";
export type Location = "Garage" | "Hotel" | "Outdoors";

/** A lift or movement logged set by set. */
export interface SetItem {
  type: "sets";
  id: string;
  label: string; // "A1"
  name: string;
  cue: string;
  core: boolean;
  sets: number;
  /** Rep range for core lifts (double progression); display reps for others. */
  repRange?: [number, number];
  reps: string; // display, e.g. "8/leg", "6/side", "40 s/side"
  weight?: number; // lb per hand / total
  load: string; // display, e.g. "20 lb/hand", "Heaviest band", "Bodyweight"
  step: number; // lb added when progressing (0 = non-weight progression)
  effort: number; // target effort out of 10
  max?: number; // heaviest load available, so targets never ask for more
  restSec: number; // rest after this item in its superset round (0 = go straight to partner)
  optional?: boolean; // dropped first when time is short
}

/** A timed block: warm-up, intervals, rounds, run-walk, cooldown. */
export interface TimedItem {
  type: "timed";
  id: string;
  label: string;
  name: string;
  cue: string;
  /** Phases repeated `rounds` times, e.g. 30 s hard / 90 s easy. */
  phases: { name: string; sec: number }[];
  rounds: number;
  moves?: string[]; // movement list shown during the block
  role: "warmup" | "main" | "cooldown";
  optional?: boolean;
}

export type Item = SetItem | TimedItem;

export interface Superset {
  label: string; // "Superset A"
  items: Item[];
}

export interface Session {
  id: string; // "b1w1-tue"
  date: string; // ISO yyyy-mm-dd
  dow: string; // "TUE"
  title: string;
  subtitle: string;
  kind: Kind;
  location: Location;
  window: string; // "6:15–7:05 AM"
  minutes: number;
  optional: boolean;
  focus: string;
  groups: Superset[];
  /** Minutes this session adds to the week's totals once done. */
  tally?: { easy?: number; run?: number; mobility?: number; hard?: number };
  /** Set by the app when Kyle moves or skips a session (see lib/schedule.ts). Never stored in the plan. */
  movedFrom?: string;
  skipped?: boolean;
}

/** One week of the plan, stored as a row in Supabase (munro_plan). */
export interface Week {
  id: string; // "b1w1"
  block: string; // "Block 1 · Foundation"
  week: number; // week within the block
  blockWeeks: number; // 4
  startDate: string; // first session date
  endDate: string; // last session date
  raceLabel: string;
  raceDate: string;
  nextCamp: string; // "Block 1 test, Dec 27"
  sessions: Session[];
}

export interface SetLog {
  itemId: string;
  set: number;
  weight?: number;
  reps?: number;
  /** Effort out of 10. Since RIR logging, saved as 10 − rir so older readers keep working. */
  effort?: number;
  /** Reps in reserve: how many more clean reps were left (0–4, where 4 means 4 or more). */
  rir?: number;
  done: boolean;
}

/** How far a timed block got before moving on (only fully completed phases count). */
export interface TimedLog {
  itemId: string;
  phasesDone: number;
  /** Longest run or jog phase finished in this block, in seconds (0 if none). */
  longestRunSec: number;
}

export type Feel = "easy" | "right" | "hard" | "wrecked";

export interface SessionLog {
  sessionId: string;
  startedAt: string;
  finishedAt?: string;
  minutesChosen: number;
  sets: SetLog[];
  timed?: TimedLog[];
  feel?: Feel;
  notes?: string;
}

export interface WeighIn {
  date: string;
  lb: number;
}

/** Kyle's own change to a planned session: a new date, or skipped. Keyed by session id. */
export interface SessionChange {
  date?: string; // ISO date it was moved to
  skipped?: boolean;
  /** True when the app skipped an optional session to make room for a moved main one. */
  auto?: boolean;
  at: string; // when the change was made (for merging device and server copies)
}

export type BlockKey = "run" | "lift" | "intervals" | "engine" | "bike" | "walk" | "mobility";

/** What Kyle asked for. Kept with the workout so it can be reopened and changed. */
export interface WorkoutSpec {
  date: string;
  location: Location;
  minutes: number;
  blocks: BlockKey[]; // in the order he wants to do them
  strength: "A" | "B";
  /** Slot id ("core0", "acc1", "engine") → how many choices along from the default. */
  swaps: Record<string, number>;
  removed: string[]; // accessory slots he dropped
  start: number; // minutes after midnight
}

/** A workout Kyle chose. Removed ones stay as a marker so merging can't bring them back. */
export interface WorkoutPick {
  session: Session;
  spec: WorkoutSpec;
  at: string;
  removed?: boolean;
}

export interface AppState {
  version: 1;
  logs: Record<string, SessionLog>;
  weighIns: WeighIn[];
  changes?: Record<string, SessionChange>;
  /** Workouts Kyle chose, by session id. */
  picks?: Record<string, WorkoutPick>;
}
