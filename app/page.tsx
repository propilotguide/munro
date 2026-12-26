"use client";

import Link from "next/link";
import { useState } from "react";
import Nav from "@/components/Nav";
import { FLEX_NOTES, TIME_OPTIONS, type TimeOption, flexSession, formatDate, targetFor, weeksToRace } from "@/lib/coach";
import { usePlan } from "@/lib/plan-store";
import { GOAL, WEEKLY } from "@/lib/program";
import { localDate, recommend, runPace, titleFor } from "@/lib/recommend";
import { addDays, dowOf } from "@/lib/schedule";
import { useStore } from "@/lib/store";
import { useTraining } from "@/lib/use-training";
import type { SetItem, WorkoutPick } from "@/lib/types";

export default function Today() {
  const { today, ctx, sofar, upcoming, state } = useTraining();
  const { getSession } = usePlan();
  if (!today || !ctx || !sofar) return null;

  const mine = upcoming.find((p) => p.session.date === today);
  const later = upcoming.filter((p) => p !== mine);
  const doneToday = Object.values(state.logs).filter((l) => l.finishedAt && localDate(l.finishedAt) === today);
  const tomorrow = addDays(today, 1);
  const pace = runPace(sofar);
  const weighIns = state.weighIns.filter((w) => w.date > addDays(today, -7));
  const latest = state.weighIns[state.weighIns.length - 1];
  const avg = weighIns.length ? weighIns.reduce((a, w) => a + w.lb, 0) / weighIns.length : latest?.lb;

  return (
    <>
      <main className="page">
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div>
            <div className="sub">{formatDate(today)}</div>
            <h1 className="title">{greeting()}, Kyle</h1>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="small">5K in</div>
            <div className="display" style={{ fontSize: 20, fontWeight: 700, color: "var(--heather)" }}>{weeksToRace(today, GOAL.raceDate)} wks</div>
          </div>
        </div>

        {doneToday.map((l) => (
          <section className="card" key={l.sessionId}>
            <div className="row"><b>✓ {getSession(l.sessionId)?.title ?? "Workout"}</b><Link className="link" href="/log">View log</Link></div>
          </section>
        ))}

        {mine ? (
          <Picked pick={mine} />
        ) : doneToday.length === 0 ? (
          <section className="card dark" aria-label="Choose today's workout">
            <div>
              <div className="eyebrow" style={{ color: "var(--heather-soft)" }}>Training today?</div>
              <div className="display" style={{ fontSize: 24, fontWeight: 700 }}>Good choices right now</div>
            </div>
            {recommend(ctx, "Garage", 60, "ok").map((o) => (
              <Link href={`/choose?date=${today}&blocks=${o.blocks.join(",")}`} key={o.blocks.join()} style={{ borderTop: "1px solid var(--dark-line)", paddingTop: 10 }}>
                <div style={{ fontWeight: 600 }}>{titleFor(o.blocks, ctx.nextStrength)}</div>
                <div style={{ fontSize: 13, color: "var(--dark-muted)" }}>{o.why}</div>
              </Link>
            ))}
            <Link href="/choose" className="btn light">Something else</Link>
          </section>
        ) : null}

        {later.map((p) => (
          <section className="card" key={p.session.id}>
            <div className="row">
              <span><b>{p.session.date === tomorrow ? "Tomorrow" : dayLong(p.session.date)}</b><br />{p.session.title}<br /><span className="small">{p.session.window} · {p.session.location}</span></span>
              <Edit pick={p} />
            </div>
          </section>
        ))}
        {!later.some((p) => p.session.date === tomorrow) && <Link href={`/choose?date=${tomorrow}`} className="btn ghost">Plan tomorrow</Link>}

        <div className="grid2">
          <Link href="/climb" className="stat">
            Race: run step
            <b>{Math.min(pace.done + 1, pace.total)} of {pace.total}</b>
            <span>{pace.left === 0 ? "Race-ready" : "to 30 min nonstop"}</span>
          </Link>
          <Link href="/week" className="stat">
            Strength, 7 days
            <b>{Math.min(sofar.week.strength, 9)} of {WEEKLY.strength}</b>
            <span>Runs: {sofar.week.run} of {WEEKLY.run}</span>
          </Link>
          <Link href="/log" className="stat" style={{ gridColumn: "1 / -1" }}>
            {weighIns.length ? "Weight, 7-day average" : "Last weigh-in"}
            <b>{avg ? `${avg.toFixed(1)} lb` : "—"}</b>
            <span>Goal {GOAL.weightLb} lb. Tap to add one.</span>
          </Link>
        </div>
      </main>
      <Nav />
    </>
  );
}

function Picked({ pick }: { pick: WorkoutPick }) {
  const { state } = useStore();
  const [less, setLess] = useState<TimeOption | null>(null);
  const s = pick.session;
  const shown = less ? flexSession(s, less) : s;
  const started = state.logs[s.id];
  const core = shown.groups.flatMap((g) => g.items).filter((i): i is SetItem => i.type === "sets" && i.core);
  const shorter = TIME_OPTIONS.filter((m) => m < s.minutes);
  return (
    <section className="card dark" aria-label="Today's workout">
      <div className="row">
        <span className="eyebrow" style={{ color: "var(--heather-soft)" }}>Today · {dowOf(s.date)}</span>
        <span className="small" style={{ color: "var(--dark-muted)" }}>{s.window} · {s.location}</span>
      </div>
      <div className="display" style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>{s.title}</div>
      <div style={{ fontSize: 13, color: "var(--dark-muted)" }}>{s.focus}</div>
      {core.map((c) => {
        const t = targetFor(c, state.logs, s.id);
        return <div className="row" key={c.id}><span>{c.name}</span><b style={{ whiteSpace: "nowrap" }}>{t.load.replace("/hand", "")} × {t.reps}</b></div>;
      })}
      {!started && shorter.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="small" style={{ color: "var(--dark-muted)" }}>Time changed?</div>
          <div className="chips">
            <button className={`chip dark ${less === null ? "on" : ""}`} aria-pressed={less === null} onClick={() => setLess(null)}>Full</button>
            {shorter.map((m) => <button key={m} className={`chip dark ${m === less ? "on" : ""}`} aria-pressed={m === less} onClick={() => setLess(m)}>{m} min</button>)}
          </div>
          {less && <div className="small" style={{ color: "var(--heather-soft)" }}>{s.kind === "Strength" ? FLEX_NOTES[less] : "Same format, fewer rounds."}</div>}
        </div>
      )}
      <Link href={`/session/${s.id}?m=${started?.minutesChosen ?? less ?? 60}`} className="btn light">{started ? "Resume" : "Start"}</Link>
      {!started && <Edit pick={pick} dark />}
    </section>
  );
}

function Edit({ pick, dark = false }: { pick: WorkoutPick; dark?: boolean }) {
  const { setPicks } = useStore();
  const color = dark ? { color: "var(--heather-soft)" } : undefined;
  return (
    <span style={{ display: "flex", gap: 16 }}>
      <Link className="link" style={color} href={`/choose?edit=${pick.session.id}`}>Change</Link>
      <button className="link" style={color} onClick={() => setPicks([{ ...pick, removed: true, at: new Date().toISOString() }])}>Remove</button>
    </span>
  );
}

const dayLong = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening";
}
