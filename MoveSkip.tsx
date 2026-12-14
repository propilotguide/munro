"use client";

import { useState } from "react";
import { changesForMove, changesForSkip, moveTargets } from "@/lib/schedule";
import { useStore } from "@/lib/store";
import type { Session, Week } from "@/lib/types";

const short = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", day: "numeric" });

/**
 * Move or skip a session. Moves stay inside the week and never land on a day that already
 * has a main session (missed days don't stack). `week` must have changes applied.
 */
export default function MoveSkip({ session, week, today, dark = false }: { session: Session; week: Week; today: string; dark?: boolean }) {
  const { state, setChanges } = useStore();
  const [open, setOpen] = useState(false);
  if (state.logs[session.id]?.finishedAt) return null;
  const now = () => new Date().toISOString();
  const chip = `chip${dark ? " dark" : ""}`;
  const muted = { color: dark ? "var(--dark-muted)" : "var(--muted)" };

  if (session.skipped) {
    return (
      <div className="row" style={{ fontSize: 13 }}>
        <span style={muted}>Skipped{state.changes?.[session.id]?.auto ? " to make room for a moved session" : ""}.</span>
        <button className={chip} style={{ height: 34, padding: "0 12px", fontSize: 13 }} onClick={() => setChanges(changesForSkip(session, false, now()))}>Undo</button>
      </div>
    );
  }

  const targets = moveTargets(session, week, today, state.logs);
  const planned = session.movedFrom;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {planned && <span className="small" style={muted}>Moved from {short(planned)}.</span>}
        <button className={`${chip}${open ? " on" : ""}`} style={{ height: 34, padding: "0 12px", fontSize: 13 }} onClick={() => setOpen(!open)} aria-expanded={open}>
          Move
        </button>
        <button
          className={chip}
          style={{ height: 34, padding: "0 12px", fontSize: 13 }}
          onClick={() => {
            setOpen(false);
            setChanges(changesForSkip(session, true, now()));
          }}
        >
          Skip
        </button>
        {planned && (
          <button className={chip} style={{ height: 34, padding: "0 12px", fontSize: 13 }} onClick={() => setChanges(changesForMove(session, planned, week, state.changes ?? {}, now()))}>
            Undo move
          </button>
        )}
      </div>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {targets.length ? (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {targets.map((d) => (
                <button
                  key={d}
                  className={chip}
                  style={{ height: 36, padding: "0 12px", fontSize: 13 }}
                  onClick={() => {
                    setOpen(false);
                    setChanges(changesForMove(session, d, week, state.changes ?? {}, now()));
                  }}
                >
                  {d === today ? "Today" : short(d)}
                </button>
              ))}
            </div>
          ) : (
            <span className="small" style={muted}>No open day left this week. Skip it instead; missed sessions don&apos;t stack.</span>
          )}
          {!session.optional && targets.length > 0 && <span className="small" style={muted}>Only days with no other main session. An optional session on that day is skipped to make room.</span>}
        </div>
      )}
    </div>
  );
}
