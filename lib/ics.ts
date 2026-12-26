import { targetFor } from "./coach";
import { addDays, applyChanges, parseWindow, startMinute } from "./schedule";
import type { AppState, SetItem, Week } from "./types";

/**
 * Builds the calendar feed (iCalendar / .ics) that Kyle's calendar subscribes to.
 * One event per session, at its planned window, with Kyle's moves and skips applied.
 * Event ids stay the same when a session moves, so calendars move the event instead of duplicating it.
 */

const TZ = "America/Los_Angeles";

// Standard US Pacific rules, so every calendar app reads the local times correctly.
const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${TZ}`,
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:-0800",
  "TZOFFSETTO:-0700",
  "TZNAME:PDT",
  "DTSTART:19700308T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:-0700",
  "TZOFFSETTO:-0800",
  "TZNAME:PST",
  "DTSTART:19701101T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 bytes are folded, as the format requires. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (bytes.encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

function local(iso: string, minute: number): string {
  const extraDays = Math.floor(minute / 1440);
  const m = minute % 1440;
  const d = addDays(iso, extraDays).replace(/-/g, "");
  return `${d}T${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
}

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function buildCalendar(weeks: Week[], state: AppState | null, origin: string, now = new Date()): string {
  const logs = state?.logs ?? {};
  const lines: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Munro//Training//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Munro training", `X-WR-TIMEZONE:${TZ}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H", ...VTIMEZONE];

  // Only workouts Kyle chose, plus old planned sessions he actually finished. Nothing is filled in for him.
  const chosen = Object.values(state?.picks ?? {}).filter((p) => !p.removed).map((p) => p.session);
  const past = weeks.flatMap((w) => applyChanges(w, state?.changes).sessions).filter((s) => logs[s.id]?.finishedAt);
  {
    for (const s of [...past, ...chosen]) {
      if (s.skipped) continue;
      const done = !!logs[s.id]?.finishedAt;
      // Use the session's own window (moved sessions get a recomputed one); fall back to the schedule.
      const win = parseWindow(s.window) ?? { start: startMinute(s.date), end: startMinute(s.date) + s.minutes };

      const core = s.groups.flatMap((g) => g.items).filter((i): i is SetItem => i.type === "sets" && i.core);
      const desc = [
        s.subtitle,
        s.focus,
        core.length ? "" : null,
        ...core.map((c) => {
          const t = targetFor(c, logs, s.id);
          return `${c.name}: ${t.load.replace("/hand", " per hand")} × ${t.reps}`;
        }),
        s.movedFrom ? `\nMoved from ${s.movedFrom}.` : null,
        "",
        `Open in Munro: ${origin}/session/${s.id}`,
      ].filter((x): x is string => x !== null);

      lines.push(
        "BEGIN:VEVENT",
        `UID:${s.id}@munro`,
        `DTSTAMP:${utcStamp(now)}`,
        `DTSTART;TZID=${TZ}:${local(s.date, win.start)}`,
        `DTEND;TZID=${TZ}:${local(s.date, win.end)}`,
        `SUMMARY:${esc(`${done ? "✓ " : ""}${s.optional ? "Optional · " : ""}${s.title}`)}`,
        `LOCATION:${esc(s.location)}`,
        `DESCRIPTION:${esc(desc.join("\n"))}`,
        `URL:${origin}/session/${s.id}`,
        `CATEGORIES:${s.kind}`,
        // Optional sessions show as free so they don't block meetings.
        `TRANSP:${s.optional || done ? "TRANSPARENT" : "OPAQUE"}`,
      );
      if (!s.optional && !done) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(s.title)}`, "TRIGGER:-PT15M", "END:VALARM");
      lines.push("END:VEVENT");
    }
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
