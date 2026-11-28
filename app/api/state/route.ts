import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Server-side sync for Munro's single-user state.
 * Uses the Supabase service role key on the server only, so the database
 * needs no public access. Without the env vars it reports configured: false and the app
 * keeps data on the device.
 */

const ROW_ID = "kyle";

function client() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function GET() {
  const sb = client();
  if (!sb) return NextResponse.json({ configured: false, state: null });
  const { data, error } = await sb.from("munro_state").select("state").eq("id", ROW_ID).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ configured: true, state: data?.state ?? null });
}

export async function PUT(req: Request) {
  const sb = client();
  if (!sb) return NextResponse.json({ configured: false });
  const body = await req.json().catch(() => null);
  if (!body?.state || body.state.version !== 1) return NextResponse.json({ error: "bad state" }, { status: 400 });
  const { error } = await sb.from("munro_state").upsert({ id: ROW_ID, state: body.state, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ configured: true, ok: true });
}
