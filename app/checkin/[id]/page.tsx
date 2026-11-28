"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { coachNote, targetFor } from "@/lib/coach";
import { usePlan } from "@/lib/plan-store";
import { useStore } from "@/lib/store";
import type { Feel, SetItem } from "@/lib/types";

const FEELS: { id: Feel; label: string; sub: string }[] = [
  { id: "easy", label: "Too easy", sub: "Had plenty left" },
  { id: "right", label: "Just right", sub: "Worked, not wrecked" },
  { id: "hard", label: "Too hard", sub: "Struggled to finish" },
  { id: "wrecked", label: "Wrecked", sub: "Need extra recovery" },
];

export default function CheckIn() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state, ready, saveLog } = useStore();
  const { getSession } = usePlan();
  const session = getSession(id);
  const log = state.logs[id];
  const [feel, setFeel] = useState<Feel>(log?.feel ?? "right");
  const [notes, setNotes] = useState(log?.notes ?? "");

  if (!ready) return null;
  if (!session || !log) {
    return (
      <main className="page no-nav">
        <h1 className="title">No session logged yet</h1>
        <button className="btn primary" onClick={() => router.push("/")}>Back to Today</button>
      </main>
    );
  }

  const done = log.sets.filter((s) => s.done);
  const efforts = done.map((s) => s.effort ?? 0).filter(Boolean);
  const avgEffort = efforts.length ? (efforts.reduce((a, b) => a + b, 0) / efforts.length).toFixed(1) : "—";
  const mins = log.finishedAt ? Math.round((new Date(log.finishedAt).getTime() - new Date(log.startedAt).getTime()) / 60000) : 0;

  // Preview next targets as if this feel were saved.
  const preview = { ...state.logs, [id]: { ...log, feel } };
  const core = session.groups.flatMap((g) => g.items).filter((i): i is SetItem => i.type === "sets" && i.core);

  const save = () => {
    saveLog({ ...log, feel, notes: notes.trim() || undefined, finishedAt: log.finishedAt ?? new Date().toISOString() });
    router.push("/");
  };

  return (
    <main className="page no-nav" style={{ gap: 16 }}>
      <div>
        <div className="eyebrow" style={{ color: "var(--moss)" }}>Session complete</div>
        <h1 className="title">{session.title}, done.</h1>
      </div>

      <div className="grid3">
        <div className="stat">Time<b>{mins ? `${mins} min` : "<1 min"}</b></div>
        <div className="stat">Sets<b>{done.length}</b></div>
        <div className="stat">Avg effort<b>{avgEffort}</b></div>
      </div>

      <section className="card">
        <h2 className="display" style={{ fontSize: 16 }}>How did that feel overall?</h2>
        <div className="grid2">
          {FEELS.map((f) => (
            <button key={f.id} className={`chip ${f.id === feel ? "on" : ""}`} style={{ height: "auto", minHeight: 60, textAlign: "left", padding: "10px 12px" }} onClick={() => setFeel(f.id)} aria-pressed={f.id === feel}>
              <span style={{ display: "block", fontSize: 15 }}>{f.label}</span>
              <span style={{ display: "block", fontSize: 12, fontWeight: 400, opacity: 0.85 }}>{f.sub}</span>
            </button>
          ))}
        </div>
        <label className="field" style={{ fontSize: 13 }}>
          Anything the coach should know?
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. left knee grumbled on split squats, slept 5 hrs" />
        </label>
      </section>

      <section className="card dark" style={{ gap: 8, padding: 16 }}>
        <div className="eyebrow" style={{ color: "var(--heather-soft)" }}>Coach · next time</div>
        <div style={{ fontSize: 14, lineHeight: 1.45 }}>{coachNote(feel)}</div>
        {core.map((c, i) => {
          const t = targetFor(c, preview);
          return (
            <div key={c.id} className="row" style={i === 0 ? { borderTop: "1px solid var(--dark-line)", paddingTop: 8 } : undefined}>
              <span style={{ color: "var(--dark-muted)" }}>{c.name}</span>
              <span style={{ fontWeight: 600 }}>{t.load.replace("/hand", "")} × {t.reps}</span>
            </div>
          );
        })}
      </section>

      <button className="btn primary" style={{ height: 56 }} onClick={save}>Save to log</button>
    </main>
  );
}
