import { isRunPhase, longestRunSec } from "./coach";
import { BLOCK_NAMES, BLOCK_SESSIONS, COOLDOWN, CORE, GOAL, LADDER, MOBILITY, RACE_READY_STEP, RUN_BASE_MIN, STRENGTH_NAME, WARMUP, WEEKLY, accessoryPools, enginesFor, forLocation, type Strength } from "./program";
import { addDays, dowOf, startMinute, windowFrom } from "./schedule";
import type { AppState, BlockKey, Feel, Item, Kind, Location, Session, SessionLog, SetItem, Superset, TimedItem, WorkoutSpec } from "./types";

/**
 * Munro doesn't plan the week. Kyle picks a day, and this file:
 *  1. reads what he has actually done (buildContext),
 *  2. suggests three workouts, with the reason (recommend),
 *  3. builds whatever he picks or customizes from the long-term program (buildWorkout).
 */

export const BLOCKS: Record<BlockKey, { label: string; min: number; want: number }> = {
  run: { label: "Easy run", min: 9, want: 18 },
  lift: { label: "Lift", min: 11, want: 45 },
  intervals: { label: "Intervals", min: 8, want: 16 },
  engine: { label: "Engine", min: 10, want: 22 },
  bike: { label: "Easy bike or row", min: 8, want: 20 },
  walk: { label: "Easy walk", min: 10, want: 30 },
  mobility: { label: "Mobility", min: 5, want: 15 },
};
export const BLOCK_KEYS = Object.keys(BLOCKS) as BlockKey[];
export const MINUTES = [15, 25, 40, 60, 75];

/** Lifting and engine work need equipment. */
export const allowedAt = (b: BlockKey, loc: Location) => loc !== "Outdoors" || ["run", "walk", "mobility"].includes(b);

// ---------- what he has done ----------

export interface Done {
  date: string;
  strength?: Strength;
  /** Enough core sets to count toward the block. */
  fullStrength: boolean;
  runMin: number;
  easyMin: number;
  hardMin: number;
  quality: boolean;
  engine: boolean;
  mobility: boolean;
  /** Highest ladder step completed in full. */
  step: number;
  feel?: Feel;
  notes?: string;
  planned?: boolean;
}

export function localDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const IDS: Record<Strength, Set<string>> = { A: new Set(), B: new Set() };
for (const day of ["A", "B"] as const) for (const slot of CORE[day]) for (const l of slot) if (l.id !== "sbsquat") IDS[day].add(l.id);
/** Recovery inside a hard session still counts as easy minutes. "Walking lunge" is work, "Walk" is not. */
const isEasyPhase = (name: string) => /^(easy|walk)\b/i.test(name);
const isHard = (id: string) => /^(intervals|engine|row2k)/.test(id);

function readLog(log: SessionLog, s: Session | undefined): Done {
  const items = s?.groups.flatMap((g) => g.items) ?? [];
  const sets = log.sets.filter((x) => x.done);
  const a = sets.filter((x) => IDS.A.has(x.itemId)).length;
  const b = sets.filter((x) => IDS.B.has(x.itemId)).length;
  const coreIds = new Set(items.filter((i): i is SetItem => i.type === "sets" && i.core).map((i) => i.id));
  const d: Done = { date: localDate(log.finishedAt ?? log.startedAt), strength: a + b === 0 ? undefined : a >= b ? "A" : "B", fullStrength: sets.filter((x) => coreIds.has(x.itemId)).length >= 3, runMin: 0, easyMin: 0, hardMin: 0, quality: false, engine: false, mobility: false, step: -1, feel: log.feel, notes: log.notes };
  for (const t of log.timed ?? []) {
    const it = items.find((i): i is TimedItem => i.type === "timed" && i.id === t.itemId);
    if (!it || it.role !== "main" || t.phasesDone <= 0) continue;
    const n = it.phases.length;
    let sec = 0;
    let easy = 0;
    for (let i = 0; i < Math.min(t.phasesDone, n * it.rounds); i++) {
      sec += it.phases[i % n].sec;
      if (isEasyPhase(it.phases[i % n].name)) easy += it.phases[i % n].sec;
    }
    const min = sec / 60;
    if (isHard(it.id)) {
      d.easyMin += easy / 60;
      d.hardMin += (sec - easy) / 60;
      if (it.id.startsWith("engine")) d.engine = true;
      else d.quality = true;
    } else if (it.id.startsWith("mob")) d.mobility = true;
    else if (it.id !== "core") d.easyMin += min;
    if (it.phases.some((p) => isRunPhase(p.name))) d.runMin += min;
    const m = it.id.match(/^run-s(\d+)$/);
    if (m && LADDER[Number(m[1])] && t.phasesDone >= LADDER[Number(m[1])].rounds * n) d.step = Math.max(d.step, Number(m[1]));
  }
  return d;
}

