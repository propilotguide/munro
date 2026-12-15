# Munro

One summit at a time. Kyle's training app: plans that fit a real calendar and climb toward the next race.

**v0.1** — single user, Block 1 · Week 1 of the 5K build (Dec 1–7, 2026).

## Screens

| Route | What it does |
|---|---|
| `/` Today | Today's (or the next) session, the 15 / 25 / 40 / 60+ time picker that rebuilds the session, core-lift targets, weigh-in and weekly progress |
| `/session/[id]` | Session player: step-by-step sets with weight/reps logging and a reps-in-reserve tap (0–4+), last time's sets beside each set, a superset/circuit panel with a colored side bar and round counter, auto rest timer, interval and round timers with beeps, screen kept awake. Progress saves after every set, so you can close and resume. |
| `/checkin/[id]` | Too easy / Just right / Too hard / Wrecked, notes, and a preview of next session's targets |
| `/week` | The week placed into calendar windows, with easy-cardio, running and mobility totals |
| `/climb` | Route to the race, body weight toward 240 lb, core lifts first → latest |
| `/log` | Weigh-ins, session history, resume, "Copy for coach" text to paste into the Munro Claude project |

## Coaching logic (`lib/coach.ts`)

- **Time flex:** keeps core lifts, drops optional accessories first, then trims warm-up and cooldown, then supersets what's left (15 min). Interval sessions keep their format with fewer rounds.
- **Double progression:** when every set hits the top of the rep range with at least 2 reps in reserve (RIR ≥ 2; older logs use effort ≤ 8), the next target adds load (5 lb/hand, 10 lb sandbag) and resets to the bottom of the range. Band pull-ups move to the next-lighter band.
- **Check-in nudges:** Too easy jumps sooner, Too hard holds the weight, Wrecked drops a step.
- **The plan lives in Supabase** (`munro_plan`, one row per week as JSON matching `Week` in `lib/types.ts`). The app reads it through `/api/plan` and caches it on the device. New weeks are written straight into the table by the coach (Claude, via the Supabase connection), so a new week needs no code change or redeploy. `lib/plan.ts` keeps a built-in copy of Week 1 for offline first launch.

## Run locally

```bash
npm install
npm run dev
```

Data is stored on the device (localStorage) until Supabase is connected.

## Deploy (Vercel)

1. Import `propilotguide/munro` in Vercel. Defaults are fine.
2. Set `MUNRO_PASSCODE` so only you can open it.
3. On your phone, open the site and use **Add to Home Screen**.

## Connect Supabase (sync across devices)

1. Create a Supabase project named **Munro**.
2. Run the files in `supabase/migrations/` in order in the SQL editor (or ask Claude to apply them), then insert Week 1 into `munro_plan`.
3. In Vercel, set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. They're used only on the server; the table has RLS on with no public policies.
4. Redeploy. The Week screen badge changes from "On this device" to "Synced", and anything already logged on your phone is merged up.

## Next up

- Weeks 2–4 written from your logs ("build next week" in the Munro Claude project)
- Hotel and Outdoors versions of each session
- Read-only protein from Kiln and calendar windows from Waymark
- Exercise illustrations in the session player
- The rest of the backlog lives in the Munro Claude project (`claude/munro-feature-backlog.md`)
