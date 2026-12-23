// The site's Better Auth instance: the one module that configures Better Auth
// and knows how it stores sessions and emailed sign-in links.
// src/server/features/accounts/sessions.ts is the interface the rest of the
// site uses.
//
// Better Auth keeps users in users, sessions in sessions and unused sign-in
// links in verifications (src/server/shared/db/tables/). Its accounts table
// stays empty: the site offers no other way to sign in. No route handler serves
// its HTTP API, so its endpoints run only when the site's server code calls
// them, after the site's own checks, such as the sign-in rate limits. A session
// lasts 30 days from sign-in and is never extended. A sign-in link works once,
// for 30 minutes.

import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthEndpoint } from "better-auth/api";
import { deleteSessionCookie } from "better-auth/cookies";
import { type BetterAuthOptions, betterAuth } from "better-auth/minimal";
import { magicLink } from "better-auth/plugins/magic-link";
import { drizzle } from "drizzle-orm/node-postgres";
import { z } from "zod";
import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import {
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
} from "@/constants/shared/routes.ts";
import {
  SECONDS_PER_DAY,
  SECONDS_PER_MINUTE,
} from "@/constants/shared/time.ts";
import {
  deriveKey,
  linkOrigin,
  newToken,
} from "@/server/features/accounts/emailed-link.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { signInLinkEmail } from "@/server/features/accounts/sign-in-link-email.ts";
import { hexSha256 } from "@/server/shared/crypto/hexadecimal.ts";
import { getPool } from "@/server/shared/db/client.ts";
import {
  accounts,
  sessionRelations,
  sessions,
  verifications,
} from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { sendEmail } from "@/server/shared/email/send-email.ts";
import { readSessionSecret } from "@/server/shared/env.ts";

const SESSION_DAYS = 30;
// What Better Auth's magic-link plugin names a link's verification row by,
// before the stored form of its token.
const SIGN_IN_LINK_PREFIX = "magic-link:";
// What the plugin stores as a link's value: whom it signs in.
const SIGN_IN_LINK_VALUE = z.object({ email: z.string() });
// Better Auth's secret is derived from SESSION_SECRET, so a deployment needs
// no new setting, and it differs from the Zotero and rate-limit keys.
const SECRET_PURPOSE = "better-auth secret";

const START_SESSION_BODY = z.object({ userId: z.uuid() });
const LINK_METADATA = z
  .object({ destination: z.string().optional() })
  .optional();

// Starts a session for an existing user and sets its cookie: for a grimoire
// invitation's acceptance link, which the site checks itself. Fails if the
// user no longer exists. Server code alone can call it.
const startSession = createAuthEndpoint(
  "/start-session",
  {
    method: "POST",
    body: START_SESSION_BODY,
    metadata: { SERVER_ONLY: true },
  },
  async (ctx) => {
    const { authCookies, internalAdapter, secret, sessionConfig } = ctx.context;
    const { token } = await internalAdapter.createSession(ctx.body.userId);
    const { name, attributes } = authCookies.sessionToken;
    await ctx.setSignedCookie(name, token, secret, {
      ...attributes,
      maxAge: sessionConfig.expiresIn,
    });
    return ctx.json({ started: true });
  },
);

// Ends the session that the request's cookie signs in, and deletes the
// cookie. A cookie that Better Auth didn't sign ends nothing. Unlike Better
// Auth's own sign-out, it reads neither the session nor the user's accounts
// first: only providers' sign-outs and database hooks on deleted sessions
// need them, and the site has neither. As in that one, the browser
// loses its cookie even when the session can't be deleted. Server code alone
// can call it.
const endSession = createAuthEndpoint(
  "/end-session",
  { method: "POST", requireHeaders: true, metadata: { SERVER_ONLY: true } },
  async (ctx) => {
    const { adapter, authCookies, logger, secret } = ctx.context;
    const token = await ctx.getSignedCookie(
      authCookies.sessionToken.name,
      secret,
    );
    if (typeof token === "string" && token !== "") {
      try {
        await adapter.delete({
          model: "session",
          where: [{ field: "token", value: token }],
        });
      } catch (error) {
        logger.error("Failed to delete session from database", error);
      }
    }
    deleteSessionCookie(ctx);
    return ctx.json({ ended: true });
  },
);

// Emails the link that holds token to email. Continuing from it opens
// destination, a local path, when the request gave one.
async function sendSignInLink({
  email,
  token,
  metadata,
}: {
  readonly email: string;
  readonly token: string;
  readonly metadata?: Record<string, unknown> | undefined;
}): Promise<void> {
  const url = new URL(SIGN_IN_LINK_PATH, linkOrigin());
  url.searchParams.set("token", token);
  const destination = LINK_METADATA.parse(metadata)?.destination;
  if (destination !== undefined) {
    url.searchParams.set(SIGN_IN_DESTINATION_PARAMETER, destination);
  }
  await sendEmail(
    signInLinkEmail({
      to: email,
      url: url.href,
      idempotencyKey: `login-link/${await hexSha256(token)}`,
    }),
  );
}