/** A chosen workout that hasn't happened yet, counted as if it will. */
function readPlan(spec: WorkoutSpec, s: Session): Done {
  const has = (b: BlockKey) => spec.blocks.includes(b);
  return { date: spec.date, strength: has("lift") ? spec.strength : undefined, fullStrength: false, runMin: s.tally?.run ?? 0, easyMin: s.tally?.easy ?? 0, hardMin: s.tally?.hard ?? 0, quality: has("intervals"), engine: has("engine"), mobility: has("mobility"), step: -1, planned: true };
}

const SYMPTOMS = /chest (pain|pressure|tight\w*)|left[- ]side\w* (pain|discomfort|pressure|tight\w*)|dizz\w*|faint\w*|passed out|light[- ]?headed|short(ness)? of breath|breathless\w*/i;
/** True when a note reports a warning symptom ("no chest pain" doesn't count). */
export function reportsSymptom(note?: string): boolean {
  return (note ?? "").split(/[.;,\n]|\bbut\b/i).some((part) => {
    const m = part.match(SYMPTOMS);
    return !!m && !/\b(no|not|never|without|zero|didn'?t|wasn'?t)\b/i.test(part.slice(0, m.index));
  });
}

export interface Context {
  date: string;
  logs: Record<string, SessionLog>;
  /** Finished sessions, plus chosen ones between today and `date`. Oldest first. */
  done: Done[];
  week: { strength: number; run: number; quality: number; engine: number; mobility: number; runMin: number; easyMin: number; hardMin: number };
  nextStrength: Strength;
  /** Full strength sessions logged, and where that puts him in the program. */
  strengthCount: number;
  block: number;
  inBlock: number;
  deload: boolean;
  /** More than 10 days since the last lift (or never): ease back in. */
  rusty: boolean;
  /** More than 10 days since any finished session. */
  returning: boolean;
  step: number;
  /** Run-walk minutes allowed in 7 days, and what is left of them. */
  runCapMin: number;
  runRoomMin: number;
  yesterday: Done[];
  tomorrow: Done[];
  sameDay: Done[];
  symptom: boolean;
}

const dayNum = (iso: string) => Math.round(new Date(iso + "T12:00:00").getTime() / 86400000);
export const daysBetween = (a: string, b: string) => dayNum(b) - dayNum(a);

export function buildContext(state: AppState, getSession: (id: string) => Session | undefined, today: string, date: string, ignoreId?: string): Context {
  const finished = Object.values(state.logs).filter((l) => l.finishedAt).map((l) => readLog(l, getSession(l.sessionId)));
  const coming = Object.values(state.picks ?? {})
    .filter((p) => !p.removed && p.session.id !== ignoreId && !state.logs[p.session.id]?.finishedAt && p.session.date >= today)
    .map((p) => readPlan(p.spec, p.session));
  const all = [...finished, ...coming].sort((a, b) => (a.date < b.date ? -1 : 1));
  const done = all.filter((d) => d.date <= date);
  const before = (from: number, to: number) => done.filter((d) => daysBetween(d.date, date) >= from && daysBetween(d.date, date) <= to);
  const sum = (ds: Done[], k: "runMin" | "easyMin" | "hardMin") => ds.reduce((a, d) => a + d[k], 0);

  const w = before(0, 6);
  const lifts = done.filter((d) => d.strength);
  const lastLift = lifts[lifts.length - 1];
  const strengthCount = finished.filter((d) => d.fullStrength).length;
  const block = Math.min(2, Math.floor(strengthCount / BLOCK_SESSIONS));
  const inBlock = strengthCount % BLOCK_SESSIONS;
  const last = done[done.length - 1];

  // Ladder: replay every completed run. Up one step each time, two if it felt too easy, hold if it was too much.
  let step = 0;
  let lastRun: string | null = null;
  for (const d of finished.filter((x) => x.runMin > 0).sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (lastRun && daysBetween(lastRun, d.date) > 14) step = Math.max(0, step - 1);
    lastRun = d.date;
    if (d.step >= step && d.feel !== "hard" && d.feel !== "wrecked") step = d.step + (d.feel === "easy" ? 2 : 1);
  }
  if (lastRun && daysBetween(lastRun, date) > 14) step = Math.max(0, step - 1);
  step = Math.min(LADDER.length - 1, step);

  // +10% rule against the best of the three 7-day stretches before this one.
  const best = Math.max(sum(before(7, 13), "runMin"), sum(before(14, 20), "runMin"), sum(before(21, 27), "runMin"));
  const runCapMin = Math.max(RUN_BASE_MIN, best * 1.1);
  const runRoomMin = Math.max(0, runCapMin - sum(w, "runMin"));

  return {
    date,
    logs: state.logs,
    done,
    week: { strength: w.filter((d) => d.strength).length, run: w.filter((d) => d.runMin > 0).length, quality: w.filter((d) => d.quality).length, engine: w.filter((d) => d.engine).length, mobility: w.filter((d) => d.mobility).length, runMin: Math.round(sum(w, "runMin")), easyMin: Math.round(sum(w, "easyMin")), hardMin: Math.round(sum(w, "hardMin")) },
    nextStrength: lastLift?.strength === "A" ? "B" : "A",
    strengthCount,
    block,
    inBlock,
    deload: inBlock >= BLOCK_SESSIONS - 2,
    rusty: !lastLift || daysBetween(lastLift.date, date) > 10,
    returning: !last || daysBetween(last.date, date) > 10,
    step,
    runCapMin,
    runRoomMin,
    yesterday: all.filter((d) => d.date === addDays(date, -1)),
    tomorrow: all.filter((d) => d.date === addDays(date, 1)),
    sameDay: all.filter((d) => d.date === date),
    symptom: finished.some((d) => daysBetween(d.date, date) <= 14 && reportsSymptom(d.notes)),
  };
}

