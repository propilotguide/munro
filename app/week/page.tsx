"use client";

import Link from "next/link";
import Nav from "@/components/Nav";
import { usePlan } from "@/lib/plan-store";
import { WEEKLY } from "@/lib/program";
import { localDate } from "@/lib/recommend";
import { addDays } from "@/lib/schedule";
import { useStore } from "@/lib/store";
import { useTraining } from "@/lib/use-training";

export default function LastSevenDays() {
  const { synced } = useStore();
  const { state, today, sofar: ctx, upcoming } = useTraining();
  const { getSession } = usePlan();
  if (!today || !ctx) return null;
  const w = ctx.week;
  const cardio = w.easyMin + w.hardMin;
  const done = Object.values(state.logs).filter((l) => l.finishedAt && localDate(l.finishedAt) > addDays(today, -7)).sort((a, b) => (a.finishedAt! < b.finishedAt! ? 1 : -1));
  const rows: [string, number, number][] = [["Strength", w.strength, WEEKLY.strength], ["Easy runs", w.run, WEEKLY.run], ["Intervals", w.quality, WEEKLY.quality], ["Engine", w.engine, WEEKLY.engine], ["Mobility", w.mobility, WEEKLY.mobility]];
  const fmt = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  return (
    <>
      <main className="page">
        <div className="row" style={{ alignItems: "flex-end" }}>
          <h1 className="title">Last 7 days</h1>
          <span className="tag Easy">{synced ? "Synced" : "On this device"}</span>
        </div>
        <section className="card">
          {rows.map(([name, n, goal]) => (
            <div key={name} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <div className="row"><span>{name}</span><b>{n} of {goal}</b></div>
              <div className="bar" aria-hidden="true"><div style={{ width: `${Math.min(100, (n / goal) * 100)}%` }} /></div>
            </div>
          ))}
          <div className="small">These steer your suggestions. Nothing carries over if you miss it.</div>
        </section>
        <div className="grid2">
          <div className="stat">Run-walk minutes<b>{w.runMin}</b><span>{Math.floor(ctx.runRoomMin)} more fits this week</span></div>
          <div className="stat">Easy cardio<b>{cardio ? `${Math.round((w.easyMin / cardio) * 100)}%` : "—"}</b><span>Aim for about 80%</span></div>
        </div>
        {upcoming.length > 0 && <h2 className="display section">You chose</h2>}
        {upcoming.map((p) => (
          <Link href={`/choose?edit=${p.session.id}`} className="card" key={p.session.id} style={{ gap: 2 }}>
            <b>{p.session.title}</b><span className="small">{fmt(p.session.date)} · {p.session.window} · {p.session.location}</span>
          </Link>
        ))}
        <h2 className="display section">Done</h2>
        {done.length === 0 && <div className="small">Nothing finished in the last 7 days.</div>}
        {done.map((l) => (
          <div className="card" key={l.sessionId} style={{ gap: 2 }}><b>✓ {getSession(l.sessionId)?.title ?? "Workout"}</b><span className="small">{fmt(localDate(l.finishedAt!))}</span></div>
        ))}
        <Link href="/choose" className="btn primary">Choose a workout</Link>
      </main>
      <Nav />
    </>
  );
}
