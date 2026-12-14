"use client";

import Link from "next/link";
import { useState } from "react";
import MoveSkip from "@/components/MoveSkip";
import Nav from "@/components/Nav";
import { usePlan, useToday } from "@/lib/plan-store";
import { useStore } from "@/lib/store";

export default function Week() {
  const { state, synced } = useStore();
  const { weekFor } = usePlan();
  const today = useToday();
  const [openId, setOpenId] = useState<string | null>(null);
  if (!today) return null;
  const week = weekFor(today);
  const sessions = week.sessions;
  const doneIds = new Set(Object.values(state.logs).filter((l) => l.finishedAt).map((l) => l.sessionId));

  const total = (k: "easy" | "run" | "mobility", onlyDone: boolean) =>
    sessions.filter((s) => !s.skipped && (!onlyDone || doneIds.has(s.id))).reduce((a, s) => a + (s.tally?.[k] ?? 0), 0);
  const easyPlanned = total("easy", false);
  const easyDone = total("easy", true);
  const runPlanned = total("run", false);
  const runDone = total("run", true);
  const mobPlanned = total("mobility", false);
  const mobDone = total("mobility", true);
  const fmt = (iso: string, withMonth: boolean) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", withMonth ? { month: "short", day: "numeric" } : { day: "numeric" });
  const sameMonth = week.startDate.slice(0, 7) === week.endDate.slice(0, 7);

  return (
    <>
      <main className="page" style={{ gap: 12 }}>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div>
            <div className="sub">{week.block} · Week {week.week} of {week.blockWeeks}</div>
            <h1 className="title">{fmt(week.startDate, true)} – {fmt(week.endDate, !sameMonth)}</h1>
          </div>
          <span className="tag Easy" style={{ fontSize: 12, padding: "6px 10px" }}>{synced ? "Synced" : "On this device"}</span>
        </div>

        <div className="grid3" style={{ gap: 8 }}>
          <div className="stat">Easy cardio (min)<b>{easyDone}/{easyPlanned}</b></div>
          <div className="stat">Running (min)<b>{runDone}/{runPlanned}</b></div>
          <div className="stat">Mobility<b>{mobDone}/{mobPlanned}</b></div>
        </div>

        {sessions.map((s) => {
          const done = doneIds.has(s.id);
          const openRow = openId === s.id;
          return (
            <div key={s.id} style={{ display: "flex", gap: 12, alignItems: "stretch" }}>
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
                  gap: 6,
                  background: s.optional || s.skipped ? "transparent" : "var(--card)",
                  border: s.optional || s.skipped ? "1px dashed #b9c0bb" : "none",
                  opacity: done || s.skipped ? 0.6 : 1,
                }}
              >
                <Link href={done ? "/log" : `/session/${s.id}`} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <div className="row">
                    <span style={{ fontWeight: 600, fontSize: 14, textDecoration: s.skipped ? "line-through" : undefined }}>{done ? "✓ " : ""}{s.title}</span>
                    <span className={`tag ${s.kind}`}>{s.skipped ? "Skipped" : s.kind}</span>
                  </div>
                  <div className="small">
                    {s.window} · {s.location} · {s.optional ? "optional" : `${s.minutes} min`}
                    {s.movedFrom ? ` · moved from ${new Date(s.movedFrom + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" })}` : ""}
                  </div>
                </Link>
                {!done && (openRow || s.skipped || s.movedFrom) ? (
                  <MoveSkip session={s} week={week} today={today} />
                ) : !done ? (
                  <button className="small" style={{ alignSelf: "flex-start", background: "none", border: "none", padding: 0, color: "var(--heather)", fontWeight: 600 }} onClick={() => setOpenId(s.id)}>
                    Move or skip
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </main>
      <Nav />
    </>
  );
}