/** Where the easy runs stand against the race date. */
export function runPace(ctx: Context) {
  const left = Math.max(0, RACE_READY_STEP + 1 - ctx.step);
  const weeks = Math.max(0, (daysBetween(ctx.date, GOAL.raceDate) - GOAL.taperDays) / 7);
  return { done: Math.min(ctx.step, RACE_READY_STEP + 1), total: RACE_READY_STEP + 1, left, weeks: Math.floor(weeks), perWeek: left === 0 ? 0 : weeks < 1 ? Infinity : Math.ceil((left / weeks) * 2) / 2 };
}

export function stepName(i: number): string {
  const s = LADDER[i];
  return s.rounds === 1 ? `${s.run / 60} min nonstop` : `${s.rounds} × ${s.run / 60} min jog, ${s.walk / 60} min walk`;
}

// ---------- building a workout ----------

const mins = (it: Item) => (it.type === "timed" ? (it.phases.reduce((a, p) => a + p.sec, 0) * it.rounds) / 60 : (it.sets * ((/\/(leg|side)/.test(it.reps) ? 75 : 45) + 10 + it.restSec)) / 60);
const groupMin = (gs: Superset[]) => gs.reduce((a, g) => a + g.items.reduce((x, i) => x + mins(i), 0), 0);
const timed = (id: string, label: string, name: string, cue: string, phases: TimedItem["phases"], rounds: number, role: TimedItem["role"], moves?: string[]): TimedItem => ({ type: "timed", id, label, name, cue, phases, rounds, role, ...(moves ? { moves } : {}) });
const weekNo = (iso: string) => Math.floor((dayNum(iso) + 3) / 7);
const at = <T,>(arr: T[], i: number) => arr[((i % arr.length) + arr.length) % arr.length];

function liftGroups(ctx: Context, spec: WorkoutSpec, budget: number): Superset[] {
  const day = spec.strength;
  const swap = (k: string) => spec.swaps[k] ?? 0;
  const effort = ctx.deload || ctx.rusty || ctx.block === 0 ? 7 : ctx.block === 1 && ctx.inBlock < 3 ? 7 : 8;
  const fullSets = ctx.rusty || ctx.deload || ctx.strengthCount < 2 ? 2 : 3;
  const lifts = CORE[day].map((slot, i) => forLocation(at(slot, ctx.block + swap(`core${i}`)), spec.location));
  const pools = accessoryPools(day, spec.location);
  const extras = pools.map((p, i) => at(p, weekNo(spec.date) + swap(`acc${i}`)));

  const make = (sets: number, accs: number, circuit: boolean): Superset[] => {
    const c = (i: number, label: string, restSec: number): SetItem => ({ ...lifts[i], type: "sets", label, sets, effort, restSec });
    const x = (i: number, label: string, restSec: number): SetItem => ({ ...extras[i], type: "sets", label, sets: 2, effort: 7, restSec, optional: true });
    const keep = [0, 1, 2].filter((i) => !spec.removed.includes(`acc${i}`)).slice(0, accs);
    if (circuit) return [{ label: "Core lift circuit", items: [c(0, "A1", 0), c(1, "A2", 0), c(2, "A3", 60)] }];
    const [first, ...rest] = keep;
    const out: Superset[] = [
      { label: "Superset A", items: [c(0, "A1", 0), c(1, "A2", 75)] },
      { label: "Superset B", items: first === undefined ? [c(2, "B1", 75)] : [c(2, "B1", 0), x(first, "B2", 75)] },
    ];
    if (rest.length) out.push({ label: "Superset C", items: rest.map((r, i) => x(r, `C${i + 1}`, i === rest.length - 1 ? 45 : 0)) });
    return out;
  };
  // Biggest version that fits. Accessories go first, then sets, then everything becomes one circuit.
  for (const sets of fullSets === 3 ? [3, 2] : [2])
    for (const accs of sets === fullSets ? [3, 2, 1, 0] : [0]) {
      const g = make(sets, accs, false);
      if (groupMin(g) <= budget + 1) return g;
    }
  return make(2, 0, true);
}

