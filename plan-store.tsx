"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { WEEK1 } from "./plan";
import { applyChanges } from "./schedule";
import { useStore } from "./store";
import { validWeeks } from "./validate";
import type { Session, Week } from "./types";

const KEY = "munro:plan:v1";

interface PlanStore {
  weeks: Week[];
  source: "database" | "cache" | "built-in";
  /** The week that contains `iso`, else the next upcoming week, else the latest. */
  weekFor: (iso: string) => Week;
  getSession: (id: string) => Session | undefined;
  /** Today's session, or the next main one if today has none. */
  sessionForDate: (iso: string) => { session: Session; week: Week; isToday: boolean };
}

const Ctx = createContext<PlanStore | null>(null);

function sortWeeks(ws: Week[]) {
  return [...ws].sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
}

export function PlanProvider({ children }: { children: React.ReactNode }) {
  const [planWeeks, setWeeks] = useState<Week[]>([WEEK1]);
  const [source, setSource] = useState<PlanStore["source"]>("built-in");
  const { state } = useStore();
  const changes = state.changes;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const cached = Array.isArray(parsed) ? validWeeks(parsed).weeks : [];
        if (cached.length) {
          setWeeks(sortWeeks(cached));
          setSource("cache");
        }
      }
    } catch {}
    fetch("/api/plan")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { configured: boolean; weeks: Week[] } | null) => {
        if (!j?.configured || !j.weeks?.length) return;
        const ws = sortWeeks(j.weeks);
        setWeeks(ws);
        setSource("database");
        try {
          localStorage.setItem(KEY, JSON.stringify(ws));
        } catch {}
      })
      .catch(() => {});
  }, []);

  const value = useMemo<PlanStore>(() => {
    // Kyle's moves and skips are applied on top of the plan everywhere in the app.
    const weeks = planWeeks.map((w) => applyChanges(w, changes));
    const weekFor = (iso: string) =>
      weeks.find((w) => w.startDate <= iso && iso <= w.endDate) ?? weeks.find((w) => w.startDate > iso) ?? weeks[weeks.length - 1];
    const all = weeks.flatMap((w) => w.sessions.map((s) => ({ s, w })));
    const getSession = (id: string) => all.find((x) => x.s.id === id)?.s;
    const sessionForDate = (iso: string) => {
      // Today's session (a main one beats an optional one); skipped sessions don't show here.
      const exact = all.filter((x) => x.s.date === iso && !x.s.skipped).sort((a, b) => Number(a.s.optional) - Number(b.s.optional))[0];
      if (exact) return { session: exact.s, week: exact.w, isToday: true };
      const next = all.filter((x) => x.s.date > iso && !x.s.optional && !x.s.skipped).sort((a, b) => (a.s.date < b.s.date ? -1 : 1))[0];
      const fallback = next ?? all[all.length - 1];
      return { session: fallback.s, week: fallback.w, isToday: false };
    };
    return { weeks, source, weekFor, getSession, sessionForDate };
  }, [planWeeks, changes, source]);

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
