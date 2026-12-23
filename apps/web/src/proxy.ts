import { type NextRequest, NextResponse } from "next/server";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import {
  CREDITS_PATH,
  PAGE_ADDRESS_HEADER,
  SIGN_IN_LINK_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
} from "@/constants/shared/routes.ts";
import {
  requestedDestination,
  signInPath,
} from "@/server/features/accounts/local-path.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";

// Next.js requires the request gate in proxy.ts to run on Node.js. In #1547,
// the first cold Sign in paint took 276 ms longer and final headers arrived
// 225 ms later with Node.js.

// The pages anyone may open: signing in, signing up, and the link a
// sign-in email holds, plus Credits. Their Server Actions post to the same
// paths.
const PUBLIC_PATHS: ReadonlySet<string> = new Set([
  SIGN_IN_PATH,
  CREDITS_PATH,
  SIGN_UP_PATH,
  SIGN_IN_LINK_PATH,
]);

// Whether anyone may open pathname: a page of PUBLIC_PATHS, or the Timer,
// its setup and every timer link, which people share with others who may
// have no account. A shared timer publishes the account’s current schedule.
function isPublicPath(pathname: string): boolean {
  return (
    PUBLIC_PATHS.has(pathname) ||
    pathname === TIMER_PATH ||
    pathname.startsWith(`${TIMER_PATH}/`)
  );
}

// Private pages require a session cookie. The page checks that the cookie holds
// a session that is still the user's
// (src/server/features/accounts/current-user.ts), which needs the database, so
// the proxy only looks for it. A visitor without one goes to the sign-in page,
// whose address names the page they opened, so signing in leads there. API
// routes handle their own sessions.
export function proxy(request: NextRequest): Response {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }
  const headers = new Headers(request.headers);
  const address = request.nextUrl.clone();
  address.searchParams.delete("_rsc");
  headers.set(PAGE_ADDRESS_HEADER, `${pathname}${address.search}`);
  if (isPublicPath(pathname)) {
    return NextResponse.next({ request: { headers } });
  }

  if (request.cookies.has(SESSION_COOKIE_NAME)) {
    return NextResponse.next({ request: { headers } });
  }

  // A private page segment has no counterpart on the sign-in page.
  if (request.method === "GET" && headers.has("next-router-segment-prefetch")) {
    return new Response(null, {
      status: HTTP_STATUS.noContent,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  const signIn = signInPath(requestedDestination(headers));
  return NextResponse.redirect(new URL(signIn, request.url));
}

// Files the proxy never sees, which anyone may fetch: Next's assets, the
// favicon, and the installed app assets, which browsers fetch without the
// session cookie: the manifest and the icons. Paper textures are public too,
// including on sign-in, and so are the sound effects, which a signed-out
// timer plays, the monster drawings, and the licenses that Credits links to.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest$|icons/|textures/|sounds/|monsters/|licenses/).*)",
  ],
};