function runGroup(ctx: Context, budget: number): { group: Superset; note?: string } {
  const s = LADDER[ctx.step];
  const id = `run-s${ctx.step}`;
  // If the full step doesn't fit this week's running limit, go short, so the next one can be the full step.
  const full = (s.rounds * (s.run + s.walk)) / 60;
  const allowed = full <= ctx.runRoomMin + 2 ? full : Math.max(BLOCKS.run.min, Math.min(ctx.runRoomMin, ctx.runCapMin - full));
  const cap = Math.min(budget, allowed);
  const cue = "Talking pace, short strides. If you can't talk in full sentences, slow down.";
  if (s.rounds === 1) {
    const sec = Math.round(Math.min(s.run, cap * 60) / 60) * 60;
    return { group: { label: "Easy run", items: [timed(id + (sec < s.run ? "x" : ""), "Run", `Easy run · ${sec / 60} min`, cue, [{ name: "Easy run", sec }], 1, "main")] }, note: sec < s.run ? "Run is shorter than your next step, so it keeps your base but doesn't move you up." : undefined };
  }
  const per = (s.run + s.walk) / 60;
  const rounds = Math.max(1, Math.min(s.rounds, Math.floor((cap + 0.5) / per)));
  return {
    group: { label: "Run-walk", items: [timed(id, "Run", `Run-walk ${rounds} × (${s.run / 60} min jog / ${s.walk / 60} min walk)`, cue, [{ name: "Easy jog", sec: s.run }, { name: "Walk", sec: s.walk }], rounds, "main")] },
    note: rounds < s.rounds ? `Run is ${rounds} of ${s.rounds} rounds, so it keeps your base but doesn't move you up a step.` : undefined,
  };
}

function intervalGroup(ctx: Context, spec: WorkoutSpec, budget: number): Superset {
  const machine = spec.location === "Hotel" ? "Bike" : "Echo bike";
  const canRun = longestRunSec(ctx.logs) >= 600 && ctx.runRoomMin >= Math.min(budget, 21);
  const [hard, easy, most, name, easyName] =
    ctx.block === 0 || ctx.returning ? [30, 90, ctx.returning ? 6 : 8, `${machine} hard`, "Easy spin"]
    : ctx.block === 1 ? [120, 120, 5, canRun ? "Run at 5K effort" : `${machine} hard`, canRun ? "Walk" : "Easy spin"]
    : [300, 120, 3, canRun ? "Run, strong and steady" : `${machine} strong and steady`, canRun ? "Walk" : "Easy spin"];
  const rounds = Math.max(2, Math.min(most as number, Math.floor((budget * 60) / ((hard as number) + (easy as number)))));
  return { label: "Intervals", items: [timed("intervals", "Main", `${rounds} rounds · ${name}`, "Hard means 8/10, never a sprint. The last round should look like the first.", [{ name: name as string, sec: hard as number }, { name: easyName as string, sec: easy as number }], rounds, "main")] };
}

function engineGroup(ctx: Context, spec: WorkoutSpec, budget: number): Superset {
  const e = at(enginesFor(spec.location), weekNo(spec.date) + (spec.swaps.engine ?? 0));
  const round = e.phases.reduce((a, p) => a + p.sec, 0) / 60;
  const rounds = Math.max(2, Math.min(ctx.returning ? 3 : 5, Math.floor((budget + 0.5) / round)));
  return { label: "Engine", items: [timed(`engine-${e.id}`, "Main", `${e.name} · ${rounds} rounds`, "6 to 7 out of 10, never all-out. Finish feeling like you had another round.", e.phases, rounds, "main")] };
}

export interface Built { session: Session; notes: string[]; lines: string[] }

