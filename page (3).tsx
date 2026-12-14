"use client";

import Nav from "@/components/Nav";
import { ROUTE, ROUTE_STAGES, fmtMinutes, longestRunSec, routePosition } from "@/lib/coach";
import { coreLiftIds } from "@/lib/plan";
import { usePlan, useToday } from "@/lib/plan-store";
import { useStore } from "@/lib/store";
import type { SetItem } from "@/lib/types";

const FALLBACK_START_LB = 275;
const GOAL_LB = 240;

export default function Climb() {
  const { state } = useStore();
  const { weekFor } = usePlan();
  const today = useToday();
  if (!today) return null;
  const week = weekFor(today);
  const ids = coreLiftIds(week);
  const items = week.sessions.flatMap((s) => s.groups.flatMap((g) => g.items)).filter((i): i is SetItem => i.type === "sets" && ids.includes(i.id)).filter((it, i, arr) => arr.findIndex((x) => x.id === it.id) === i);
  const finished = Object.values(state.logs).filter((l) => l.finishedAt).sort((a, b) => (a.finishedAt! < b.finishedAt! ? -1 : 1));

  const best = (id: string, which: "first" | "last") => {
    const list = which === "first" ? finished : [...finished].reverse();
    for (const l of list) {
      const sets = l.sets.filter((s) => s.itemId === id && s.done);
      if (sets.length) {
        const top = sets.reduce((a, b) => ((b.weight ?? 0) > (a.weight ?? 0) || ((b.weight ?? 0) === (a.weight ?? 0) && (b.reps ?? 0) > (a.reps ?? 0)) ? b : a));
        return top.weight ? `${top.weight} × ${top.reps ?? "?"}` : `${top.reps ?? "?"} reps`;
      }
    }
    return null;
  };

  // Start is the first weigh-in on record, so it follows the data instead of a fixed number.
  const w = [...state.weighIns].sort((a, b) => (a.date < b.date ? -1 : 1));
  const startLb = w.length ? w[0].lb : FALLBACK_START_LB;
  const now = w.length ? w[w.length - 1].lb : startLb;
  const change = Math.round((now - startLb) * 10) / 10;
  const pct = startLb > GOAL_LB ? Math.min(100, Math.max(0, ((startLb - now) / (startLb - GOAL_LB)) * 100)) : 0;

  const pos = routePosition(week, today);
  const runSec = longestRunSec(state.logs);
  const line = ROUTE.map(([x, y]) => `${x} ${y}`).join(" L");

  return (
    <>
      <main className="page">
        <div>
          <div className="sub">Current summit</div>
          <h1 className="title">{week.raceLabel}</h1>
        </div>

        <section className="card dark" style={{ padding: 16, gap: 10 }}>
          <svg role="img" aria-label={`Route to the race: Block 1 Foundation, Block 2 Build, Block 3 Sharpen, Taper, then race day. You are at ${ROUTE_STAGES[pos.stage]}.`} viewBox="0 0 318 150" style={{ width: "100%", height: "auto" }}>
            <path d={`M0 150 L${line} L318 30 L318 150 Z`} fill="#26322C" />
            <path d={`M${line}`} fill="none" stroke="#C9B8E6" strokeWidth="2" strokeDasharray="4 5" />
            {ROUTE.slice(1, 5).map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill="#F2F3F0" />)}
            <path d="M290 14 l0 -12 l12 5 l-12 5" fill="#C9B8E6" />
            <circle cx={pos.x} cy={pos.y} r="7" fill="#C9B8E6" stroke="#26322C" strokeWidth="2" />
          </svg>
          <div className="grid5" style={{ fontSize: 11, color: "var(--dark-muted)", textAlign: "center", gap: 2 }}>
            {ROUTE_STAGES.map((label, i) => (
              <span key={label} style={i === pos.stage ? { color: "var(--heather-soft)", fontWeight: 600 } : undefined}>{label}</span>
            ))}
          </div>
          <div style={{ fontSize: 13 }}>{week.block.split(" · ")[0]} · Week {week.week} · next camp: <span style={{ color: "var(--heather-soft)", fontWeight: 600 }}>{week.nextCamp}</span></div>
        </section>

        <section className="card" style={{ gap: 12 }}>
          <h2 className="display">Body weight</h2>
          <div className="row" style={{ fontSize: 13, color: "var(--muted)" }}>
            <span>Start {startLb} lb</span>
            <span style={{ color: "var(--ink)", fontWeight: 600 }}>Now {now} lb</span>
            <span>Goal {GOAL_LB}</span>
          </div>
          <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to goal weight">
            <div style={{ width: `${Math.max(pct, 2)}%` }} />
          </div>
          <div className="small">
            {change === 0 ? "Even with your first weigh-in." : change < 0 ? `Down ${Math.abs(change)} lb since ${w[0].date}.` : `Up ${change} lb since ${w[0].date}. The weekly average is what counts.`}
          </div>
        </section>

        <section className="card">
          <h2 className="display">Core lifts · {week.block.split(" · ")[0]}</h2>
          {items.map((it) => (
            <div className="row" key={it.id}>
              <span>{it.name}</span>
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className="small">{best(it.id, "first") ?? "—"}</span>
                <span style={{ fontWeight: 600 }}>{best(it.id, "last") ?? "—"}</span>
              </span>
            </div>
          ))}
          <div className="small">First logged → latest best set.</div>
        </section>

        <div className="grid2">
          <div className="stat">Longest continuous run<b>{runSec ? fmtMinutes(runSec) : "— min"}</b>Goal: 30 by Feb</div>
          <div className="stat">Pull-ups (band)<b>{best("pullup", "last") ?? "3–4 reps"}</b>Goal: lighter band</div>
        </div>
      </main>
      <Nav />
    </>
  );
}
