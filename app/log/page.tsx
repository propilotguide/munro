"use client";

import Link from "next/link";
import { useState } from "react";
import Nav from "@/components/Nav";
import { todayISO } from "@/lib/coach";
import { usePlan } from "@/lib/plan-store";
import { useStore } from "@/lib/store";

const FEEL_LABEL = { easy: "Too easy", right: "Just right", hard: "Too hard", wrecked: "Wrecked" } as const;

export default function Log() {
  const { state, addWeighIn } = useStore();
  const { getSession } = usePlan();
  const [lb, setLb] = useState("");
  const logs = Object.values(state.logs).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));

  const saveWeight = () => {
    const n = Number(lb);
    if (!n || n < 100 || n > 500) return;
    addWeighIn({ date: todayISO(), lb: n });
    setLb("");
  };

  const copyText = (id: string) => {
    const l = state.logs[id];
    const s = getSession(id);
    if (!l || !s) return;
    const lines = [`${s.dow} ${s.date} · ${s.title}${l.feel ? ` · ${FEEL_LABEL[l.feel]}` : ""}`];
    const byItem = new Map<string, string[]>();
    for (const st of l.sets.filter((x) => x.done).sort((a, b) => a.set - b.set)) {
      const arr = byItem.get(st.itemId) ?? [];
      arr.push(`${st.weight ? `${st.weight}×` : ""}${st.reps ?? "?"} @${st.effort ?? "?"}`);
      byItem.set(st.itemId, arr);
    }
    const items = s.groups.flatMap((g) => g.items);
    byItem.forEach((v, k) => lines.push(`${items.find((i) => i.id === k)?.name ?? k}: ${v.join(", ")}`));
    if (l.notes) lines.push(`Notes: ${l.notes}`);
    navigator.clipboard?.writeText(lines.join("\n"));
  };

  return (
    <>
      <main className="page">
        <h1 className="title">Log</h1>

        <section className="card">
          <h2 className="display">Morning weigh-in</h2>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
            <label className="field" style={{ flex: 1 }}>
              Weight (lb)
              <input inputMode="decimal" type="number" value={lb} onChange={(e) => setLb(e.target.value)} placeholder="274.2" />
            </label>
            <button className="btn primary" style={{ width: 96, height: 44 }} onClick={saveWeight}>Save</button>
          </div>
          <div className="small">Weigh 2–3 mornings a week. The weekly average is what counts.</div>
          {state.weighIns.slice(-5).reverse().map((w) => (
            <div className="row" key={w.date}><span className="small">{w.date}</span><span style={{ fontWeight: 600 }}>{w.lb} lb</span></div>
          ))}
        </section>

        <section className="card">
          <h2 className="display">Sessions</h2>
          {logs.length === 0 && <div className="small">Nothing logged yet. Your first session is on the Today tab.</div>}
          {logs.map((l) => {
            const s = getSession(l.sessionId);
            return (
              <div key={l.sessionId} style={{ display: "flex", flexDirection: "column", gap: 4, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                <div className="row">
                  <span style={{ fontWeight: 600 }}>{s?.dow} · {s?.title}</span>
                  <span className="small">{l.finishedAt ? (l.feel ? FEEL_LABEL[l.feel] : "Done") : "In progress"}</span>
                </div>
                <div className="small">{l.sets.filter((x) => x.done).length} sets logged{l.notes ? ` · “${l.notes}”` : ""}</div>
                <div style={{ display: "flex", gap: 8 }}>
                  {!l.finishedAt && <Link href={`/session/${l.sessionId}?m=${l.minutesChosen}`} className="chip on" style={{ padding: "0 12px", display: "flex", alignItems: "center", fontSize: 13 }}>Resume</Link>}
                  <button className="chip" style={{ padding: "0 12px", fontSize: 13 }} onClick={() => copyText(l.sessionId)}>Copy for coach</button>
                </div>
              </div>
            );
          })}
        </section>
      </main>
      <Nav />
    </>
  );
}
