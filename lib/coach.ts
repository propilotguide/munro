import type { Feel, Item, Session, SessionLog, SetItem, Superset, TimedItem, Week } from "./types";

export const TIME_OPTIONS = [15, 25, 40, 60] as const;
export type TimeOption = (typeof TIME_OPTIONS)[number];

export const FLEX_NOTES: Record<TimeOption, string> = {
  15: "15 min: core lifts only, supersetted, short warm-up.",
  25: "25 min: core lifts + short warm-up. Accessories dropped.",
  40: "40 min: core lifts + one accessory pair, short cooldown.",
  60: "Full session as planned.",
};

function scaleTimed(t: TimedItem, factor: number): TimedItem {
  return { ...t, phases: t.phases.map((p) => ({ ...p, sec: Math.max(30, Math.round((p.sec * factor) / 10) * 10) })) };
}

/**
 * Time flex: rebuild the session instead of cutting off the end.
 * Keep the core lifts. Drop optional work first, then trim warm-up and cooldown,
 * then superset what's left. Keep the purpose of the day.
 */
export function flexSession(session: Session, minutes: TimeOption): Session {
  if (minutes >= 60 || minutes >= session.minutes) return session;

  const groups: Superset[] = [];
  let accessoryPairsKept = 0;
  const keepAccessoryPairs = minutes >= 40 ? 1 : 0;
  const warmFactor = minutes <= 15 ? 0.4 : minutes <= 25 ? 0.6 : 0.8;
  const coolFactor = minutes <= 25 ? 0 : 0.6;
  const mainFactor = minutes <= 15 ? 0.5 : minutes <= 25 ? 0.7 : 0.85;

  for (const g of session.groups) {
    const items: Item[] = [];
    for (const it of g.items) {
      if (it.type === "timed") {
        if (it.role === "warmup") items.push(scaleTimed(it, warmFactor));
        else if (it.role === "cooldown") {
          if (coolFactor > 0) items.push(scaleTimed(it, coolFactor));
        } else if (!it.optional) {
          // Interval / rounds sessions: trim rounds, keep the format.
          const rounds = it.rounds > 1 ? Math.max(2, Math.round(it.rounds * mainFactor)) : it.rounds;
          items.push(it.rounds > 1 ? { ...it, rounds } : scaleTimed(it, mainFactor));
        } else if (minutes >= 40 && session.kind !== "Strength") {
          items.push(scaleTimed(it, 0.5));
        }
      } else if (it.core || !it.optional) {
        // Core lifts always stay; non-optional partners (e.g. dead bug) stay above 15 min.
        if (it.core || minutes > 15) items.push({ ...it, restSec: minutes <= 25 ? Math.min(it.restSec, 60) : it.restSec });
      } else if (accessoryPairsKept < keepAccessoryPairs) {
        items.push(it);
      }
    }
    if (g.items.some((i) => i.type === "sets" && !i.core && i.optional) && items.some((i) => i.type === "sets" && !i.core && i.optional)) {
      accessoryPairsKept++;
    }
    if (items.length) groups.push({ ...g, items });
  }

  // 15 min: merge lone core lifts into supersets so they share rest.
  if (minutes <= 15) {
    const coreItems = groups.flatMap((g) => g.items.filter((i): i is SetItem => i.type === "sets"));
    const others = groups.filter((g) => g.items.every((i) => i.type === "timed"));
    const merged: Superset[] = [];
    for (let i = 0; i < coreItems.length; i += 2) {
      const pair = coreItems.slice(i, i + 2).map((it, j, arr) => ({ ...it, restSec: j === arr.length - 1 ? 60 : 0 }));
      merged.push({ label: `Superset ${String.fromCharCode(65 + merged.length)}`, items: pair });
    }
    const warm = others.filter((g) => g.items.some((i) => i.type === "timed" && i.role === "warmup"));
    const rest = others.filter((g) => !warm.includes(g));
    return { ...session, minutes, groups: [...warm, ...merged, ...rest] };
  }

  return { ...session, minutes, groups };
}

/** Estimated minutes for a (possibly flexed) session. */
export function estimateMinutes(session: Session): number {
  let sec = 0;
  for (const g of session.groups) {
    for (const it of g.items) {
      if (it.type === "timed") sec += it.phases.reduce((a, p) => a + p.sec, 0) * it.rounds;
      else sec += it.sets * (45 + it.restSec);
    }
  }
  return Math.round(sec / 60);
}

