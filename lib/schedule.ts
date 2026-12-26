import type { Session, SessionChange, Week } from "./types";

/**
 * Dates and time windows. Moves and skips made while Munro still planned the week are
 * applied to those old sessions, so past logs keep their right dates.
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
  return windowFrom(startMinute(iso), minutes);
}

export function windowFrom(a: number, minutes: number): string {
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

/** Merge two copies of a map, keeping the newer entry for each session. */
export function mergeNewest<T extends { at: string }>(a: Record<string, T> = {}, b: Record<string, T> = {}): Record<string, T> {
  const out = { ...a };
  for (const [id, c] of Object.entries(b)) if (!out[id] || c.at > out[id].at) out[id] = c;
  return out;
}
