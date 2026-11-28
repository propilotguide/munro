"use client";

import Nav from "@/components/Nav";
import { coreLiftIds } from "@/lib/plan";
import { usePlan, useToday } from "@/lib/plan-store";
import { useStore } from "@/lib/store";
import type { SetItem } from "@/lib/types";

const START_LB = 275;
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

  const w = state.weighIns;
  const now = w.length ? w[w.length - 1].lb : START_LB;
  const pct = Math.min(100, Math.max(0, ((START_LB - now) / (START_LB - GOAL_LB)) * 100));

  return (
    <>
      <main className="page">
        <div>
          <div className="sub">Current summit</div>
          <h1 className="title">{week.raceLabel}</h1>
        </div>

        <section className="card dark" style={{ padding: 16, gap: 10 }}>
          <svg role="img" aria-label="Route to the 5K: Block 1 Foundation, Block 2 Build, Block 3 Sharpen, Taper, then race day. You are in Block 1." viewBox="0 0 318 150" style={{ width: "100%", height: "auto" }}>
            <path d="M0 150 L0 130 L60 118 L120 92 L180 70 L240 44 L290 14 L318 30 L318 150 Z" fill="#26322C" />
            <path d="M0 130 L60 118 L120 92 L180 70 L240 44 L290 14" fill="none" stroke="#C9B8E6" strokeWidth="2" strokeDasharray="4 5" />
            <circle cx="22" cy="126" r="7" fill="#C9B8E6" />
            {[[60, 118], [120, 92], [180, 70], [240, 44]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill="#F2F3F0" />)}
            <path d="M290 14 l0 -12 l12 5 l-12 5" fill="#C9B8E6" />
          </svg>
          <div className="grid5" style={{ fontSize: 11, color: "var(--dark-muted)", textAlign: "center", gap: 2 }}>
            <span style={{ color: "var(--heather-soft)", fontWeight: 600 }}>B1 Found.</span><span>B2 Build</span><span>B3 Sharpen</span><span>Taper</span><span>Race</span>
          </div>
          <div style={{ fontSize: 13 }}>{week.block.split(" · ")[0]} · Week {week.week} · next camp: <span style={{ color: "var(--heather-soft)", fontWeight: 600 }}>{week.nextCamp}</span></div>
        </section>

        <section className="card" style={{ gap: 12 }}>
          <h2 className="display">Body weight</h2>
          <div className="row" style={{ fontSize: 13, color: "var(--muted)" }}>
            <span>Start {START_LB} lb</span>
            <span style={{ color: "var(--ink)", fontWeight: 600 }}>Now {now} lb</span>
            <span>Goal {GOAL_LB}</span>
          </div>
          <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to goal weight">
            <div style={{ width: `${Math.max(pct, 2)}%` }} />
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
          <div className="stat">Longest continuous run<b>— min</b>Goal: 30 by Feb</div>
          <div className="stat">Pull-ups (band)<b>{best("pullup", "last") ?? "3–4 reps"}</b>Goal: lighter band</div>
        </div>
      </main>
      <Nav />
    </>
  );
}
