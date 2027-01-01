import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { createAuthEndpoint } from "better-auth/api";
import { type BetterAuthOptions, betterAuth } from "better-auth/minimal";
import { magicLink } from "better-auth/plugins/magic-link";
import { defineRelations, eq, type SQL, sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import type { UserId } from "@/domain/shared/ids.ts";
import { linkOrigin, newToken } from "@/server/features/accounts/emailed-link.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { signInLinkEmail } from "@/server/features/accounts/sign-in-link-email.ts";
import { hexHmacSha256, hexSha256 } from "@/server/shared/crypto.ts";
import { getDb, getPool } from "@/server/shared/db/client.ts";
import { accounts, sessions, verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { sendEmailWithRetries } from "@/server/shared/email/send-email.ts";
import { readSessionSecret } from "@/server/shared/env.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { systemNow } from "@/shared/clock.ts";
import { SIGN_IN_LINK_MINUTES } from "@/shared/constants/accounts.ts";
import { SIGN_IN_DESTINATION_PARAMETER, SIGN_IN_LINK_PATH } from "@/shared/constants/routes.ts";
import { SECONDS_PER_DAY, SECONDS_PER_MINUTE } from "@/shared/constants/time.ts";

const SESSION_DAYS = 30;
const SIGN_IN_LINK_PREFIX = "magic-link:";
const LINK_EMAIL: SQL<string | null> = sql`case when ${verifications.value} is json object
  then lower(btrim(${verifications.value}::json ->> 'email')) end`;
const SECRET_PURPOSE = "better-auth secret";

const START_SESSION_BODY = z.object({ userId: z.uuid() });
const LINK_METADATA = z.object({ destination: z.string().optional() }).optional();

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

// Someone whose session had already expired wasn't signed in.
async function deleteSession(token: string): Promise<UserId | undefined> {
  const [ended] = await getDb()
    .delete(sessions)
    .where(eq(sessions.token, token))
    .returning({ user: sessions.userId, expiresAt: sessions.expiresAt });
  return ended !== undefined && ended.expiresAt > systemNow() ? ended.user : undefined;
}

const endSession = createAuthEndpoint(
  "/end-session",
  { method: "POST", requireHeaders: true, metadata: { SERVER_ONLY: true } },
  async (ctx) => {
    const { authCookies, secret } = ctx.context;
    const token = await ctx.getSignedCookie(authCookies.sessionToken.name, secret);
    if (typeof token === "string" && token !== "") {
      try {
        return ctx.json({ user: await deleteSession(token) });
      } catch (error) {
        logFailure("app-error", databaseErrorCase(error) ?? "unknown", "endSession", error);
      }
    }
    return ctx.json({ user: undefined });
  },
);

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
  const t = await getTranslations();
  await sendEmailWithRetries(
    signInLinkEmail(t, {
      to: email,
      url: url.href,
      idempotencyKey: `login-link/${hexSha256(token)}`,
    }),
  );
}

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
type UserFields = Record<
  "accountState" | "timeZone",
  { readonly type: "string"; readonly input: false }
> &
  Record<"isPrioritizeOn", { readonly type: "boolean"; readonly input: false }>;
type AuthOptions = Omit<BetterAuthOptions, "user"> & {
  readonly secret: string;
  user: { additionalFields: UserFields };
  plugins: SitePlugins;
};

const FAILED_SESSION_READ = "INTERNAL_SERVER_ERROR";

function logBetterAuth(level: string, message: string, ...details: readonly unknown[]): void {
  if (message === FAILED_SESSION_READ) {
    return;
  }
  const cause = details.find((detail) => detail instanceof Error);
  logFailure("app-error", level, "Better Auth", new Error(message, { cause }));
}

const SITE_AUTH_TABLES: {
  readonly user: typeof users;
  readonly session: typeof sessions;
  readonly account: typeof accounts;
  readonly verification: typeof verifications;
} = {
  user: users,
  session: sessions,
  account: accounts,
  verification: verifications,
};

// Lets Better Auth read a session and its user in one query.
const SITE_AUTH_RELATIONS = defineRelations(SITE_AUTH_TABLES, (tables) => ({
  session: { user: tables.one.user({ from: tables.session.userId, to: tables.user.id }) },
}));

function authDb(): NodePgDatabase<typeof SITE_AUTH_RELATIONS> {
  return drizzle({ client: getPool(), relations: SITE_AUTH_RELATIONS });
}

const SITE_AUTH_OPTIONS: Omit<AuthOptions, "secret" | "baseURL" | "database" | "plugins"> = {
  logger: { log: logBetterAuth },
  telemetry: { enabled: false },
  rateLimit: { enabled: false },
  user: {
    additionalFields: {
      accountState: { type: "string", input: false },
      timeZone: { type: "string", input: false },
      isPrioritizeOn: { type: "boolean", input: false },
    },
  },
  session: {
    expiresIn: SESSION_DAYS * SECONDS_PER_DAY,
    disableSessionRefresh: true,
  },
  // Better Auth would delete every expired link on each read. rate-limits.ts
  // deletes a few at a time.
  verification: { disableCleanup: true },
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
};

type Auth = ReturnType<typeof betterAuth<AuthOptions>>;

let instance: Auth | undefined;

function authSecret(): string {
  return hexHmacSha256(readSessionSecret(), SECRET_PURPOSE);
}

function makeAuth(): Auth {
  const schema = SITE_AUTH_TABLES;
  return betterAuth<AuthOptions>({
    ...SITE_AUTH_OPTIONS,
    database: drizzleAdapter(authDb(), { provider: "pg", schema }),
    secret: authSecret(),
    baseURL: linkOrigin(),
    plugins: [
      magicLink({
        expiresIn: SIGN_IN_LINK_MINUTES * SECONDS_PER_MINUTE,
        disableSignUp: true,
        generateToken: newToken,
        storeToken: {
          type: "custom-hasher",
          hash: (token: string) => Promise.resolve(hexSha256(token)),
        },
        sendMagicLink: sendSignInLink,
      }),
      { id: "site-sessions", endpoints: { startSession, endSession } },
    ],
  });
}

function auth(): Auth {
  instance ??= makeAuth();
  return instance;
}

function signInLinkIdentifier(token: string): string {
  return `${SIGN_IN_LINK_PREFIX}${hexSha256(token)}`;
}

export {
  auth,
  authDb,
  authSecret,
  LINK_EMAIL,
  SIGN_IN_LINK_PREFIX,
  SITE_AUTH_OPTIONS,
  SITE_AUTH_TABLES,
  signInLinkIdentifier,
};
