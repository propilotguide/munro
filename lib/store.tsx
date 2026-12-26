"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { mergeNewest } from "./schedule";
import type { AppState, SessionLog, WeighIn, WorkoutPick } from "./types";

const KEY = "munro:state:v1";
const EMPTY: AppState = { version: 1, logs: {}, weighIns: [{ date: "2026-11-07", lb: 275 }] };

interface Store {
  state: AppState;
  ready: boolean;
  loaded: boolean; // true once the server copy has been checked too
  synced: boolean; // true when the server (Supabase) is storing data too
  saveLog: (log: SessionLog) => void;
  addWeighIn: (w: WeighIn) => void;
  /** Save, change or remove chosen workouts. */
  setPicks: (p: WorkoutPick[]) => void;
}

const Ctx = createContext<Store | null>(null);

function readLocal(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...EMPTY, ...JSON.parse(raw) };
  } catch {}
  return EMPTY;
}

function writeLocal(s: AppState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [synced, setSynced] = useState(false);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load: device first (instant), then the server copy if Supabase is configured.
  useEffect(() => {
    const local = readLocal();
    setState(local);
    setReady(true);
    fetch("/api/state")
      .then((r) => (r.ok ? r.json() : null))
      .then((remote: { configured: boolean; state: AppState | null } | null) => {
        if (!remote?.configured) return;
        setSynced(true);
        if (remote.state) {
          // Merge: keep whichever copy of each log finished last; union weigh-ins by date.
          const merged: AppState = { version: 1, logs: { ...remote.state.logs }, weighIns: [], changes: mergeNewest(remote.state.changes, local.changes), picks: mergeNewest(remote.state.picks, local.picks) };
          for (const [id, l] of Object.entries(local.logs)) {
            const r = merged.logs[id];
            if (!r || (l.finishedAt ?? l.startedAt) > (r.finishedAt ?? r.startedAt)) merged.logs[id] = l;
          }
          const byDate = new Map<string, WeighIn>();
          [...remote.state.weighIns, ...local.weighIns].forEach((w) => byDate.set(w.date, w));
          merged.weighIns = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
          setState(merged);
          writeLocal(merged);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const persist = useCallback((next: AppState) => {
    writeLocal(next);
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: next }) })
        .then((r) => (r.ok ? r.json() : { configured: false }))
        .then((j: { configured?: boolean }) => setSynced(!!j.configured))
        .catch(() => setSynced(false));
    }, 600);
  }, []);

  const saveLog = useCallback(
    (log: SessionLog) =>
      setState((prev) => {
        const next = { ...prev, logs: { ...prev.logs, [log.sessionId]: log } };
        persist(next);
        return next;
      }),
    [persist]
  );

  const addWeighIn = useCallback(
    (w: WeighIn) =>
      setState((prev) => {
        const others = prev.weighIns.filter((x) => x.date !== w.date);
        const next = { ...prev, weighIns: [...others, w].sort((a, b) => (a.date < b.date ? -1 : 1)) };
        persist(next);
        return next;
      }),
    [persist]
  );

  const setPicks = useCallback(
    (list: WorkoutPick[]) =>
      setState((prev) => {
        const next = { ...prev, picks: { ...(prev.picks ?? {}), ...Object.fromEntries(list.map((p) => [p.session.id, p])) } };
        persist(next);
        return next;
      }),
    [persist]
  );

  return <Ctx.Provider value={{ state, ready, loaded, synced, saveLog, addWeighIn, setPicks }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}
