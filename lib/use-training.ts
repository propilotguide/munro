"use client";

import { useMemo } from "react";
import { usePlan, useToday } from "./plan-store";
import { buildContext } from "./recommend";
import { useStore } from "./store";
import type { WorkoutPick } from "./types";

/** Everything the screens need: today, his chosen workouts, and the training context for a day. */
export function useTraining(date?: string, ignoreId?: string) {
  const { state } = useStore();
  const { getSession } = usePlan();
  const today = useToday();
  const day = date ?? today;
  const ctx = useMemo(() => (today && day ? buildContext(state, getSession, today, day, ignoreId) : null), [state, getSession, today, day, ignoreId]);
  // Finished work only, for progress totals (ctx also counts workouts he has chosen but not done).
  const sofar = useMemo(() => (today ? buildContext({ ...state, picks: {} }, getSession, today, today) : null), [state, getSession, today]);
  const upcoming = useMemo<WorkoutPick[]>(
    () =>
      Object.values(state.picks ?? {})
        .filter((p) => !p.removed && today && p.session.date >= today && !state.logs[p.session.id]?.finishedAt)
        .sort((a, b) => (a.session.date < b.session.date ? -1 : 1)),
    [state.picks, state.logs, today]
  );
  return { state, today, ctx, sofar, upcoming };
}
