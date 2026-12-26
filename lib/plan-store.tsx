"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { WEEK1 } from "./plan";
import { applyChanges } from "./schedule";
import { useStore } from "./store";
import { validWeeks } from "./validate";
import type { Session, Week } from "./types";

const KEY = "munro:plan:v1";

interface PlanStore {
  /** Any session: one Kyle chose, or one from the old weekly plan (kept so past logs still read right). */
  getSession: (id: string) => Session | undefined;
}

const Ctx = createContext<PlanStore | null>(null);

function sortWeeks(ws: Week[]) {
  return [...ws].sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
}

export function PlanProvider({ children }: { children: React.ReactNode }) {
  const [planWeeks, setWeeks] = useState<Week[]>([WEEK1]);
  const { state } = useStore();
  const { changes, picks } = state;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const cached = Array.isArray(parsed) ? validWeeks(parsed).weeks : [];
        if (cached.length) {
          setWeeks(sortWeeks(cached));
        }
      }
    } catch {}
    fetch("/api/plan")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { configured: boolean; weeks: Week[] } | null) => {
        if (!j?.configured || !j.weeks?.length) return;
        const ws = sortWeeks(j.weeks);
        setWeeks(ws);
        try {
          localStorage.setItem(KEY, JSON.stringify(ws));
        } catch {}
      })
      .catch(() => {});
  }, []);

  const value = useMemo<PlanStore>(() => {
    const old = new Map(planWeeks.flatMap((w) => applyChanges(w, changes).sessions.map((x) => [x.id, x] as const)));
    return { getSession: (id) => picks?.[id]?.session ?? old.get(id) };
  }, [planWeeks, changes, picks]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlan(): PlanStore {
  const p = useContext(Ctx);
  if (!p) throw new Error("usePlan outside PlanProvider");
  return p;
}

/** Today's date (local), set after mount so static pre-rendering doesn't bake in the build date. */
export function useToday(): string | null {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    const d = new Date();
    setT(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
  }, []);
  return t;
}
