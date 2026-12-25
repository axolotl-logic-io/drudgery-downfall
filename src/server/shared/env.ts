// The one module that reads environment variables. Each accessor reads and
// validates its variable when called, never at import, so `next build` and
// pages that skip the database work without DATABASE_URL. Variables come from
// `process.env`, as Next.js and Vercel provide them. The scripts and the
// tool configs import this file outside Next, so it uses no Next-only
// or @/ imports.
//
// Every value is trimmed, and a blank value counts as unset. Each accessor
// below is a self-contained block: add a variable as a new block.
import { z } from "zod";

const SET_VALUE = z.string().trim().min(1);

// The variable's trimmed value, or undefined when it is unset or blank.
function readIfSet(name: string): string | undefined {
  return SET_VALUE.safeParse(process.env[name]).data;
}

// The variable's trimmed value; throws when it is unset or blank.
function readRequired(name: string): string {
  const value = readIfSet(name);
  if (value === undefined) {
    throw new Error(
      `${name} is not set. .env.example describes it. To make .env.local, run \`mise run setup\`.`,
    );
  }
  return value;
}

// The local PostgreSQL or hosted Neon connection string.
function readDatabaseUrl(): string {
  return readRequired("DATABASE_URL");
}

// DATABASE_URL for drizzle.config.ts and the release migration: empty when
// unset or blank, so `db:generate` works offline. scripts/release/migrate.ts
// refuses the empty value itself, because it has to connect.
function readDatabaseUrlForTooling(): string {
  return readIfSet("DATABASE_URL") ?? "";
}

// The secret behind Better Auth's key
// (src/server/features/accounts/better-auth.ts), the rate limits' keys, the
// signature on removed Essay notes and, without ZOTERO_KEY_SECRET, the Zotero
// credential key. Changing it makes the Zotero keys that it sealed unreadable.
function readSessionSecret(): string {
  return readRequired("SESSION_SECRET");
}

// Vercel's automation bypass secret for release and preview smoke tests.
function readVercelBypassSecretIfSet(): string | undefined {
  return readIfSet("VERCEL_AUTOMATION_BYPASS_SECRET");
}

// How the site sends email: through Resend, unless EMAIL_TRANSPORT is
// "outbox", which writes each email to a file in EMAIL_OUTBOX_DIR for the
// Playwright tests to read. A production deployment (VERCEL_ENV
// "production") refuses the outbox, so no real sign-in email is ever
// written to a file instead of sent.
function readEmailTransport(): "resend" | "outbox" {
  const parsed = z
    .enum(["resend", "outbox"])
    .safeParse(readIfSet("EMAIL_TRANSPORT") ?? "resend");
  if (!parsed.success) {
    throw new Error('EMAIL_TRANSPORT must be unset, "resend" or "outbox".');
  }
  if (parsed.data === "outbox" && readIfSet("VERCEL_ENV") === "production") {
    throw new Error(
      'EMAIL_TRANSPORT is "outbox" in production, where email must go through Resend.',
    );
  }
  return parsed.data;
}

// The address the site's email is sent from, on a domain verified in Resend.
// The outbox transport defaults it to vellum@example.test, so test settings
// need none.
function readEmailFromAddress(): string {
  const value = readIfSet("EMAIL_FROM_ADDRESS");
  if (value === undefined && readEmailTransport() === "outbox") {
    return "vellum@example.test";
  }
  return value ?? readRequired("EMAIL_FROM_ADDRESS");
}

// The environment variables that make readEmailFromAddress return address,
// for a server this process starts, such as Playwright's site.
function emailFromAddressEnvironment(
  address: string,
): Readonly<Record<string, string>> {
  return { EMAIL_FROM_ADDRESS: address };
}

// The folder the outbox transport writes emails to, relative to the
// working directory unless absolute.
function readEmailOutboxDir(): string {
  return readRequired("EMAIL_OUTBOX_DIR");
}

// The Resend API key that sends the site's email.
function readResendApiKey(): string {
  return readRequired("RESEND_API_KEY");
}

function isDevelopmentEnvironment(): boolean {
  return readIfSet("NODE_ENV") === "development";
}

function isVercelDeployment(): boolean {
  return readIfSet("VERCEL") === "1";
}

