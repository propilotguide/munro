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
  tally?: { easy?: number; run?: number; mobility?: number };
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
  effort?: number;
  done: boolean;
}

export type Feel = "easy" | "right" | "hard" | "wrecked";

export interface SessionLog {
  sessionId: string;
  startedAt: string;
  finishedAt?: string;
  minutesChosen: number;
  sets: SetLog[];
  feel?: Feel;
  notes?: string;
}

export interface WeighIn {
  date: string;
  lb: number;
}

export interface AppState {
  version: 1;
  logs: Record<string, SessionLog>;
  weighIns: WeighIn[];
}
