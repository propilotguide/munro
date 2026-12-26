"use client";

import Link from "next/link";
import { notFound, useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { flexSession, fmtClock, fmtSet, longestRunIn, previousSets, RIR_HINT, RIR_OPTIONS, targetFor, targetRir, type TimeOption, TIME_OPTIONS } from "@/lib/coach";
import { usePlan } from "@/lib/plan-store";
import { useStore } from "@/lib/store";
import type { SessionLog, SetItem, SetLog, TimedItem, TimedLog } from "@/lib/types";

type Step =
  | { kind: "set"; item: SetItem; set: number; group: string; groupIdx: number; lifts: SetItem[]; rounds: number }
  | { kind: "timed"; item: TimedItem; group: string; groupIdx: number };

/** Supersets and circuits run round by round: A1 set 1, A2 set 1, A1 set 2, … */
function buildSteps(groups: { label: string; items: (SetItem | TimedItem)[] }[]): Step[] {
  const steps: Step[] = [];
  groups.forEach((g, groupIdx) => {
    const timed = g.items.filter((i): i is TimedItem => i.type === "timed");
    timed.forEach((t) => steps.push({ kind: "timed", item: t, group: g.label, groupIdx }));
    const lifts = g.items.filter((i): i is SetItem => i.type === "sets");
    const rounds = Math.max(0, ...lifts.map((l) => l.sets));
    for (let s = 1; s <= rounds; s++) for (const l of lifts) if (l.sets >= s) steps.push({ kind: "set", item: l, set: s, group: g.label, groupIdx, lifts, rounds });
  });
  return steps;
}

/** One color per group, so a superset's exercises share a side bar. */
const GROUP_COLORS = ["var(--heather)", "var(--moss)", "var(--ember)", "var(--slate)"];
const groupColor = (i: number) => GROUP_COLORS[i % GROUP_COLORS.length];

function firstInt(s: string): number | undefined {
  const m = s.match(/\d+/);
  return m ? Number(m[0]) : undefined;
}

function beep(times = 1) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.15;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.25);
      o.stop(ctx.currentTime + i * 0.25 + 0.15);
    }
    navigator.vibrate?.(times > 1 ? [150, 100, 150] : 150);
  } catch {}
}

export default function SessionPage() {
  return (
    <Suspense>
      <Player />
    </Suspense>
  );
}

