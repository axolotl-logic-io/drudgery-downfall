import { type NextRequest, NextResponse } from "next/server";
import { requestedDestination, signInPath } from "@/server/features/accounts/local-path.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { NO_STORE } from "@/shared/constants/http-headers.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import {
  CREDITS_PATH,
  PAGE_ADDRESS_HEADER,
  SIGN_IN_LINK_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
  SKIRMISHES_PATH,
} from "@/shared/constants/routes.ts";
import { TIMER_PATH } from "@/shared/constants/timer.ts";

const PUBLIC_PATHS: ReadonlySet<string> = new Set([
  SIGN_IN_PATH,
  CREDITS_PATH,
  SIGN_UP_PATH,
  SIGN_IN_LINK_PATH,
]);

function isPublicPath(pathname: string): boolean {
  return (
    PUBLIC_PATHS.has(pathname) ||
    pathname === TIMER_PATH ||
    [TIMER_PATH, SKIRMISHES_PATH].some((place) => pathname.startsWith(`${place}/`))
  );
}

export function proxy(request: NextRequest): Response {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }
  const headers = new Headers(request.headers);
  headers.set(PAGE_ADDRESS_HEADER, `${pathname}${search}`);
  if (isPublicPath(pathname)) {
    return NextResponse.next({ request: { headers } });
  }

  if (request.cookies.has(SESSION_COOKIE_NAME)) {
    return NextResponse.next({ request: { headers } });
  }

  if (request.method === "GET" && headers.has("next-router-segment-prefetch")) {
    return new Response(null, {
      status: HTTP_STATUS.noContent,
      headers: NO_STORE,
    });
  }
  const signIn = signInPath(requestedDestination(headers));
  return NextResponse.redirect(new URL(signIn, request.url));
}

// Anyone may fetch the paths left out here, signed in or not.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons/|textures/|ornaments/|sounds/|monsters/|licenses/).*)",
  ],
};