/** Turn a spec (blocks in Kyle's order, minutes, place, swaps) into a session the player can run. */
export function buildWorkout(ctx: Context, spec: WorkoutSpec, id: string): Built {
  const notes: string[] = [];
  let blocks = spec.blocks.filter((b, i, a) => allowedAt(b, spec.location) && a.indexOf(b) === i);
  if (blocks.length < spec.blocks.length) notes.push("Outdoors has no equipment, so lifting, bike and engine work are left out.");
  if (!blocks.length) blocks = ["mobility"];

  const gentle = blocks.every((b) => b === "mobility" || b === "walk");
  const warm = gentle ? 0 : spec.minutes <= 15 ? 2 : spec.minutes <= 25 ? 4 : 5;
  const cool = blocks.includes("mobility") ? 0 : spec.minutes <= 15 ? 2 : spec.minutes <= 25 ? 3 : 5;
  let room = spec.minutes - warm - cool;
  // Too much for the time: drop the last block that isn't lifting.
  const need = () => blocks.reduce((a, b) => a + BLOCKS[b].min, 0);
  while (blocks.length > 1 && need() > room) {
    const drop = [...blocks].reverse().find((b) => b !== "lift")!;
    blocks = blocks.filter((b) => b !== drop);
    notes.push(`${BLOCKS[drop].label} didn't fit in ${spec.minutes} minutes, so it's left out.`);
  }
  // A lift later in the session needs its own short ramp-up.
  const ramp = blocks.indexOf("lift") > 0 ? 2 : 0;
  room -= ramp;

  const ladder = LADDER[ctx.step];
  const want = (b: BlockKey) => (b === "run" ? Math.max(BLOCKS.run.min, (ladder.rounds * (ladder.run + ladder.walk)) / 60) : BLOCKS[b].want);
  // Everyone gets the minimum, then runs and lifts fill first, in Kyle's order.
  const give = Object.fromEntries(blocks.map((b) => [b, Math.min(BLOCKS[b].min, room)])) as Record<BlockKey, number>;
  let spare = Math.max(0, room - need());
  const priority = [...blocks].sort((a, b) => Number(b === "run") - Number(a === "run") || Number(["mobility", "walk"].includes(a)) - Number(["mobility", "walk"].includes(b)));
  for (const b of priority) {
    const add = Math.min(spare, Math.max(0, want(b) - give[b]));
    give[b] += add;
    spare -= add;
  }

  const groups: Superset[] = [];
  const tally = { easy: 0, run: 0, hard: 0, mobility: 0 };
  const first = blocks[0];
  if (warm) {
    const moves = first === "lift" ? [...WARMUP[spec.strength], "One lighter set of each core lift"] : first === "run" ? WARMUP.run : WARMUP.cardio;
    groups.push({ label: "Warm-up", items: [timed("warmup", "Warm-up", "Warm-up", first === "lift" ? "About 40 s per move, then lighter sets." : "Start easy and build.", [{ name: "Warm-up", sec: warm * 60 }], 1, "warmup", moves)] });
  }
  for (const b of blocks) {
    if (b === "lift") {
      if (ramp) groups.push({ label: "Ramp-up", items: [timed("rampup", "Ramp-up", "Ramp-up for lifting", "You're already warm. One lighter set of each core lift at about half the weight.", [{ name: "Ramp-up", sec: ramp * 60 }], 1, "warmup")] });
      groups.push(...liftGroups(ctx, spec, give.lift));
    } else if (b === "run") {
      const r = runGroup(ctx, give.run);
      groups.push(r.group);
      if (r.note) notes.push(r.note);
      tally.run += groupMin([r.group]);
      tally.easy += groupMin([r.group]);
    } else if (b === "intervals" || b === "engine") {
      const g = b === "engine" ? engineGroup(ctx, spec, give.engine) : intervalGroup(ctx, spec, give.intervals);
      groups.push(g);
      const it = g.items[0] as TimedItem;
      const easy = (it.phases.reduce((a, p) => a + (isEasyPhase(p.name) ? p.sec : 0), 0) * it.rounds) / 60;
      tally.easy += easy;
      tally.hard += groupMin([g]) - easy;
      if (g.items.some((i) => i.type === "timed" && i.phases.some((p) => isRunPhase(p.name)))) tally.run += groupMin([g]);
    } else if (b === "mobility") {
      const m = Math.floor(give.mobility);
      groups.push({ label: "Mobility", items: [timed("mobility", "Mobility", `Mobility · ${m} min`, "About 45 s per move. Breathe slowly through the nose.", [{ name: "Mobility", sec: m * 60 }], 1, "main", at(MOBILITY, dayNum(spec.date)))] });
      tally.mobility = 1;
    } else {
      const m = Math.floor(give[b]);
      const name = b === "walk" ? "Easy walk" : spec.location === "Hotel" ? "Easy bike" : "Easy Echo bike or row";
      groups.push({ label: name, items: [timed(b === "walk" ? "walk" : "bike-easy", "Main", `${name} · ${m} min`, "You can talk in full sentences the whole way.", [{ name, sec: m * 60 }], 1, "main")] });
      tally.easy += m;
    }
  }
  if (cool) groups.push({ label: "Cooldown", items: [timed("cooldown", "Cooldown", "Cooldown", "Breathe slowly through the nose.", [{ name: "Cooldown", sec: cool * 60 }], 1, "cooldown", spec.minutes <= 25 ? COOLDOWN.slice(0, 3) : COOLDOWN)] });

  const kind: Kind = blocks.includes("lift") ? "Strength" : blocks.includes("intervals") ? "Quality" : blocks.includes("engine") ? "Engine" : blocks.some((b) => b === "run" || b === "bike" || b === "walk") ? "Easy" : "Rest";
  const minutes = Math.max(5, Math.round(groupMin(groups)));
  const r = (n: number) => Math.round(n);
  const lines = goalLines(ctx, blocks);
  const session: Session = {
    id, date: spec.date, dow: dowOf(spec.date), title: titleFor(blocks, spec.strength), subtitle: blocks.includes("lift") ? STRENGTH_NAME[spec.strength].split(" · ")[1] : BLOCKS[blocks[0]].label,
    kind, location: spec.location, window: windowFrom(spec.start, minutes), minutes, optional: false,
    focus: lines.join(" "),
    groups, tally: { easy: r(tally.easy), run: r(tally.run), hard: r(tally.hard), mobility: tally.mobility },
  };
  const unused = spec.minutes - minutes;
  if (unused >= 10 && !blocks.includes("walk")) notes.push(`This takes about ${minutes} of your ${spec.minutes} minutes. Add an easy walk if you want to use the rest.`);
  notes.push(...warnings(ctx, blocks));
  return { session, notes, lines };
}