// The plugins, typed exactly, since the endpoints Better Auth offers follow
// from them.
type SitePlugins = [
  ReturnType<typeof magicLink>,
  {
    readonly id: "site-sessions";
    readonly endpoints: {
      readonly startSession: typeof startSession;
      readonly endSession: typeof endSession;
    };
  },
];
// The site's own columns of users, typed exactly, so a session's user has
// them. No request can set them (input: false), and the database fills in
// those that a new account is made without.
type UserFields = Record<
  "role" | "accountState" | "timeZone",
  { readonly type: "string"; readonly input: false }
>;
type AuthOptions = Omit<BetterAuthOptions, "user"> & {
  readonly secret: string;
  user: { additionalFields: UserFields };
  plugins: SitePlugins;
};

// The options read their settings and the database when Better Auth is made,
// on first use, never at import, so builds need neither. makeAuth adds the
// secret and the site's origin.
const OPTIONS: Omit<AuthOptions, "secret" | "baseURL"> = {
  get database(): ReturnType<typeof drizzleAdapter> {
    // The tables, by Better Auth's names for them, and the relation it joins a
    // session to its user by.
    const schema = {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications,
      sessionRelations,
    };
    // Its own Drizzle client, on the app's pool: only one made with the
    // relation can join.
    const db = drizzle({ client: getPool(), schema });
    return drizzleAdapter(db, { provider: "pg", schema });
  },
  telemetry: { enabled: false },
  // The site's own limits (src/server/features/accounts/rate-limits.ts)
  // count requests before any endpoint runs.
  rateLimit: { enabled: false },
  user: {
    additionalFields: {
      role: { type: "string", input: false },
      accountState: { type: "string", input: false },
      timeZone: { type: "string", input: false },
    },
  },
  session: {
    expiresIn: SESSION_DAYS * SECONDS_PER_DAY,
    disableSessionRefresh: true,
  },
  // Reading a link would delete every expired one, however many. Asking for
  // a link deletes a limited number instead
  // (src/server/features/accounts/rate-limits.ts).
  verification: { disableCleanup: true },
  // Verifying a link to an address with no account makes one, which asks
  // for no name: it stays invited until continuing completes its sign-up.
  databaseHooks: {
    user: {
      create: {
        before: (
          user: Record<string, unknown>,
        ): Promise<{ data: Record<string, unknown> }> =>
          Promise.resolve({
            data: { ...user, name: undefined, accountState: "invited" },
          }),
      },
    },
  },
  advanced: {
    database: { generateId: "uuid", joins: true },
    useSecureCookies: false,
    cookies: {
      session_token: {
        name: SESSION_COOKIE_NAME,
        attributes: { secure: true },
      },
    },
  },
  plugins: [
    magicLink({
      expiresIn: SIGN_IN_LINK_MINUTES * SECONDS_PER_MINUTE,
      generateToken: newToken,
      storeToken: { type: "custom-hasher", hash: hexSha256 },
      sendMagicLink: sendSignInLink,
    }),
    { id: "site-sessions", endpoints: { startSession, endSession } },
  ],
};

type Auth = ReturnType<typeof betterAuth<AuthOptions>>;

let instance: Promise<Auth> | undefined;

// The key Better Auth signs session cookies with.
function authSecret(): Promise<string> {
  return deriveKey(readSessionSecret(), SECRET_PURPOSE);
}

async function makeAuth(): Promise<Auth> {
  const secret = await authSecret();
  return betterAuth<AuthOptions>({ ...OPTIONS, secret, baseURL: linkOrigin() });
}

// The site's Better Auth instance, made on first use. A failure to make it
// is not kept, so the next use tries again.
function auth(): Promise<Auth> {
  instance ??= makeAuth().catch((error: unknown) => {
    instance = undefined;
    throw error;
  });
  return instance;
}

// The verifications row identifier of the link that holds token.
async function signInLinkIdentifier(token: string): Promise<string> {
  return `${SIGN_IN_LINK_PREFIX}${await hexSha256(token)}`;
}

// The address a sign-in link's stored value signs in, or undefined for a
// value of another form.
function signInLinkAddress(value: string): string | undefined {
  try {
    return SIGN_IN_LINK_VALUE.safeParse(JSON.parse(value)).data?.email;
  } catch {
    return undefined;
  }
}

export {
  auth,
  authSecret,
  SIGN_IN_LINK_PREFIX,
  signInLinkAddress,
  signInLinkIdentifier,
};