// The final proxy must append its verified client address to X-Forwarded-For.
function shouldTrustForwardedFor(): boolean {
  return readIfSet("TRUST_FORWARDED_FOR") === "1";
}

function readVercelLinkHost(): string | undefined {
  if (readIfSet("VERCEL_ENV") === "preview") {
    return readIfSet("VERCEL_BRANCH_URL") ?? readIfSet("VERCEL_URL");
  }
  return readIfSet("VERCEL_PROJECT_PRODUCTION_URL");
}

function readLinkOriginSetting(): string {
  const origin = readIfSet("APP_ORIGIN");
  if (origin !== undefined) {
    return origin;
  }
  const host = readVercelLinkHost();
  if (host !== undefined) {
    return `https://${host}`;
  }
  if (isDevelopmentEnvironment()) {
    return `http://localhost:${readIfSet("PORT") ?? "3000"}`;
  }
  return readRequired("APP_ORIGIN");
}

// Whether a CI runner set CI to a non-empty value.
function isContinuousIntegration(): boolean {
  return readIfSet("CI") !== undefined;
}

// Whether `next build` is making the site the Playwright tests run against:
// start-playwright-site.sh sets DRUDGERY_DOWNFALL_PLAYWRIGHT_BUILD=1 for it,
// and next.config.ts says what that build leaves out.
function isPlaywrightBuild(): boolean {
  return readIfSet("DRUDGERY_DOWNFALL_PLAYWRIGHT_BUILD") === "1";
}

// The variable naming the runtime the Next server runs code in. Next sets it
// when it starts, and writes its value into the server bundles in place of
// each read of it.
const RUNTIME_VARIABLE = "NEXT_RUNTIME";

// Whether this code runs on the Next server, rather than in a test process
// that imports it.
function isNextServer(): boolean {
  return process.env[RUNTIME_VARIABLE] !== undefined;
}

// The Zotero OAuth client that Drudgery's Downfall registered at
// https://www.zotero.org/oauth/apps, or undefined when either half is unset,
// which leaves Zotero List passages unavailable on the site.
function readZoteroClientIfSet():
  | { readonly key: string; readonly secret: string }
  | undefined {
  const key = readIfSet("ZOTERO_CLIENT_KEY");
  const secret = readIfSet("ZOTERO_CLIENT_SECRET");
  if (key === undefined || secret === undefined) {
    return undefined;
  }
  return { key, secret };
}

// The secret that seals stored Zotero credentials, or undefined when it is
// unset and SESSION_SECRET seals them.
function readZoteroKeySecretIfSet(): string | undefined {
  return readIfSet("ZOTERO_KEY_SECRET");
}

// Where Zotero's OAuth pages and Web API are: zotero.org's own, unless
// ZOTERO_OAUTH_ORIGIN and ZOTERO_API_ORIGIN name others, as the tests' fake
// Zotero does. A production deployment refuses others, so its keys never
// go anywhere but Zotero.
function readZoteroOrigins(): {
  readonly oauth: string;
  readonly api: string;
} {
  const oauth = readIfSet("ZOTERO_OAUTH_ORIGIN");
  const api = readIfSet("ZOTERO_API_ORIGIN");
  if (
    (oauth !== undefined || api !== undefined) &&
    readIfSet("VERCEL_ENV") === "production"
  ) {
    throw new Error(
      "ZOTERO_OAUTH_ORIGIN and ZOTERO_API_ORIGIN are set in production, where Zotero must be zotero.org.",
    );
  }
  return {
    oauth: oauth ?? "https://www.zotero.org",
    api: api ?? "https://api.zotero.org",
  };
}

export {
  emailFromAddressEnvironment,
  isContinuousIntegration,
  isDevelopmentEnvironment,
  isNextServer,
  isPlaywrightBuild,
  isVercelDeployment,
  readDatabaseUrl,
  readDatabaseUrlForTooling,
  readEmailFromAddress,
  readEmailOutboxDir,
  readEmailTransport,
  readLinkOriginSetting,
  readResendApiKey,
  readSessionSecret,
  readVercelBypassSecretIfSet,
  readZoteroClientIfSet,
  readZoteroKeySecretIfSet,
  readZoteroOrigins,
  shouldTrustForwardedFor,
};
