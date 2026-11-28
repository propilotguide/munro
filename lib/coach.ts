import { PLAN } from "./plan";
import type { Feel, Item, Session, SessionLog, SetItem, Superset, TimedItem } from "./types";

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

function lastLogFor(itemId: string, logs: Record<string, SessionLog>, beforeSessionId?: string): { log: SessionLog; sets: SessionLog["sets"] } | null {
  const done = Object.values(logs)
    .filter((l) => l.finishedAt && l.sessionId !== beforeSessionId && l.sets.some((s) => s.itemId === itemId && s.done))
    .sort((a, b) => (a.finishedAt! < b.finishedAt! ? 1 : -1));
  if (!done.length) return null;
  return { log: done[0], sets: done[0].sets.filter((s) => s.itemId === itemId && s.done) };
}

/**
 * Double progression on core lifts: when every set hits the top of the range at
 * about 2 reps in reserve (effort ≤ 8), add load and reset to the bottom.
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
  const effortOk = last.sets.every((s) => (s.effort ?? 7) <= 8);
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
export function weeksToRace(isoToday: string): number {
  const ms = new Date(PLAN.raceDate).getTime() - new Date(isoToday).getTime();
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
