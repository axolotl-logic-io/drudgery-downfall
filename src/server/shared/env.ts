import { z } from "zod";

const SET_VALUE = z.string().trim().min(1);

const WEAKER_SSL_MODE = /(?<=[?&]sslmode=)(?:prefer|require|verify-ca)(?=&|$)/u;

function readIfSet(name: string): string | undefined {
  return SET_VALUE.safeParse(process.env[name]).data;
}

function readRequired(name: string): string {
  const value = readIfSet(name);
  if (value === undefined) {
    throw new Error(
      `${name} is not set. .env.example describes it. To make .env.local, run \`mise run setup\`.`,
    );
  }
  return value;
}

// Neon's integration writes sslmode=require. pg 8 checks the certificate for it
// anyway, with a warning, but pg 9 won't.
function withVerifiedSsl(databaseUrl: string): string {
  return databaseUrl.replace(WEAKER_SSL_MODE, "verify-full");
}

function readDatabaseUrl(): string {
  return withVerifiedSsl(readRequired("DATABASE_URL"));
}

function readDatabaseUrlForTooling(): string {
  return withVerifiedSsl(readIfSet("DATABASE_URL") ?? "");
}

function readSessionSecret(): string {
  return readRequired("SESSION_SECRET");
}

function readVercelBypassSecretIfSet(): string | undefined {
  return readIfSet("VERCEL_AUTOMATION_BYPASS_SECRET");
}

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

function readEmailFromAddress(): string {
  const value = readIfSet("EMAIL_FROM_ADDRESS");
  if (value === undefined && readEmailTransport() === "outbox") {
    return "vellum@example.test";
  }
  return value ?? readRequired("EMAIL_FROM_ADDRESS");
}

function emailFromAddressEnvironment(
  address: string,
): Readonly<Record<string, string>> {
  return { EMAIL_FROM_ADDRESS: address };
}

function readEmailOutboxDir(): string {
  return readRequired("EMAIL_OUTBOX_DIR");
}

function readResendApiKey(): string {
  return readRequired("RESEND_API_KEY");
}

function isDevelopmentEnvironment(): boolean {
  return readIfSet("NODE_ENV") === "development";
}

function isVercelDeployment(): boolean {
  return readIfSet("VERCEL") === "1";
}

function readReleaseIfSet(): string | undefined {
  return readIfSet("VERCEL_DEPLOYMENT_ID");
}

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

function isContinuousIntegration(): boolean {
  return readIfSet("CI") !== undefined;
}

function isPlaywrightBuild(): boolean {
  return readIfSet("DRUDGERY_DOWNFALL_PLAYWRIGHT_BUILD") === "1";
}

const RUNTIME_VARIABLE = "NEXT_RUNTIME";

function isNextServer(): boolean {
  return process.env[RUNTIME_VARIABLE] !== undefined;
}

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

function readZoteroKeySecretIfSet(): string | undefined {
  return readIfSet("ZOTERO_KEY_SECRET");
}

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
  readReleaseIfSet,
  readResendApiKey,
  readSessionSecret,
  readVercelBypassSecretIfSet,
  readZoteroClientIfSet,
  readZoteroKeySecretIfSet,
  readZoteroOrigins,
  shouldTrustForwardedFor,
  withVerifiedSsl,
};
