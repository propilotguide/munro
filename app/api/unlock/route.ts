import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const code = process.env.MUNRO_PASSCODE;
  const form = await req.formData();
  const given = String(form.get("code") ?? "");
  const url = new URL("/", req.url);
  if (!code || given !== code) return NextResponse.redirect(new URL("/unlock?e=1", req.url), 303);
  const res = NextResponse.redirect(url, 303);
  res.cookies.set("munro_pass", code, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
  return res;
}