function Player() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { state, ready, loaded, saveLog } = useStore();
  const { getSession } = usePlan();
  const base = getSession(id);
  const m = Number(search.get("m") ?? 60);
  const minutes = (TIME_OPTIONS as readonly number[]).includes(m) ? (m as TimeOption) : 60;
  const session = useMemo(() => (base ? flexSession(base, minutes) : undefined), [base, minutes]);
  const steps = useMemo(() => (session ? buildSteps(session.groups) : []), [session]);

  const [log, setLog] = useState<SessionLog | null>(null);
  const [idx, setIdx] = useState(0);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [rir, setRir] = useState(3);
  const [rest, setRest] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);

  // Timed-block state
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [round, setRound] = useState(1);
  const [left, setLeft] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  // Start or resume the log.
  useEffect(() => {
    if (!ready || !session || log) return;
    const existing = state.logs[session.id];
    if (existing && !existing.finishedAt) {
      setLog(existing);
      const doneCount = steps.findIndex((st) => st.kind === "set" && !existing.sets.some((s) => s.itemId === st.item.id && s.set === st.set && s.done));
      setIdx(doneCount === -1 ? 0 : Math.max(0, doneCount));
    } else {
      setLog({ sessionId: session.id, startedAt: new Date().toISOString(), minutesChosen: minutes, sets: [] });
    }
  }, [ready, session, log, state.logs, steps, minutes]);

  // Keep the screen awake while training.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, []);

  // Session clock + rest countdown.
  useEffect(() => {
    const t = setInterval(() => {
      if (log) setElapsed(Math.floor((Date.now() - new Date(log.startedAt).getTime()) / 1000));
      setRest((r) => {
        if (r === null) return r;
        if (r <= 1) {
          beep(2);
          return null;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [log]);

  const step = steps[idx];

  // Prefill inputs for set steps.
  useEffect(() => {
    if (!step || step.kind !== "set") return;
    const t = targetFor(step.item, state.logs, id);
    const prev = log?.sets.find((s) => s.itemId === step.item.id && s.set === step.set - 1);
    setWeight(String(prev?.weight ?? t.weight ?? ""));
    setReps(String(prev?.reps ?? firstInt(t.reps) ?? ""));
    setRir(targetRir(step.item));
  }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset timed-block state when the step changes.
  useEffect(() => {
    if (tick.current) clearInterval(tick.current);
    setRunning(false);
    setPhaseIdx(0);
    setRound(1);
    setLeft(step?.kind === "timed" ? step.item.phases[0].sec : null);
  }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps

  // Run the timed block.
  useEffect(() => {
    if (!running || step?.kind !== "timed") return;
    tick.current = setInterval(() => {
      setLeft((l) => (l === null ? l : l - 1));
    }, 1000);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, [running, step]);

  useEffect(() => {
    if (step?.kind !== "timed" || left === null || left > 0 || !running) return;
    const ph = step.item.phases;
    if (phaseIdx < ph.length - 1) {
      beep(1);
      setPhaseIdx(phaseIdx + 1);
      setLeft(ph[phaseIdx + 1].sec);
    } else if (round < step.item.rounds) {
      beep(1);
      setRound(round + 1);
      setPhaseIdx(0);
      setLeft(ph[0].sec);
    } else {
      beep(2);
      setRunning(false);
      setLeft(0);
    }
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!base && loaded) return notFound();
  if (!session || !log || !step) return <main className="page no-nav"><div className="sub">Loading…</div></main>;

  const persist = (next: SessionLog) => {
    setLog(next);
    saveLog(next);
  };

  // Record how far the current timed block got (fully completed phases only).
  // `did` means he tapped "Mark done" without using the timer, so the whole block counts.
  const untouched = step.kind === "timed" && !running && round === 1 && phaseIdx === 0 && left === step.item.phases[0].sec;
  const withTimed = (cur: SessionLog, did = false): SessionLog => {
    if (step.kind !== "timed") return cur;
    const n = step.item.phases.length;
    const phasesDone = did && untouched ? n * step.item.rounds : Math.min(n * step.item.rounds, (round - 1) * n + phaseIdx + (left === 0 ? 1 : 0));
    const prev = cur.timed?.find((t) => t.itemId === step.item.id);
    if (phasesDone === 0 || (prev && prev.phasesDone >= phasesDone)) return cur;
    const entry: TimedLog = { itemId: step.item.id, phasesDone, longestRunSec: longestRunIn(step.item, phasesDone) };
    return { ...cur, timed: [...(cur.timed ?? []).filter((t) => t.itemId !== entry.itemId), entry] };
  };

  // `cur` is passed through so a set logged just before finishing isn't lost.
  const advance = (cur: SessionLog = log, did = false) => {
    const next = withTimed(cur, did);
    if (next !== cur) persist(next);
    if (idx < steps.length - 1) setIdx(idx + 1);
    else finish(next);
  };

  const finish = (cur: SessionLog = log) => {
    const next = { ...withTimed(cur), finishedAt: new Date().toISOString() };
    persist(next);
    router.push(`/checkin/${session.id}`);
  };

  const logSet = () => {
    if (step.kind !== "set") return;
    const entry: SetLog = { itemId: step.item.id, set: step.set, weight: weight ? Number(weight) : undefined, reps: reps ? Number(reps) : undefined, rir, effort: 10 - rir, done: true };
    const others = log.sets.filter((s) => !(s.itemId === entry.itemId && s.set === entry.set));
    const next = { ...log, sets: [...others, entry] };
    persist(next);
    if (step.item.restSec > 0) setRest(step.item.restSec);
    advance(next);
  };

  const nextStep = steps[idx + 1];
  const nextLabel = nextStep ? (nextStep.kind === "set" ? `${nextStep.item.label} · ${nextStep.item.name}, set ${nextStep.set}` : nextStep.item.name) : "Finish and check in";
  const target = step.kind === "set" ? targetFor(step.item, state.logs, id) : null;
  const prev = step.kind === "set" ? previousSets(step.item.id, state.logs, id) : null;
  const doneInSession = (itemId: string, set: number) => log.sets.some((s) => s.itemId === itemId && s.set === set && s.done);
  const timedTotal = step.kind === "timed" ? step.item.phases.reduce((a, p) => a + p.sec, 0) * step.item.rounds : 0;

  return (
    <main className="page no-nav" style={{ gap: 14 }}>
      <div className="row">
        <Link href="/" className="iconbtn" aria-label="Close session (progress is saved)">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </Link>
        <div style={{ textAlign: "center" }}>
          <div className="small">{session.title} · {fmtClock(elapsed)} elapsed</div>
          <div className="display" style={{ fontWeight: 600, fontSize: 15 }}>
            {step.group}{step.kind === "set" ? ` · Set ${step.set} of ${step.item.sets}` : ""}
          </div>
        </div>
        <div style={{ width: 44 }} />
      </div>

      <div className="progress" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={`Step ${idx + 1} of ${steps.length}`}>
        {steps.map((_, i) => <div key={i} className={i < idx ? "done" : i === idx ? "now" : ""} />)}
      </div>

      {rest !== null && (
        <div className="card dark" style={{ alignItems: "center", gap: 6 }} role="timer" aria-live="polite">
          <div className="eyebrow" style={{ color: "var(--heather-soft)" }}>Rest</div>
          <div className="ring">{fmtClock(rest)}</div>
          <div className="grid2" style={{ width: "100%" }}>
            <button className="chip dark" onClick={() => setRest((r) => (r ?? 0) + 15)}>+15 s</button>
            <button className="chip dark on" onClick={() => setRest(null)}>Skip rest</button>
          </div>
        </div>
      )}

      {step.kind === "set" ? (
        <>
          {step.lifts.length > 1 && (
            <section className="group-card" style={{ borderLeftColor: groupColor(step.groupIdx) }} aria-label={`${step.group}, round ${step.set} of ${step.rounds}`}>
              <div className="row">
                <span className="eyebrow" style={{ color: groupColor(step.groupIdx) }}>{step.group}</span>
                <span className="small" style={{ fontWeight: 600, color: "var(--ink)" }}>Round {step.set} of {step.rounds}</span>
              </div>
              {step.lifts.map((l) => {
                const now = l.id === step.item.id;
                const done = doneInSession(l.id, step.set);
                const sitsOut = l.sets < step.set;
                return (
                  <div key={l.id} className={`group-item ${now ? "now" : ""}`}>
                    <span className="group-label" style={{ background: now ? groupColor(step.groupIdx) : undefined }}>{l.label}</span>
                    <span style={{ flex: 1 }}>{l.name}</span>
                    <span className="small" aria-label={done ? "done this round" : now ? "now" : sitsOut ? "no set this round" : "up next"}>
                      {done ? "✓" : now ? "Now" : sitsOut ? "—" : ""}
                    </span>
                  </div>
                );
              })}
              <div className="rounds" aria-hidden="true">
                {Array.from({ length: step.rounds }, (_, r) => (
                  <div key={r} style={{ background: r + 1 < step.set || (r + 1 === step.set && step.lifts.every((l) => l.sets < r + 1 || doneInSession(l.id, r + 1))) ? groupColor(step.groupIdx) : r + 1 === step.set ? "var(--heather-soft)" : undefined }} />
                ))}
              </div>
            </section>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div className="eyebrow" style={{ color: "var(--heather)" }}>{step.item.label} · {step.item.core ? "Core lift" : "Accessory"}</div>
            <h1 className="title" style={{ fontSize: 26 }}>{step.item.name}</h1>
            <div style={{ fontSize: 14, color: "var(--muted)" }}>{step.item.cue}</div>
            {target?.note && <div style={{ fontSize: 13, color: "var(--moss)", fontWeight: 600 }}>{target.note}</div>}
          </div>

          <div className="grid3">
            <div className="stat">Target<b>{target?.load.replace("/hand", "")}</b></div>
            <div className="stat">Reps<b>{target?.reps}</b></div>
            <div className="stat">In reserve<b>~{targetRir(step.item)} reps</b></div>
          </div>

          <div className="card" style={{ gap: 6 }}>
            <div className="row">
              <span className="small" style={{ fontWeight: 600 }}>Last time{prev ? ` · ${new Date(prev.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}</span>
            </div>
            {prev ? (
              <div className="prev-sets">
                {prev.sets.map((s) => (
                  <span key={s.set} className={`prev-set ${s.set === step.set ? "on" : ""}`}>
                    <span className="small">Set {s.set}</span>
                    <b>{fmtSet(s)}</b>
                  </span>
                ))}
              </div>
            ) : (
              <div className="small">First time logging this lift. Start at the target.</div>
            )}
          </div>

          <div className="card">
            <div className="grid2">
              {step.item.weight !== undefined && (
                <label className="field">Weight used (lb)<input inputMode="decimal" type="number" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
              )}
              <label className="field">{step.item.reps.includes(" s") ? "Seconds done" : "Reps done"}<input inputMode="numeric" type="number" value={reps} onChange={(e) => setReps(e.target.value)} /></label>
            </div>
            <div className="row">
              <span className="small" style={{ fontWeight: 600 }}>Reps left in the tank</span>
              <span className="small">Target ~{targetRir(step.item)}</span>
            </div>
            <div className="grid5" role="group" aria-label="Reps in reserve">
              {RIR_OPTIONS.map((n) => (
                <button key={n} className={`chip ${n === rir ? "on" : ""}`} onClick={() => setRir(n)} aria-pressed={n === rir}>{n === 4 ? "4+" : n}</button>
              ))}
            </div>
            <div className="small">{RIR_HINT[rir]}</div>
          </div>

          <button className="btn dark" style={{ height: 56 }} onClick={logSet}>
            Log set{step.item.restSec > 0 ? ` · rest ${fmtClock(step.item.restSec)}` : " · go to partner"}
          </button>
        </>
      ) : (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div className="eyebrow" style={{ color: "var(--heather)" }}>{step.item.label} · {fmtClock(timedTotal)}</div>
            <h1 className="title" style={{ fontSize: 26 }}>{step.item.name}</h1>
            <div style={{ fontSize: 14, color: "var(--muted)" }}>{step.item.cue}</div>
          </div>

          <div className="card dark" style={{ alignItems: "center", gap: 8 }} role="timer" aria-live="polite">
            <div className="eyebrow" style={{ color: "var(--heather-soft)" }}>
              {step.item.phases[phaseIdx].name}{step.item.rounds > 1 ? ` · round ${round} of ${step.item.rounds}` : ""}
            </div>
            <div className="ring">{fmtClock(left ?? 0)}</div>
            {step.item.phases.length > 1 && phaseIdx < step.item.phases.length - 1 && (
              <div className="small" style={{ color: "var(--dark-muted)" }}>Next: {step.item.phases[phaseIdx + 1].name}</div>
            )}
            <div className="grid2" style={{ width: "100%" }}>
              <button className={`chip dark ${running ? "" : "on"}`} onClick={() => setRunning(!running)}>{running ? "Pause" : left === 0 ? "Done ✓" : "Start"}</button>
              <button className="chip dark" onClick={() => advance()}>Skip</button>
            </div>
          </div>

          {step.item.moves && (
            <div className="card">
              <h2 className="display">Moves</h2>
              <ol className="moves">{step.item.moves.map((mv) => <li key={mv}>{mv}</li>)}</ol>
            </div>
          )}

          <button className="btn dark" style={{ height: 56 }} onClick={() => advance(log, true)}>{untouched ? "Mark done" : idx < steps.length - 1 ? "Next" : "Finish"}</button>
        </>
      )}

      <div className="small" style={{ textAlign: "center" }}>Next: {nextLabel}</div>
      {idx < steps.length - 1 && (
        <button className="btn ghost" style={{ height: 44, fontSize: 14 }} onClick={() => finish()}>End session early</button>
      )}
    </main>
  );
}
