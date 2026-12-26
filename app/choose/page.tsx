"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import Nav from "@/components/Nav";
import { targetFor } from "@/lib/coach";
import { BLOCKS, BLOCK_KEYS, MINUTES, allowedAt, buildWorkout, newSpec, parseAsk, recommend, titleFor, type Energy } from "@/lib/recommend";
import { addDays, startMinute } from "@/lib/schedule";
import { useStore } from "@/lib/store";
import { useTraining } from "@/lib/use-training";
import type { BlockKey, Location, SetItem, WorkoutSpec } from "@/lib/types";

const PLACES: Location[] = ["Garage", "Hotel", "Outdoors"];
const ENERGY: { id: Energy; label: string }[] = [{ id: "fresh", label: "Fresh" }, { id: "ok", label: "Normal" }, { id: "tired", label: "Tired" }];

export default function ChoosePage() {
  return <Suspense><Choose /></Suspense>;
}

function Choose() {
  const router = useRouter();
  const search = useSearchParams();
  const editId = search.get("edit") ?? undefined;
  const { ready, setPicks } = useStore();
  const [date, setDate] = useState<string>();
  const { state, today, ctx, upcoming } = useTraining(date, editId);
  const [text, setText] = useState("");
  const [minutes, setMinutes] = useState(60);
  const [place, setPlace] = useState<Location>("Garage");
  const [energy, setEnergy] = useState<Energy>("ok");
  const [spec, setSpec] = useState<WorkoutSpec | null>(null);
  const [started, setStarted] = useState(false);

  // Open on the day asked for, or on the workout being changed.
  useEffect(() => {
    if (!ready || !today || started) return;
    const editing = editId ? state.picks?.[editId] : undefined;
    const asked = search.get("date");
    const day = editing ? editing.spec.date : asked && asked >= today ? asked : today;
    setDate(day);
    if (editing) {
      setSpec(editing.spec);
      setMinutes(editing.spec.minutes);
      setPlace(editing.spec.location);
    }
    const blocks = (search.get("blocks") ?? "").split(",").filter((b): b is BlockKey => (BLOCK_KEYS as string[]).includes(b));
    if (!editing && blocks.length && ctx) setSpec(newSpec(ctx, blocks, "Garage", 60));
    setStarted(true);
  }, [ready, today, started, editId, state.picks, search, ctx]);

  const id = editId ?? `p-${date}`;
  const built = useMemo(() => (ctx && spec ? buildWorkout(ctx, spec, id) : null), [ctx, spec, id]);
  if (!today || !ctx || !date || !started) return null;

  const options = recommend(ctx, place, minutes, energy);
  const planned = upcoming.find((p) => p.session.date === date && p.session.id !== editId);
  const open = (blocks: BlockKey[], over: Partial<WorkoutSpec> = {}) => {
    setSpec({ ...newSpec(ctx, blocks, place, minutes), ...over });
    window.scrollTo(0, 0);
  };

  const ask = () => {
    const a = parseAsk(text, today);
    const day = a.date ?? date;
    const loc = a.location ?? place;
    const min = a.minutes ?? minutes;
    setDate(day);
    setPlace(loc);
    setMinutes(min);
    if (a.energy) setEnergy(a.energy);
    if (a.blocks.length) open(a.blocks, { date: day, location: loc, minutes: min, start: startMinute(day) });
  };

  if (spec && built) {
    const { session, notes } = built;
    const set = (p: Partial<WorkoutSpec>) => setSpec({ ...spec, ...p });
    const move = (i: number, by: number) => {
      const b = [...spec.blocks];
      [b[i], b[i + by]] = [b[i + by], b[i]];
      set({ blocks: b });
    };
    const swap = (slot: string) => set({ swaps: { ...spec.swaps, [slot]: (spec.swaps[slot] ?? 0) + 1 } });
    const lifts = session.groups.flatMap((g) => g.items).filter((i): i is SetItem => i.type === "sets");
    const coreItems = lifts.filter((i) => i.core);
    const accItems = lifts.filter((i) => !i.core);
    const accSlots = ["acc0", "acc1", "acc2"].filter((s) => !spec.removed.includes(s));
    const mainTimed = session.groups.flatMap((g) => g.items).filter((i) => i.type === "timed" && i.role === "main");
    const hhmm = `${String(Math.floor(spec.start / 60)).padStart(2, "0")}:${String(spec.start % 60).padStart(2, "0")}`;

    const save = (start: boolean) => {
      const at = new Date().toISOString();
      // One workout per day: choosing again replaces the one that was there.
      const finished = state.logs[id]?.finishedAt;
      const newId = finished ? `p-${date}-${at.slice(11, 19).replace(/:/g, "")}` : id;
      const list = planned && planned.session.id !== newId ? [{ ...planned, removed: true, at }] : [];
      setPicks([...list, { session: { ...session, id: newId }, spec, at }]);
      router.push(start ? `/session/${newId}` : "/");
    };

    return (
      <main className="page no-nav">
        <div className="row">
          <button className="link" onClick={() => setSpec(null)}>‹ All options</button>
          <span className="small">{dayName(date, today)} · {session.location}</span>
        </div>
        <div>
          <h1 className="title">{session.title}</h1>
          <div className="sub">About {session.minutes} min · {session.window}</div>
        </div>

        <section className="card dark" style={{ gap: 6, padding: 16 }}>
          <div className="eyebrow" style={{ color: "var(--heather-soft)" }}>How it moves your plan</div>
          {built.lines.map((l) => <div key={l} style={{ fontSize: 14 }}>{l}</div>)}
        </section>

        {notes.length > 0 && (
          <section className="card note" role="status">
            {notes.map((n) => <div key={n}>{n}</div>)}
          </section>
        )}

        <section className="card">
          <h2 className="display">Your order</h2>
          {spec.blocks.map((b, i) => (
            <div className="row" key={b}>
              <span style={{ fontWeight: 600 }}>{i + 1}. {b === "lift" ? `Strength ${spec.strength}` : BLOCKS[b].label}</span>
              <span style={{ display: "flex", gap: 6 }}>
                <button className="mini" disabled={i === 0} aria-label={`Move ${BLOCKS[b].label} earlier`} onClick={() => move(i, -1)}>↑</button>
                <button className="mini" disabled={i === spec.blocks.length - 1} aria-label={`Move ${BLOCKS[b].label} later`} onClick={() => move(i, 1)}>↓</button>
                <button className="mini" disabled={spec.blocks.length === 1} aria-label={`Remove ${BLOCKS[b].label}`} onClick={() => set({ blocks: spec.blocks.filter((x) => x !== b) })}>✕</button>
              </span>
            </div>
          ))}
          <div className="wrap">
            {BLOCK_KEYS.filter((b) => !spec.blocks.includes(b) && allowedAt(b, spec.location)).map((b) => (
              <button key={b} className="pill" onClick={() => set({ blocks: [...spec.blocks, b] })}>+ {BLOCKS[b].label}</button>
            ))}
          </div>
        </section>

        {mainTimed.length > 0 && (
          <section className="card">
            <h2 className="display">Cardio and mobility</h2>
            {mainTimed.map((t) => (
              <div className="row" key={t.id}>
                <span>{t.name}</span>
                {t.id.startsWith("engine") && <button className="pill" onClick={() => swap("engine")}>Swap</button>}
              </div>
            ))}
          </section>
        )}

        {coreItems.length > 0 && (
          <section className="card">
            <div className="row">
              <h2 className="display">Core lifts</h2>
              <button className="pill" onClick={() => set({ strength: spec.strength === "A" ? "B" : "A", swaps: {}, removed: [] })}>Do Strength {spec.strength === "A" ? "B" : "A"} instead</button>
            </div>
            {coreItems.map((c, i) => {
              const t = targetFor(c, state.logs, id);
              return (
                <div className="row" key={`${c.id}-${i}`}>
                  <span>{c.name}<br /><span className="small">{c.sets} sets · {t.load.replace("/hand", " each hand")} × {t.reps}</span></span>
                  <button className="pill" aria-label={`Swap ${c.name}`} onClick={() => swap(`core${i}`)}>Swap</button>
                </div>
              );
            })}
            <div className="small">Keep these the same most of the time. That&apos;s how the weights go up.</div>
            {accItems.length > 0 && <h2 className="display" style={{ marginTop: 6 }}>Accessories</h2>}
            {accItems.map((a, i) => (
              <div className="row" key={a.id}>
                <span>{a.name}<br /><span className="small">{a.sets} sets · {a.load.replace("/hand", " each hand")} × {a.reps}</span></span>
                <span style={{ display: "flex", gap: 6 }}>
                  <button className="pill" aria-label={`Swap ${a.name}`} onClick={() => swap(accSlots[i])}>Swap</button>
                  <button className="mini" aria-label={`Remove ${a.name}`} onClick={() => set({ removed: [...spec.removed, accSlots[i]] })}>✕</button>
                </span>
              </div>
            ))}
            {spec.removed.length > 0 && <button className="link" onClick={() => set({ removed: [] })}>Put accessories back</button>}
          </section>
        )}

        <section className="card">
          <h2 className="display">Time and place</h2>
          <Chips label="Minutes" options={MINUTES.map((m) => ({ id: m, label: String(m) }))} value={spec.minutes} onPick={(m) => { set({ minutes: m }); setMinutes(m); }} />
          <Chips label="Where" options={PLACES.map((p) => ({ id: p, label: p }))} value={spec.location} onPick={(p) => { set({ location: p, swaps: {}, removed: [] }); setPlace(p); }} />
          <label className="field">Start time
            <input type="time" value={hhmm} onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); if (!Number.isNaN(h + m)) set({ start: h * 60 + m }); }} />
          </label>
        </section>

        {planned && <div className="small">This replaces {planned.session.title} for {inText(date, today)}.</div>}
        {date === today && <button className="btn primary" onClick={() => save(true)}>Start now</button>}
        <button className={`btn ${date === today ? "ghost" : "primary"}`} onClick={() => save(false)}>{editId ? "Save changes" : `Save for ${inText(date, today, "later today")}`}</button>
      </main>
    );
  }

  return (
    <>
      <main className="page">
        <h1 className="title">Choose a workout</h1>

        <form className="card" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <label className="field">Tell me what you want
            <input style={{ fontWeight: 400, fontSize: 16 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Run then lift tomorrow, 45 min" enterKeyHint="go" />
          </label>
          <button className="btn dark" style={{ height: 44 }} disabled={!text.trim()}>Build it</button>
        </form>

        <section className="card">
          <Chips label="Day" options={[0, 1, 2, 3, 4, 5, 6].map((n) => { const d = addDays(today, n); return { id: d, label: dayName(d, today) }; })} value={date} onPick={setDate} scroll />
          <Chips label="Minutes" options={MINUTES.map((m) => ({ id: m, label: String(m) }))} value={minutes} onPick={setMinutes} />
          <Chips label="Where" options={PLACES.map((p) => ({ id: p, label: p }))} value={place} onPick={setPlace} />
          <Chips label="Energy" options={ENERGY} value={energy} onPick={setEnergy} />
        </section>

        {planned && <div className="small">You already have {planned.session.title} on this day. A new choice replaces it.</div>}

        <h2 className="display section">Suggested for {inText(date, today)}</h2>
        {options.map((o, i) => (
          <button key={o.blocks.join()} className={`card option ${i === 0 ? "best" : ""}`} onClick={() => open(o.blocks)}>
            <span className="eyebrow" style={{ color: "var(--heather)" }}>{o.tag}</span>
            <span className="display" style={{ fontSize: 19, fontWeight: 700 }}>{titleFor(o.blocks, ctx.nextStrength)}</span>
            <span className="small" style={{ fontSize: 13 }}>{o.why}</span>
          </button>
        ))}

        <h2 className="display section">Or start from one thing</h2>
        <div className="wrap">
          {BLOCK_KEYS.filter((b) => allowedAt(b, place)).map((b) => <button key={b} className="pill big" onClick={() => open([b])}>{BLOCKS[b].label}</button>)}
        </div>
        <Link href="/" className="link">Back to Today</Link>
      </main>
      <Nav />
    </>
  );
}

function Chips<T extends string | number>({ label, options, value, onPick, scroll = false }: { label: string; options: { id: T; label: string }[]; value: T; onPick: (v: T) => void; scroll?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }} role="group" aria-label={label}>
      <span className="small" style={{ fontWeight: 600 }}>{label}</span>
      <div className={scroll ? "chips scroll" : "chips"}>
        {options.map((o) => <button type="button" key={o.id} className={`chip ${o.id === value ? "on" : ""}`} aria-pressed={o.id === value} onClick={() => onPick(o.id)}>{o.label}</button>)}
      </div>
    </div>
  );
}

function dayName(iso: string, today: string): string {
  if (iso === today) return "Today";
  if (iso === addDays(today, 1)) return "Tomorrow";
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });
}

/** The day name mid-sentence: "today", "tomorrow", "Monday". */
function inText(iso: string, today: string, forToday = "today"): string {
  const d = dayName(iso, today);
  return d === "Today" ? forToday : d === "Tomorrow" ? "tomorrow" : d;
}
