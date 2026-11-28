"use client";

import Link from "next/link";
import Nav from "@/components/Nav";
import { PLAN } from "@/lib/plan";
import { useStore } from "@/lib/store";

export default function Week() {
  const { state, synced } = useStore();
  const sessions = PLAN.sessions;
  const doneIds = new Set(Object.values(state.logs).filter((l) => l.finishedAt).map((l) => l.sessionId));

  // Week 1 easy minutes: Wed ruck 30 + Fri run-walk 30 + Sun run-walk 15 + Mon/warm-up walking ~30.
  const easyPlanned = 105;
  const easyDone = (doneIds.has("b1w1-wed") ? 30 : 0) + (doneIds.has("b1w1-fri") ? 30 : 0) + (doneIds.has("b1w1-sun") ? 15 : 0) + (doneIds.has("b1w1-mon") ? 30 : 0);
  const runPlanned = 33;
  const runDone = (doneIds.has("b1w1-fri") ? 18 : 0) + (doneIds.has("b1w1-sun") ? 15 : 0);
  const mobDone = (doneIds.has("b1w1-wed") ? 1 : 0) + (doneIds.has("b1w1-mon") ? 1 : 0);

  return (
    <>
      <main className="page" style={{ gap: 12 }}>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div>
            <div className="sub">{PLAN.block} · Week {PLAN.week} of 4</div>
            <h1 className="title">Dec 1 – 7</h1>
          </div>
          <span className="tag Easy" style={{ fontSize: 12, padding: "6px 10px" }}>{synced ? "Synced" : "On this device"}</span>
        </div>

        <div className="grid3" style={{ gap: 8 }}>
          <div className="stat">Easy cardio (min)<b>{easyDone}/{easyPlanned}</b></div>
          <div className="stat">Running (min)<b>{runDone}/{runPlanned}</b></div>
          <div className="stat">Mobility<b>{mobDone}/2</b></div>
        </div>

        {sessions.map((s) => {
          const done = doneIds.has(s.id);
          return (
            <Link key={s.id} href={done ? "/log" : `/session/${s.id}`} style={{ display: "flex", gap: 12, alignItems: "stretch" }}>
              <div style={{ width: 40, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>{s.dow}</span>
                <span className="display" style={{ fontSize: 18, fontWeight: 700 }}>{Number(s.date.slice(8))}</span>
              </div>
              <div
                style={{
                  flex: 1,
                  borderRadius: 14,
                  padding: "10px 12px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 3,
                  background: s.optional ? "transparent" : "var(--card)",
                  border: s.optional ? "1px dashed #b9c0bb" : "none",
                  opacity: done ? 0.6 : 1,
                }}
              >
                <div className="row">
                  <span style={{ fontWeight: 600, fontSize: 14 }}>{done ? "✓ " : ""}{s.title}</span>
                  <span className={`tag ${s.kind}`}>{s.kind}</span>
                </div>
                <div className="small">{s.window} · {s.location} · {s.optional ? "optional" : `${s.minutes} min`}</div>
              </div>
            </Link>
          );
        })}
      </main>
      <Nav />
    </>
  );
}
