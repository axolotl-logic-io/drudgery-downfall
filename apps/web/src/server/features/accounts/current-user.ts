// Who is signed in, for pages, Server Actions and route handlers. The proxy
// has only checked that the request has a session cookie; this checks that
// the cookie holds an unexpired session, which signing out, or signing out
// everywhere, ends, and reads its user.
//
// The check is a private cache ("use cache: private"): Next never keeps it
// on the server, so every request that renders, every Server Action and
// every route handler reads the user again, but the browser's router may
// keep a prefetched page for its stale time. A
// session signed out everywhere can still see such a page it already has
// for that long, and nothing it sends is accepted.
//
// Within one request Next keeps the answer, so an action's re-render would
// show the user as they were before it. The tag lets a saved name or time
// zone (src/server/features/accounts/users-writes.ts) make it read again.

import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { sessionUser } from "@/server/features/accounts/sessions.ts";
import { tagUserRead } from "@/server/shared/db/read-cache.ts";

// The signed-in user, or undefined when the request has no valid session.
async function currentUser(): Promise<User | undefined> {
  "use cache: private";
  cacheLife("default");
  const user = await sessionUser();
  if (user !== undefined) {
    tagUserRead(user.id);
  }
  return user;
}

// The signed-in user. A signed-out request is redirected to the sign-in
// page, from a page and from a Server Action alike, so the forms never
// handle being signed out. Route handlers answer with the signed-out case
// instead, through currentUser.
async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (user === undefined) {
    redirect(SIGN_IN_PATH);
  }
  return user;
}

export { currentUser, requireUser };
