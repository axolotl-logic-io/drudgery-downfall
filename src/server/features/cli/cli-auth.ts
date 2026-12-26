import {
  oauthDeviceAuthorization,
  oauthProvider,
} from "@better-auth/oauth-provider";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { type BetterAuthOptions, betterAuth } from "better-auth/minimal";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  authSecret,
  SITE_AUTH_OPTIONS,
  SITE_AUTH_TABLES,
} from "@/server/features/accounts/better-auth.ts";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { getPool } from "@/server/shared/db/client.ts";
import {
  deviceCodes,
  oauthAccessTokens,
  oauthClientAssertions,
  oauthClientResources,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
  oauthResources,
} from "@/server/shared/db/tables/oauth.ts";
import {
  CLI_APPROVAL_MINUTES,
  CLI_APPROVE_PATH,
  CLI_AUTH_PATH,
  CLI_DAYS,
  CLI_DEVICE_PATH,
  CLI_SCOPES,
} from "@/shared/constants/cli.ts";
import {
  SECONDS_PER_DAY,
  SECONDS_PER_MINUTE,
} from "@/shared/constants/time.ts";

const ACCESS_TOKEN_MINUTES = 15;

type CliPlugins = [
  ReturnType<typeof signInServer>,
  ReturnType<typeof oauthDeviceAuthorization>,
];
type CliAuthOptions = Omit<BetterAuthOptions, "plugins"> & {
  plugins: CliPlugins;
};
type CliAuth = ReturnType<typeof betterAuth<CliAuthOptions>>;

function signInServer(): ReturnType<typeof oauthProvider> {
  return oauthProvider({
    scopes: [...CLI_SCOPES],
    // Both lead to the page that asks. It sends someone who isn't signed in to
    // the site's own sign-in page first.
    loginPage: CLI_APPROVE_PATH,
    consentPage: CLI_APPROVE_PATH,
    disableJwtPlugin: true,
    grantTypes: ["authorization_code", "refresh_token"],
    codeExpiresIn: CLI_APPROVAL_MINUTES * SECONDS_PER_MINUTE,
    accessTokenExpiresIn: ACCESS_TOKEN_MINUTES * SECONDS_PER_MINUTE,
    refreshTokenExpiresIn: CLI_DAYS * SECONDS_PER_DAY,
    storeTokens: { hash: hashCliToken },
    silenceWarnings: { oauthAuthServerConfig: true, openidConfig: true },
  });
}

function hashCliToken(token: string): Promise<string> {
  return Promise.resolve(hexSha256(token));
}

// The site's own sign-in never loads these plugins, so nothing here can change
// how people sign in to the site. Both read the same sessions.
function makeCliAuth(): CliAuth {
  const schema = {
    ...SITE_AUTH_TABLES,
    deviceCode: deviceCodes,
    oauthAccessToken: oauthAccessTokens,
    oauthClient: oauthClients,
    oauthClientAssertion: oauthClientAssertions,
    oauthClientResource: oauthClientResources,
    oauthConsent: oauthConsents,
    oauthRefreshToken: oauthRefreshTokens,
    oauthResource: oauthResources,
  };
  const db = drizzle({ client: getPool(), schema });
  return betterAuth<CliAuthOptions>({
    ...SITE_AUTH_OPTIONS,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    secret: authSecret(),
    baseURL: linkOrigin(),
    basePath: CLI_AUTH_PATH,
    onAPIError: { errorURL: CLI_APPROVE_PATH },
    plugins: [
      signInServer(),
      oauthDeviceAuthorization({
        expiresIn: `${CLI_APPROVAL_MINUTES}m`,
        verificationUri: CLI_DEVICE_PATH,
      }),
    ],
  });
}

let instance: CliAuth | undefined;

function cliAuth(): CliAuth {
  instance ??= makeCliAuth();
  return instance;
}

export { cliAuth, hashCliToken };
