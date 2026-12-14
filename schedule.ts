import type { Session, SessionChange, SessionLog, Week } from "./types";

/**
 * Moving and skipping sessions. Kyle's changes live in app state (not in the plan),
 * so a rebuilt week never wipes them and the weekly build can see what he moved or skipped.
 *
 * Rules (from the coaching rules):
 * - Missed days don't stack: a main session can only move to a day with no other main session.
 * - Only within the same week, to today or later. Finished sessions can't move.
 * - The engine day never lands the day before the quality (interval) session.
 * - An optional session on the target day is skipped automatically to make room.
 */

const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
/** Start times from the training profile: Mon–Fri 6:30 AM, Sat 8:00 AM, Sun 8:30 AM. */
const START_MIN: Record<string, number> = { SUN: 8 * 60 + 30, SAT: 8 * 60, MON: 390, TUE: 390, WED: 390, THU: 390, FRI: 390 };

export function dowOf(iso: string): string {
  return DOW[new Date(iso + "T12:00:00").getDay()];
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function clock(min: number, withAmPm: boolean): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")}${withAmPm ? (h < 12 ? " AM" : " PM") : ""}`;
}

/** Start minute (after midnight) for a session on this date. */
export function startMinute(iso: string): number {
  return START_MIN[dowOf(iso)];
}

/** "6:30–7:20 AM" for a session of `minutes` on this date. */
export function windowFor(iso: string, minutes: number): string {
  const a = startMinute(iso);
  const b = a + minutes;
  const sameHalf = a < 720 === b < 720;
  return `${clock(a, !sameHalf)}–${clock(b, true)}`;
}

/** Start and end minutes from a window like "6:30–7:20 AM" or "11:30 AM–12:15 PM"; null if unreadable. */
export function parseWindow(w: string): { start: number; end: number } | null {
  const m = w.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?\s*[–—-]\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return null;
  const to = (h: string, mm: string, ap: string) => ((Number(h) % 12) + (ap.toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(mm);
  const end = to(m[4], m[5], m[6]);
  let start = to(m[1], m[2], m[3] ?? m[6]);
  if (!m[3] && start > end) start = to(m[1], m[2], "AM");
  return end > start ? { start, end } : null;
}

/** Apply Kyle's changes to a week: new dates, recomputed windows, skipped flags; sorted by date. */
export function applyChanges(week: Week, changes: Record<string, SessionChange> | undefined): Week {
  if (!changes) return week;
  const sessions = week.sessions.map((s): Session => {
    const c = changes[s.id];
    if (!c) return s;
    const moved = c.date && c.date !== s.date ? { date: c.date, dow: dowOf(c.date), window: windowFor(c.date, s.minutes), movedFrom: s.date } : {};
    return { ...s, ...moved, ...(c.skipped ? { skipped: true } : {}) };
  });
  sessions.sort((a, b) => (a.date === b.date ? Number(a.optional) - Number(b.optional) : a.date < b.date ? -1 : 1));
  return { ...week, sessions };
}

/** Main sessions that still count (not skipped). */
export function isActiveMain(s: Session): boolean {
  return !s.optional && !s.skipped;
}

/** Days this session can move to. `week` must already have changes applied. */
export function moveTargets(session: Session, week: Week, today: string, logs: Record<string, SessionLog>): string[] {
  if (logs[session.id]?.finishedAt) return [];
  const out: string[] = [];
  const quality = week.sessions.find((s) => s.kind === "Quality" && !s.skipped && s.id !== session.id);
  for (let d = week.startDate; d <= week.endDate; d = addDays(d, 1)) {
    if (d < today || d === session.date) continue;
    const there = week.sessions.filter((s) => s.date === d && s.id !== session.id);
    if (!session.optional && there.some((s) => isActiveMain(s))) continue; // no doubling up
    if (session.optional && there.some((s) => !s.skipped)) continue; // optional only into an empty day
    if (session.kind === "Engine" && quality && addDays(d, 1) === quality.date) continue;
    if (session.kind === "Quality") {
      const engine = week.sessions.find((s) => s.kind === "Engine" && !s.skipped);
      if (engine && addDays(engine.date, 1) === d) continue;
    }
    out.push(d);
  }
  return out;
}

/**
 * The changes to save when moving `session` to `date`: the move itself, plus auto-skipping
 * any optional session already on that day. Moving back to its planned date clears the move.
 */
export function changesForMove(session: Session, date: string, week: Week, changes: Record<string, SessionChange>, at: string): Record<string, SessionChange> {
  const planned = session.movedFrom ?? session.date;
  // A change with no date and no skip is a "cleared" record; it stays so merging can't bring the old change back.
  const out: Record<string, SessionChange> = { [session.id]: date === planned ? { at } : { date, at } };
  for (const s of week.sessions) {
    if (s.id === session.id) continue;
    // Make room on the new day…
    if (s.date === date && s.optional && !s.skipped) out[s.id] = { skipped: true, auto: true, at };
    // …and give back the day it leaves, if the app had cleared an optional session there.
    if (s.date === session.date && changes[s.id]?.auto) out[s.id] = { at };
  }
  return out;
}

/** The changes to save when skipping (or un-skipping) a session. */
export function changesForSkip(session: Session, skip: boolean, at: string): Record<string, SessionChange> {
  return { [session.id]: skip ? { skipped: true, at } : { at } };
}

/** Merge two copies of the changes map, keeping the newer entry for each session. */
export function mergeChanges(a: Record<string, SessionChange> = {}, b: Record<string, SessionChange> = {}): Record<string, SessionChange> {
  const out = { ...a };
  for (const [id, c] of Object.entries(b)) if (!out[id] || c.at > out[id].at) out[id] = c;
  return out;
}