export function titleFor(blocks: BlockKey[], strength: Strength): string {
  const names = blocks.map((b) => (b === "lift" ? `Strength ${strength}` : BLOCKS[b].label));
  return names.map((n, i) => (i && !n.startsWith("Strength") ? n.toLowerCase() : n)).join(" + ");
}

/** How this workout moves the long-term plan. */
export function goalLines(ctx: Context, blocks: BlockKey[]): string[] {
  const out: string[] = [];
  if (blocks.includes("run")) out.push(ctx.step > RACE_READY_STEP ? "5K: race-ready distance. This keeps it." : `5K: run step ${ctx.step + 1} of ${RACE_READY_STEP + 1} toward 30 min nonstop.`);
  if (blocks.includes("lift")) out.push(`Strength: session ${ctx.inBlock + 1} of ${BLOCK_SESSIONS} in ${BLOCK_NAMES[ctx.block].split(" · ")[0]}${ctx.deload ? ", a lighter one" : ""}.`);
  if (blocks.includes("intervals")) out.push("Speed: your one hard cardio session for the week.");
  if (blocks.includes("engine")) out.push("Engine: this week's mixed session, controlled.");
  if (blocks.includes("bike") || blocks.includes("walk")) out.push("Easy minutes: builds your base and helps fat loss without slowing recovery.");
  if (blocks.includes("mobility")) out.push(`Mobility: ${Math.min(WEEKLY.mobility, ctx.week.mobility + 1)} of ${WEEKLY.mobility} this week.`);
  return out;
}

/** Things worth knowing before he commits. He can still go ahead. */
export function warnings(ctx: Context, blocks: BlockKey[]): string[] {
  const out: string[] = [];
  const hard = blocks.includes("intervals") || blocks.includes("engine");
  if (ctx.symptom && blocks.some((b) => !["walk", "mobility"].includes(b))) out.push("You noted a warning symptom in the last two weeks. Get it checked by a doctor before training hard.");
  if (blocks.includes("intervals") && blocks.includes("engine")) out.push("Intervals and engine together is a lot. One hard piece per day works better.");
  if (blocks.includes("intervals") && ctx.yesterday.some((d) => d.engine)) out.push("Engine work was the day before. Intervals will go better with a day between.");
  if (blocks.includes("engine") && ctx.tomorrow.some((d) => d.quality)) out.push("You have intervals the next day. Move one of them.");
  if (blocks.includes("lift") && ctx.yesterday.some((d) => d.strength)) out.push("You lift the day before this. A day between strength sessions helps recovery.");
  if (blocks.includes("run") && ctx.runRoomMin < BLOCKS.run.min) out.push("You're at this week's running limit (about 10% more than recent weeks). An easy bike or walk is a safer swap.");
  if (hard && ctx.returning) out.push("First hard cardio in a while, so it's shorter than usual.");
  return out;
}