// ---------- progression ----------

export interface Target {
  weight?: number;
  reps: string;
  load: string;
  note?: string;
}

/** Reps in reserve for a logged set: the RIR tap if present, else derived from effort (effort 8 ≈ 2 RIR). */
export function rirOf(s: { rir?: number; effort?: number }): number {
  if (typeof s.rir === "number") return s.rir;
  if (typeof s.effort === "number") return Math.max(0, Math.min(4, 10 - s.effort));
  return 3;
}

/** Planned reps in reserve for an item, from its target effort (7/10 → 3 RIR). */
export function targetRir(item: SetItem): number {
  return Math.max(0, Math.min(4, 10 - item.effort));
}

export const RIR_OPTIONS = [0, 1, 2, 3, 4] as const;
export const RIR_HINT: Record<number, string> = {
  0: "Nothing left. Couldn't do another clean rep.",
  1: "One more clean rep in the tank.",
  2: "Two more. The sweet spot for core lifts.",
  3: "Three more. Solid, controlled work.",
  4: "Four or more. Felt light.",
};

/** Short display for a logged set: "40×8 · 2 RIR". */
export function fmtSet(s: { weight?: number; reps?: number; rir?: number; effort?: number }): string {
  const w = s.weight ? `${s.weight}×` : "";
  const r = s.reps ?? "?";
  const left = typeof s.rir === "number" || typeof s.effort === "number" ? ` · ${rirOf(s) >= 4 ? "4+" : rirOf(s)} RIR` : "";
  return `${w}${r}${left}`;
}

/** The most recent finished session that logged this item, for "Last time" on the set screen. */
export function previousSets(itemId: string, logs: Record<string, SessionLog>, beforeSessionId?: string): { date: string; sets: SessionLog["sets"] } | null {
  const last = lastLogFor(itemId, logs, beforeSessionId);
  if (!last) return null;
  return { date: last.log.finishedAt!.slice(0, 10), sets: [...last.sets].sort((a, b) => a.set - b.set) };
}

function lastLogFor(itemId: string, logs: Record<string, SessionLog>, beforeSessionId?: string): { log: SessionLog; sets: SessionLog["sets"] } | null {
  const done = Object.values(logs)
    .filter((l) => l.finishedAt && l.sessionId !== beforeSessionId && l.sets.some((s) => s.itemId === itemId && s.done))
    .sort((a, b) => (a.finishedAt! < b.finishedAt! ? 1 : -1));
  if (!done.length) return null;
  return { log: done[0], sets: done[0].sets.filter((s) => s.itemId === itemId && s.done) };
}

/**
 * Double progression on core lifts: when every set hits the top of the range at
 * about 2 reps in reserve (RIR ≥ 2, i.e. effort ≤ 8), add load and reset to the bottom.
 * The post-session check-in (feel) nudges the call.
 */
export function targetFor(item: SetItem, logs: Record<string, SessionLog>, sessionId?: string): Target {
  const base: Target = { weight: item.weight, reps: item.reps, load: item.load };
  const last = lastLogFor(item.id, logs, sessionId);
  if (!last || !item.repRange) return base;

  const [lo, hi] = item.repRange;
  const weights = last.sets.map((s) => s.weight ?? item.weight ?? 0);
  const usedWeight = weights.length ? Math.max(...weights) : item.weight;
  const reps = last.sets.map((s) => s.reps ?? 0);
  const minReps = Math.min(...reps);
  const allTop = reps.every((r) => r >= hi);
  const effortOk = last.sets.every((s) => rirOf(s) >= 2);
  const feel: Feel = last.log.feel ?? "right";
  const per = item.reps.includes("/leg") ? "/leg" : item.reps.includes("/side") ? "/side" : "";
  const unit = item.load.includes("/hand") ? " lb/hand" : item.load.includes("sandbag") ? " lb sandbag" : " lb";

  // Non-weight progression (band pull-ups).
  if (item.step === 0 || usedWeight === undefined) {
    if (allTop && effortOk) return { reps: `${lo}`, load: "Next-lighter band", note: "Hit the top of the range. Move to the next-lighter band." };
    return { reps: `${Math.min(hi, minReps + 1)}`, load: item.load, note: `Aim for ${Math.min(hi, minReps + 1)} on every set.` };
  }

  let w = usedWeight;
  let r = Math.min(hi, minReps + 1);
  let note = `Same weight, aim for ${r}${per} on every set.`;

  if ((allTop && effortOk && feel !== "hard" && feel !== "wrecked") || (feel === "easy" && minReps >= lo + 2)) {
    w = usedWeight + item.step;
    r = lo;
    note = `Up ${item.step} lb. Reset to ${lo}${per} and build back up.`;
  } else if (feel === "wrecked") {
    w = Math.max(5, usedWeight - item.step);
    r = Math.max(lo, minReps);
    note = "Lighter this time to recover. Build back next session.";
  } else if (feel === "hard") {
    r = Math.max(lo, minReps);
    note = "Hold the weight and match last time's reps.";
  }
  return { weight: w, reps: `${r}${per}`, load: `${w}${unit}`, note };
}

