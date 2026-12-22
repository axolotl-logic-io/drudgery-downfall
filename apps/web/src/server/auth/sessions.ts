// Sessions and emailed sign-in links, as the site uses them, through Better
// Auth (src/server/auth/better-auth.ts). A session belongs to one browser,
// lives in its session cookie, and lasts 30 days from sign-in. A sign-in link
// signs in once, within 30 minutes of being sent. Callers check the site's
// own rules, such as rate limits and names, before calling these.
//
// Each function reads and sets the request's cookies through next/headers.

import { isAPIError } from "better-auth/api";
import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { and, eq, like, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import type { User } from "@/domain/accounts/user.ts";
import type { UserId } from "@/domain/ids.ts";
import { auth, SIGN_IN_LINK_PREFIX } from "@/server/auth/better-auth.ts";
import { SESSION_COOKIE_NAME } from "@/server/auth/session-cookie.ts";
import { toUser } from "@/server/db/features/accounts/user-rows.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { sessions, verifications } from "@/server/db/tables/sessions.ts";
import { users } from "@/server/db/tables/users.ts";
import { toAppError } from "@/server/infrastructure/errors/to-app-error.ts";
import { parseUserId } from "@/shared/text/ids.ts";

// A cookie as Next's `cookies().set` takes it.
interface SessionCookie {
  readonly name: string;
  readonly value: string;
  readonly httpOnly?: boolean | undefined;
  readonly secure?: boolean | undefined;
  readonly sameSite?: "strict" | "lax" | "none" | undefined;
  readonly path?: string | undefined;
  readonly maxAge?: number | undefined;
}

// The request's cookies, as the Cookie header Better Auth reads them from.
async function requestHeaders(): Promise<Headers> {
  const cookieHeader = (await cookies()).toString();
  const headers = new Headers();
  if (cookieHeader !== "") {
    headers.set("cookie", cookieHeader);
  }
  return headers;
}

// The cookies a Better Auth response sets, for Next's `cookies().set`.
function cookiesSetBy(headers: Headers): SessionCookie[] {
  const parsed = parseSetCookieHeader(headers.get("set-cookie") ?? "");
  return [...parsed].map(([name, attributes]) => {
    const { maxAge, secure, httpOnly, sameSite, path } =
      toCookieOptions(attributes);
    return {
      name,
      value: attributes.value,
      maxAge,
      secure,
      httpOnly,
      sameSite,
      path,
    };
  });
}

// Sets or deletes, for this response, each cookie a Better Auth response
// sets. A cookie that expires at once is deleted.
async function applyCookies(headers: Headers): Promise<void> {
  const store = await cookies();
  for (const cookie of cookiesSetBy(headers)) {
    if (cookie.maxAge === 0 || cookie.value === "") {
      store.delete(cookie.name);
    } else {
      store.set(cookie);
    }
  }
}

// Emails a link that signs in the account of the address, normalized, or
// makes one for an address with none when it is continued from. Continuing
// opens destination, a local path, when given.
async function emailSignInLink(
  email: string,
  destination: string | undefined,
): Promise<void> {
  let metadata: { destination: string } | undefined;
  if (destination !== undefined) {
    metadata = { destination };
  }
  await (await auth()).api.signInMagicLink({
    body: { email, metadata },
    headers: new Headers(),
  });
}

// Signs this browser in through the sign-in link that holds token, using the
// link up, and answers whom it signed in. For an address with no account,
// the account is made, invited, for completeSignUp. Answers undefined,
// signing no one in, for a token of no unused, unexpired link.
async function signInWithLink(token: string): Promise<UserId | undefined> {
  try {
    const { headers, response } = await (await auth()).api.magicLinkVerify({
      query: { token },
      headers: await requestHeaders(),
      returnHeaders: true,
    });
    await applyCookies(headers);
    return parseUserId(response.user.id);
  } catch (error) {
    // Verification answers a link it can't use with a redirect.
    if (isAPIError(error)) {
      return undefined;
    }
    throw error;
  }
}

// A new session for the user, as the cookie that carries it, or undefined
// if the user no longer exists.
async function newSessionCookie(
  userId: UserId,
): Promise<SessionCookie | undefined> {
  const { headers, response } = await (await auth()).api.startSession({
    body: { userId },
    returnHeaders: true,
  });
  if (!response.started) {
    return undefined;
  }
  return cookiesSetBy(headers).find(
    (cookie) => cookie.name === SESSION_COOKIE_NAME,
  );
}

// Signs this browser in as the user, who the caller has checked, such as by
// a quest invitation's acceptance link.
async function signInAs(userId: UserId): Promise<void> {
  const cookie = await newSessionCookie(userId);
  if (cookie !== undefined) {
    (await cookies()).set(cookie);
  }
}

// Whom this browser's session signs in, or undefined without an unexpired
// session.
async function sessionUser(): Promise<User | undefined> {
  try {
    const session = await (await auth()).api.getSession({
      headers: await requestHeaders(),
    });
    return toUser(session?.user);
  } catch (error) {
    // Better Auth wraps a failed read, such as of an unreachable database,
    // in its own error; the error it wraps says what went wrong.
    if (isAPIError(error) && error.cause !== undefined) {
      throw toAppError(error.cause, "sessionUser");
    }
    throw error;
  }
}

// Signs this browser out: ends its session, if it has one, and deletes its
// cookie. The user's other sessions and links keep working.
async function signOutHere(): Promise<void> {
  try {
    const { headers } = await (await auth()).api.signOut({
      headers: await requestHeaders(),
      returnHeaders: true,
    });
    await applyCookies(headers);
  } catch (error) {
    // A browser whose session has already ended has none to end.
    if (!isAPIError(error)) {
      throw error;
    }
  } finally {
    (await cookies()).delete(SESSION_COOKIE_NAME);
  }
}

// Ends, in tx, every session of the user and the sign-in links sent to
// their address. Their browsers' cookies then sign no one in.
async function endSessionsAndLinksIn(
  tx: Transaction,
  userId: UserId,
): Promise<void> {
  await tx.delete(sessions).where(eq(sessions.userId, userId));
  await tx
    .delete(verifications)
    .where(
      and(
        like(verifications.identifier, `${SIGN_IN_LINK_PREFIX}%`),
        eq(
          sql`(${verifications.value})::jsonb ->> 'email'`,
          sql`(select ${users.email} from ${users} where ${users.id} = ${userId})`,
        ),
      ),
    );
}

export {
  emailSignInLink,
  endSessionsAndLinksIn,
  newSessionCookie,
  sessionUser,
  signInAs,
  signInWithLink,
  signOutHere,
};
