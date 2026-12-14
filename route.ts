import { createClient } from "@supabase/supabase-js";
import { buildCalendar } from "@/lib/ics";
import { validWeeks } from "@/lib/validate";
import type { AppState } from "@/lib/types";

/**
 * Calendar feed: /api/calendar/<MUNRO_CALENDAR_TOKEN>.ics
 * Calendar apps can't log in, so the secret token in the address is the lock.
 * Change the token in Vercel to cut off an old link.
 */
export const dynamic = "force-dynamic";

function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const expected = process.env.MUNRO_CALENDAR_TOKEN;
  const given = token.replace(/\.ics$/, "");
  if (!expected || expected.length < 16 || !sameToken(given, expected)) return new Response("Not found", { status: 404 });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return new Response("Supabase is not configured", { status: 503 });
  const sb = createClient(url, key, { auth: { persistSession: false } });

  const [plan, st] = await Promise.all([
    sb.from("munro_plan").select("week").order("starts_on", { ascending: true }),
    sb.from("munro_state").select("state").eq("id", "kyle").maybeSingle(),
  ]);
  if (plan.error) return new Response(plan.error.message, { status: 500 });
  const { weeks } = validWeeks((plan.data ?? []).map((r) => r.week));
  const state = (st.data?.state ?? null) as AppState | null;

  const origin = new URL(req.url).origin;
  return new Response(buildCalendar(weeks, state, origin), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="munro.ics"',
      "Cache-Control": "no-store",
    },
  });
}
