import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { validWeeks } from "@/lib/validate";

/**
 * Read-only: returns every week of the plan from Supabase (munro_plan).
 * New weeks are written by the coach (Claude) directly in the database,
 * so a new week needs no code change or redeploy. Weeks that fail the shape
 * check are skipped (and listed in `rejected`) so one bad week can't break the app.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ configured: false, weeks: [] });
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await sb.from("munro_plan").select("week").order("starts_on", { ascending: true });
  if (error) return NextResponse.json({ configured: true, error: error.message, weeks: [] }, { status: 500 });
  const { weeks, rejected } = validWeeks((data ?? []).map((r) => r.week));
  if (rejected.length) console.warn("munro_plan: skipped malformed weeks", JSON.stringify(rejected));
  return NextResponse.json({ configured: true, weeks, rejected });
}
