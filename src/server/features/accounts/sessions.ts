import { isAPIError } from "better-auth/api";
import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies } from "next/headers";
import type { User } from "@/domain/features/accounts/user.ts";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";
import { auth } from "@/server/features/accounts/better-auth.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { toUser } from "@/server/features/accounts/user-rows.ts";
import {
  toAppError,
  withAppErrors,
} from "@/server/shared/errors/to-app-error.ts";

type SessionCookie = ReturnType<typeof toCookieOptions> & {
  readonly name: string;
  readonly value: string;
};

async function requestHeaders(): Promise<Headers> {
  const cookieHeader = (await cookies()).toString();
  const headers = new Headers();
  if (cookieHeader !== "") {
    headers.set("cookie", cookieHeader);
  }
  return headers;
}

function cookiesSetBy(headers: Headers): SessionCookie[] {
  const parsed = parseSetCookieHeader(headers.get("set-cookie") ?? "");
  return [...parsed].map(([name, attributes]) => ({
    ...toCookieOptions(attributes),
    name,
    value: attributes.value,
  }));
}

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

async function emailSignInLink(
  email: string,
  destination: string | undefined,
): Promise<void> {
  const metadata: { destination: string } | undefined =
    destination === undefined ? undefined : { destination };
  await auth().api.signInMagicLink({
    body: { email, metadata },
    headers: new Headers(),
  });
}

async function signInWithLink(token: string): Promise<UserId | undefined> {
  return await withAppErrors(
    "signIn",
    async (): Promise<UserId | undefined> => {
      try {
        const { headers, response } = await auth().api.magicLinkVerify({
          query: { token },
          headers: await requestHeaders(),
          returnHeaders: true,
        });
        await applyCookies(headers);
        return USER_ID.safeParse(response.user.id).data;
      } catch (error) {
        // Verification answers a link it can't use with a redirect.
        if (isAPIError(error)) {
          return undefined;
        }
        throw error;
      }
    },
  );
}

async function newSessionCookie(userId: UserId): Promise<SessionCookie> {
  const { headers } = await withAppErrors(
    "newSessionCookie",
    () => auth().api.startSession({ body: { userId }, returnHeaders: true }),
    userId,
  );
  const session = cookiesSetBy(headers).find(
    (cookie) => cookie.name === SESSION_COOKIE_NAME,
  );
  if (session === undefined) {
    throw new Error("Better Auth set no session cookie");
  }
  return session;
}

async function signInAs(userId: UserId): Promise<void> {
  (await cookies()).set(await newSessionCookie(userId));
}

async function sessionUser(): Promise<User | undefined> {
  try {
    const session = await auth().api.getSession({
      headers: await requestHeaders(),
    });
    return toUser(session?.user);
  } catch (error) {
    if (isAPIError(error) && error.cause !== undefined) {
      throw toAppError(error.cause, "sessionUser");
    }
    throw error;
  }
}

/** Returns the account whose session ended, when there was one. */
async function signOutHere(): Promise<UserId | undefined> {
  try {
    const { user } = await auth().api.endSession({
      headers: await requestHeaders(),
    });
    return user;
  } finally {
    await forgetSession();
  }
}

async function forgetSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE_NAME);
}

export {
  emailSignInLink,
  forgetSession,
  newSessionCookie,
  requestHeaders,
  sessionUser,
  signInAs,
  signInWithLink,
  signOutHere,
};
