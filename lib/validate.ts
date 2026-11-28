import type { Week } from "./types";

/**
 * Weeks are written into Supabase by the coach, so check their shape before
 * the app uses them. Returns a list of problems (empty = valid).
 */
export function weekProblems(w: unknown): string[] {
  const p: string[] = [];
  const isStr = (v: unknown) => typeof v === "string" && v.length > 0;
  const isNum = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (!w || typeof w !== "object") return ["not an object"];
  const wk = w as Record<string, unknown>;
  for (const k of ["id", "block", "raceLabel", "nextCamp"]) if (!isStr(wk[k])) p.push(`week.${k}`);
  for (const k of ["startDate", "endDate", "raceDate"]) if (!isDate(wk[k])) p.push(`week.${k}`);
  for (const k of ["week", "blockWeeks"]) if (!isNum(wk[k])) p.push(`week.${k}`);
  if (!Array.isArray(wk.sessions) || wk.sessions.length === 0) return [...p, "week.sessions"];

  const sessionIds = new Set<string>();
  wk.sessions.forEach((s: unknown, i: number) => {
    const at = `sessions[${i}]`;
    if (!s || typeof s !== "object") return void p.push(at);
    const se = s as Record<string, unknown>;
    for (const k of ["id", "dow", "title", "subtitle", "window", "focus"]) if (!isStr(se[k])) p.push(`${at}.${k}`);
    if (!isDate(se.date)) p.push(`${at}.date`);
    if (!["Strength", "Quality", "Engine", "Easy", "Rest"].includes(se.kind as string)) p.push(`${at}.kind`);
    if (!["Garage", "Hotel", "Outdoors"].includes(se.location as string)) p.push(`${at}.location`);
    if (!isNum(se.minutes)) p.push(`${at}.minutes`);
    if (typeof se.optional !== "boolean") p.push(`${at}.optional`);
    if (isStr(se.id)) {
      if (sessionIds.has(se.id as string)) p.push(`${at}.id duplicate`);
      sessionIds.add(se.id as string);
    }
    if (!Array.isArray(se.groups) || se.groups.length === 0) return void p.push(`${at}.groups`);
    se.groups.forEach((g: unknown, gi: number) => {
      const gat = `${at}.groups[${gi}]`;
      const gr = g as Record<string, unknown>;
      if (!gr || !isStr(gr.label) || !Array.isArray(gr.items) || gr.items.length === 0) return void p.push(gat);
      gr.items.forEach((it: unknown, ii: number) => {
        const iat = `${gat}.items[${ii}]`;
        const x = it as Record<string, unknown>;
        if (!x || !isStr(x.id) || !isStr(x.name) || typeof x.cue !== "string") return void p.push(iat);
        if (x.type === "sets") {
          if (!isNum(x.sets) || (x.sets as number) < 1) p.push(`${iat}.sets`);
          if (!isStr(x.reps) || !isStr(x.load) || !isStr(x.label)) p.push(`${iat}.reps/load/label`);
          if (!isNum(x.step) || !isNum(x.effort) || !isNum(x.restSec)) p.push(`${iat}.step/effort/restSec`);
          if (typeof x.core !== "boolean") p.push(`${iat}.core`);
          if (x.weight !== undefined && !isNum(x.weight)) p.push(`${iat}.weight`);
          if (x.repRange !== undefined && !(Array.isArray(x.repRange) && x.repRange.length === 2 && x.repRange.every(isNum))) p.push(`${iat}.repRange`);
        } else if (x.type === "timed") {
          if (!Array.isArray(x.phases) || x.phases.length === 0 || !x.phases.every((ph: { name?: unknown; sec?: unknown }) => isStr(ph?.name) && isNum(ph?.sec) && (ph.sec as number) > 0)) p.push(`${iat}.phases`);
          if (!isNum(x.rounds) || (x.rounds as number) < 1) p.push(`${iat}.rounds`);
          if (!["warmup", "main", "cooldown"].includes(x.role as string)) p.push(`${iat}.role`);
        } else p.push(`${iat}.type`);
      });
    });
  });
  return p;
}

export function validWeeks(input: unknown[]): { weeks: Week[]; rejected: { id: string; problems: string[] }[] } {
  const weeks: Week[] = [];
  const rejected: { id: string; problems: string[] }[] = [];
  for (const w of input) {
    const problems = weekProblems(w);
    if (problems.length) rejected.push({ id: String((w as { id?: unknown })?.id ?? "?"), problems: problems.slice(0, 10) });
    else weeks.push(w as Week);
  }
  return { weeks, rejected };
}
