# Munro

One summit at a time. Kyle's training app: plans that fit a real calendar and climb toward the next race.

**v0.2** — single user. Munro doesn't plan the week: Kyle picks a day, gets suggestions, and customizes.

## Screens

| Route | What it does |
|---|---|
| `/` Today | Today's chosen workout, or three suggestions. Upcoming choices, race step, strength count, weight |
| `/choose` | Pick a day, minutes, place and energy (or type "run then lift tomorrow, 45 min"), get three suggestions with reasons, then reorder, add, remove or swap anything |
| `/session/[id]` | Session player: step-by-step sets with weight/reps logging and a reps-in-reserve tap (0–4+), last time's sets beside each set, a superset/circuit panel with a colored side bar and round counter, auto rest timer, interval and round timers with beeps, screen kept awake. Progress saves after every set, so you can close and resume. |
| `/checkin/[id]` | Too easy / Just right / Too hard / Wrecked, notes, and a preview of next session's targets |
| `/week` | Last 7 days against a good week, run minutes, easy-cardio share, what was done |
| `/climb` | Run steps toward 30 min nonstop and the pace needed for race day, body weight toward 240 lb, core lifts first → latest |
| `/log` | Weigh-ins, session history, resume, "Copy for coach" text to paste into the Munro Claude project |

## How suggestions work (`lib/recommend.ts`, `lib/program.ts`)

- **Program as data:** three strength blocks, an easy-run ladder, engine formats and accessory pools live in `lib/program.ts`.
- **Position comes from the log, not the date.** A block is 8 full strength sessions (last two lighter). Each completed run moves up one ladder step.
- **Suggestions** score each kind of work by what the last 7 days are missing, then apply the rules: about 80% easy cardio, running up no more than about 10% on recent weeks, a day between lifts, no engine day right before intervals, easing back after 10 days off.
- **Customizing** never blocks him. Conflicts show as a note.
- **Chosen workouts** are saved in `state.picks` (full session plus the spec that built it), sync with the rest of the state, and are the only upcoming events in the calendar feed.

## Coaching logic (`lib/coach.ts`)

- **Time flex:** keeps core lifts, drops optional accessories first, then trims warm-up and cooldown, then supersets what's left (15 min). Interval sessions keep their format with fewer rounds.
- **Double progression:** when every set hits the top of the rep range with at least 2 reps in reserve (RIR ≥ 2; older logs use effort ≤ 8), the next target adds load (5 lb/hand, 10 lb sandbag) and resets to the bottom of the range. Band pull-ups move to the next-lighter band.
- **Check-in nudges:** Too easy jumps sooner, Too hard holds the weight, Wrecked drops a step.
- **Old weekly plans** (`munro_plan`, one row per week as JSON matching `Week` in `lib/types.ts`). The app reads it through `/api/plan` and caches it on the device. They're only used to show past logs correctly. `lib/plan.ts` keeps a built-in copy of Week 1 for offline first launch.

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

- Read-only protein from Kiln and calendar windows from Waymark
- Exercise illustrations in the session player
- The rest of the backlog lives in the Munro Claude project (`claude/munro-feature-backlog.md`)