// ---------- suggestions ----------

export type Energy = "fresh" | "ok" | "tired";
export interface Option { tag: string; blocks: BlockKey[]; why: string }

const COMBOS: BlockKey[][] = [["run", "lift"], ["lift"], ["lift", "bike"], ["lift", "mobility"], ["intervals", "walk"], ["intervals"], ["engine", "walk"], ["engine"], ["run", "mobility"], ["run"], ["bike", "mobility"], ["walk", "mobility"], ["mobility"]];
const GENTLE: BlockKey[] = ["run", "bike", "walk", "mobility"];

export function recommend(ctx: Context, loc: Location, minutes: number, energy: Energy): Option[] {
  const w = ctx.week;
  const score = (b: BlockKey): number => {
    const hardYesterday = ctx.yesterday.some((d) => d.engine || d.quality);
    const wrecked = ctx.yesterday.some((d) => d.feel === "wrecked");
    let s = { lift: 3 * (WEEKLY.strength - w.strength), run: 2.5 * (WEEKLY.run - w.run), intervals: 2.6 * (WEEKLY.quality - w.quality), engine: 3.4 * (WEEKLY.engine - w.engine), mobility: 0.8 * (WEEKLY.mobility - w.mobility), bike: 0.8, walk: 0.6 }[b];
    if (s < 0) s = -1;
    if (b === "lift" && ctx.yesterday.some((d) => d.strength)) s -= 8;
    if (b === "run" && ctx.runRoomMin < BLOCKS.run.min) s -= 8;
    if (b === "intervals" || b === "engine") {
      if (hardYesterday) s -= 8;
      if (ctx.returning) s -= 6;
      if (ctx.tomorrow.some((d) => d.quality)) s -= 8;
    }
    if (energy === "tired" || wrecked) s += { lift: -5, run: -3, intervals: -9, engine: -9, mobility: 3, bike: 1, walk: 2 }[b];
    const cardio = w.easyMin + w.hardMin;
    if ((b === "walk" || b === "bike") && cardio > 0 && w.easyMin / cardio < 0.8) s += 1;
    if (energy === "fresh" && (b === "intervals" || b === "engine")) s += 1;
    return s;
  };
  const light = ctx.symptom || ctx.sameDay.some((d) => !d.planned);
  const fits = COMBOS.filter((c) => c.every((b) => allowedAt(b, loc)))
    .filter((c) => !light || c.every((b) => b === "walk" || b === "mobility"))
    .filter((c) => c.reduce((a, b) => a + BLOCKS[b].min, 0) + (minutes <= 15 ? 4 : 7) <= minutes + (c.every((b) => b === "mobility" || b === "walk") ? 7 : 0) && !(minutes < 40 && c.includes("lift") && c.length > 1))
    .map((c) => ({ c, s: c.reduce((a, b) => a + score(b), 0) }))
    .sort((a, b) => b.s - a.s);

  const out: Option[] = [];
  const add = (tag: string, hit?: { c: BlockKey[] }) => hit && out.push({ tag, blocks: hit.c, why: whyFor(ctx, hit.c, energy) });
  const same = (a: BlockKey[], b: BlockKey[]) => a.join() === b.join();
  const main = (c: BlockKey[]) => c.filter((b) => b !== "mobility" && b !== "bike").join();
  add("Best fit", fits[0]);
  if (!out.length) return out;
  add("Another good option", fits.slice(1).find((f) => main(f.c) !== main(out[0].blocks) && f.s > 0) ?? fits[1]);
  add("Easier day", fits.find((f) => f.c.every((b) => GENTLE.includes(b)) && !out.some((o) => same(o.blocks, f.c))) ?? fits.find((f) => !out.some((o) => same(o.blocks, f.c))));
  return out;
}