export function coachNote(feel: Feel): string {
  return {
    easy: "Moving you up a step. Bigger jumps on the core lifts next session.",
    right: "Right on plan. Same weights, aim for one more rep per set.",
    hard: "Holding the weights and matching your reps. We build from here.",
    wrecked: "Lighter next session. Take the next optional day as an easy walk only.",
  }[feel];
}

/** Weeks until the race, rounded up. */
export function weeksToRace(isoToday: string, raceDate: string): number {
  const ms = new Date(raceDate).getTime() - new Date(isoToday).getTime();
  return Math.max(0, Math.ceil(ms / (7 * 24 * 3600 * 1000)));
}

export function todayISO(): string {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function formatDate(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A phase counts as running when its name says run or jog (e.g. "Easy jog", "Run 20 min"), not walk. */
export function isRunPhase(name: string): boolean {
  return /\b(run|running|jog|jogging)\b/i.test(name) && !/\bwalk/i.test(name);
}

/** Longest single run phase finished among the first `phasesDone` phases of a timed block. */
export function longestRunIn(item: TimedItem, phasesDone: number): number {
  const n = item.phases.length;
  let best = 0;
  for (let i = 0; i < Math.min(phasesDone, n * item.rounds); i++) {
    const p = item.phases[i % n];
    if (isRunPhase(p.name)) best = Math.max(best, p.sec);
  }
  return best;
}

/** Longest continuous run logged anywhere, in seconds. */
export function longestRunSec(logs: Record<string, SessionLog>): number {
  let best = 0;
  for (const l of Object.values(logs)) for (const t of l.timed ?? []) best = Math.max(best, t.longestRunSec ?? 0);
  return best;
}

/** "12 min" for whole minutes, else "2:30 min". */
export function fmtMinutes(sec: number): string {
  return sec % 60 === 0 ? `${sec / 60} min` : `${fmtClock(sec)} min`;
}

/** Waypoints of the route drawn on the Climb tab: start, end of B1, B2, B3, taper, summit. */
export const ROUTE: [number, number][] = [[0, 130], [60, 118], [120, 92], [180, 70], [240, 44], [290, 14]];
export const ROUTE_STAGES = ["B1 Found.", "B2 Build", "B3 Sharpen", "Taper", "Race"] as const;

/**
 * Where Kyle is on the route. Blocks 1–3 each fill one segment; the taper fills the last two,
 * so the marker reaches the summit flag on race day.
 */
export function routePosition(week: Week, isoToday: string): { x: number; y: number; stage: number } {
  const day = (iso: string) => new Date(iso + "T12:00:00").getTime() / 86400000;
  if (isoToday >= week.raceDate) return { x: ROUTE[5][0], y: ROUTE[5][1], stage: 4 };
  const m = week.block.match(/block\s*(\d)/i);
  const stage = /taper/i.test(week.block) ? 3 : m ? Math.min(3, Math.max(0, Number(m[1]) - 1)) : 0;
  const into = Math.min(7, Math.max(0, day(isoToday) - day(week.startDate)));
  const frac = Math.min(1, Math.max(0, (week.week - 1 + into / 7) / Math.max(1, week.blockWeeks)));
  const t = stage < 3 ? stage + frac : 3 + 2 * frac; // position along the polyline, 0 to 5
  const i = Math.min(4, Math.floor(t));
  const f = t - i;
  const [x0, y0] = ROUTE[i];
  const [x1, y1] = ROUTE[i + 1];
  return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, stage };
}
