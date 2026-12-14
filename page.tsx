"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import MoveSkip from "@/components/MoveSkip";
import Nav from "@/components/Nav";
import { usePlan } from "@/lib/plan-store";
import { FLEX_NOTES, TIME_OPTIONS, type TimeOption, estimateMinutes, flexSession, formatDate, targetFor, todayISO, weeksToRace } from "@/lib/coach";
import { useStore } from "@/lib/store";
import type { SetItem } from "@/lib/types";

export default function Today() {
  const { state } = useStore();
  const { sessionForDate } = usePlan();
  const [today, setToday] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<TimeOption>(60);
  useEffect(() => setToday(todayISO()), []);
  if (!today) return null;

  const { session, week, isToday } = sessionForDate(today);
  const flexed = flexSession(session, minutes);
  const done = state.logs[session.id]?.finishedAt;
  const core = flexed.groups.flatMap((g) => g.items).filter((i): i is SetItem => i.type === "sets" && i.core);
  const accessories = flexed.groups.flatMap((g) => g.items).filter((i) => i.type === "sets" && !i.core).map((i) => i.name);
  const timedMain = flexed.groups.flatMap((g) => g.items).filter((i) => i.type === "timed" && i.role === "main");

  const weighIns = state.weighIns;
  const lastWeek = weighIns.slice(-7);
  const avg = lastWeek.length ? lastWeek.reduce((a, w) => a + w.lb, 0) / lastWeek.length : null;

  return (
    <>
      <main className="page">
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div>
            <div className="sub">{formatDate(today)} · {session.location}</div>
            <h1 className="title">{greeting()}, Kyle</h1>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="small">5K in</div>
            <div className="display" style={{ fontSize: 20, fontWeight: 700, color: "var(--heather)" }}>{weeksToRace(today, week.raceDate)} wks</div>
          </div>
        </div>

        <section className="card dark" aria-label="Today's session">
          <div className="row">
            <span className="eyebrow" style={{ color: "var(--heather-soft)" }}>
              {isToday ? "Today" : `Next up · ${session.dow} ${session.date.slice(5).replace("-", "/")}`} · {week.block.split(" · ")[0]} W{week.week}
            </span>
            <span className="small" style={{ color: "var(--dark-muted)" }}>{session.window}</span>
          </div>
          <div className="display" style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>
            {session.title}
            <br />
            <span style={{ fontSize: 18, fontWeight: 500, color: "var(--dark-muted)" }}>{session.subtitle}</span>
          </div>
          <div style={{ fontSize: 13, color: "var(--dark-muted)" }}>{session.focus}</div>

          {session.minutes > 15 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div className="small" style={{ color: "var(--dark-muted)" }}>How much time do you have?</div>
              <div className="grid4">
                {TIME_OPTIONS.map((m) => (
                  <button key={m} className={`chip dark ${m === minutes ? "on" : ""}`} onClick={() => setMinutes(m)} aria-pressed={m === minutes}>
                    {m === 60 ? "60+" : m}
                  </button>
                ))}
              </div>
              <div className="small" style={{ color: "var(--heather-soft)" }}>
                {FLEX_NOTES[minutes]} About {minutes >= 60 ? session.minutes : Math.min(session.minutes, Math.round((estimateMinutes(flexed) / estimateMinutes(session)) * session.minutes))} min.
              </div>
            </div>
          )}

          {done ? (
            <Link href="/log" className="btn light">Done ✓ · view log</Link>
          ) : (
            <Link href={`/session/${session.id}?m=${minutes}`} className="btn light">Start session</Link>
          )}
          {!done && <MoveSkip session={session} week={week} today={today} dark />}
        </section>

        {core.length > 0 ? (
          <section className="card">
            <h2 className="display">{isToday ? "Today's" : "Next"} core lifts</h2>
            {core.map((c) => {
              const t = targetFor(c, state.logs, session.id);
              return (
                <div className="row" key={c.id}>
                  <span>{c.name}</span>
                  <span style={{ fontWeight: 600 }}>{t.load.replace("/hand", "")} × {t.reps}</span>
                </div>
              );
            })}
            {accessories.length > 0 && <div className="small">Plus {accessories.join(" · ")}</div>}
          </section>
        ) : (
          <section className="card">
            <h2 className="display">The plan</h2>
            {timedMain.map((t) => (
              <div className="row" key={t.id}><span>{t.name}</span></div>
            ))}
          </section>
        )}

        <div className="grid2">
          <Link href="/log" className="stat">
            Weekly average
            <b>{avg ? `${avg.toFixed(1)} lb` : "—"}</b>
            <span>{weighIns.length < 2 ? "Tap to log a weigh-in" : `Goal 240 lb`}</span>
          </Link>
          <Link href="/week" className="stat">
            This week
            <b>{week.sessions.filter((s) => !s.optional && !s.skipped && state.logs[s.id]?.finishedAt).length} / {week.sessions.filter((s) => !s.optional && !s.skipped).length}</b>
            <span>main sessions done</span>
          </Link>
        </div>
      </main>
      <Nav />
    </>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening";
}
