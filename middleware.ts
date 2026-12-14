import { NextResponse, type NextRequest } from "next/server";

/**
 * Optional passcode gate. Set MUNRO_PASSCODE in Vercel to lock the app.
 * Unset (e.g. local dev) means open.
 */
export function middleware(req: NextRequest) {
  const code = process.env.MUNRO_PASSCODE;
  if (!code) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/unlock") || pathname.startsWith("/api/unlock")) return NextResponse.next();
  // Calendar apps can't type a passcode; the feed checks its own secret token instead.
  if (pathname.startsWith("/api/calendar/")) return NextResponse.next();
  if (req.cookies.get("munro_pass")?.value === code) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "locked" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/unlock";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest).*)"],
};