function whyFor(ctx: Context, c: BlockKey[], energy: Energy): string {
  const w = ctx.week;
  if (ctx.symptom) return "You noted a warning symptom recently, so only easy work is suggested until a doctor has checked it.";
  if (ctx.sameDay.some((d) => !d.planned)) return "You've already trained this day, so keep any extra easy.";
  const bits: string[] = [];
  if (c.includes("run") && c.includes("lift")) bits.push("covers both big goals in one go");
  if (c.includes("lift")) bits.push(ctx.rusty ? "a lighter way back into lifting" : w.strength < WEEKLY.strength ? `strength ${w.strength} of ${WEEKLY.strength} in the last 7 days` : "extra strength work");
  if (c.includes("run")) bits.push(w.run < WEEKLY.run ? `running ${w.run} of ${WEEKLY.run} in the last 7 days` : "an extra easy run");
  if (c.includes("intervals")) bits.push(w.quality ? "extra speed work" : "no hard cardio yet in the last 7 days");
  if (c.includes("engine")) bits.push(w.engine ? "extra engine work" : "no engine day yet in the last 7 days");
  if (!bits.length) bits.push(energy === "tired" ? "keeps you moving while you recover" : "easy on the body and still counts");
  const t = bits.slice(0, 2).join(", ");
  return t[0].toUpperCase() + t.slice(1) + ".";
}

// ---------- "run then lift tomorrow, 45 min" ----------

const WORDS: [BlockKey, RegExp][] = [
  ["intervals", /\b(intervals?|sprints?|speed ?work|tempo)\b/gi],
  ["engine", /\b(engine|hyrox|cross ?fit|metcon|conditioning)\b/gi],
  ["mobility", /\b(mobility|stretch(ing)?|yoga)\b/gi],
  ["lift", /\b(lift(ing)?|weights?|strength|dumbbells?|work ?out|working out)\b/gi],
  ["run", /\b(run(ning)?|jog(ging)?)\b/gi],
  ["bike", /\b(bike|biking|cycl(e|ing)|row(er|ing)?)\b/gi],
  ["walk", /\b(walk(ing)?|ruck(ing)?)\b/gi],
];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export interface Ask { blocks: BlockKey[]; date?: string; minutes?: number; location?: Location; energy?: Energy }

export function parseAsk(text: string, today: string): Ask {
  const t = text.toLowerCase();
  const hits: { b: BlockKey; i: number; end: number; generic: boolean }[] = [];
  for (const [b, re] of WORDS)
    for (const m of t.matchAll(re)) {
      if (/\b(no|not|without|skip|don'?t want( to)?|instead of|rather than)( \w+)?\s*$/.test(t.slice(0, m.index))) continue;
      if (!hits.some((h) => h.b === b)) hits.push({ b, i: m.index, end: m.index + m[0].length, generic: /work/.test(m[0]) });
    }
  hits.sort((a, b) => a.i - b.i);
  // "lift after a run" / "after my run, lift" both mean the run comes first.
  for (let i = 0; i < hits.length - 1; i++) {
    if (/^\s*(right |straight )?after (a |an |my |the )?(\w+ )?$/.test(t.slice(hits[i].end, hits[i + 1].i))) [hits[i], hits[i + 1]] = [hits[i + 1], hits[i]];
    else if (/\bbefore (i |a |an |my |the )*$/.test(t.slice(0, hits[i].i)) && i === 0) [hits[i], hits[i + 1]] = [hits[i + 1], hits[i]];
  }
  // "I want to work out tomorrow" on its own is a request for options, not for lifting.
  const blocks = hits.length === 1 && hits[0].generic ? [] : hits.map((h) => h.b);

  const ask: Ask = { blocks };
  if (/\btoday\b|\btonight\b|\bright now\b/.test(t)) ask.date = today;
  else if (/\btomorrow\b/.test(t)) ask.date = addDays(today, 1);
  else {
    const d = DAYS.findIndex((n) => new RegExp(`\\b${n}\\b`).test(t));
    if (d >= 0) ask.date = addDays(today, (d - new Date(today + "T12:00:00").getDay() + 7) % 7);
  }
  const m = t.match(/(\d{2,3})\s*(-\s*)?(m\b|min)/);
  const n = m ? Number(m[1]) : /half an hour/.test(t) ? 30 : /hour and a (quarter|half)/.test(t) ? 75 : /\b(an|one|1) ?(hour|hr)\b/.test(t) ? 60 : undefined;
  if (n) ask.minutes = Math.min(90, Math.max(15, n));
  if (/\bhotel\b/.test(t)) ask.location = "Hotel";
  else if (/\b(garage|home)\b/.test(t)) ask.location = "Garage";
  if (/\b(tired|sore|beat up|exhausted|wiped|slept (bad|poor)ly)\b/.test(t)) ask.energy = "tired";
  return ask;
}

export function newSpec(ctx: Context, blocks: BlockKey[], location: Location, minutes: number): WorkoutSpec {
  return { date: ctx.date, location, minutes, blocks, strength: ctx.nextStrength, swaps: {}, removed: [], start: startMinute(ctx.date) };
}


