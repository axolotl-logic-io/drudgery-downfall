import {
  // biome-ignore lint/suspicious/noDeprecatedImports: the library marks it only to discourage it outside local sites
  allowInsecureRequests,
  ClientError,
  Configuration,
  None,
  ResponseBodyError,
  refreshTokenGrant,
  type TokenEndpointResponse,
  type TokenEndpointResponseHelpers,
} from "openid-client";
import { CommandError } from "#src/cli/drudgery/base/command.ts";
import {
  readSignIn,
  type SignIn,
  saveSignIn,
  withSignInLock,
} from "#src/cli/drudgery/shared/saved-sign-in.ts";
import { systemNowMs } from "#src/shared/clock.ts";
import {
  CLI_AUTH_PATH,
  CLI_AUTHORIZE_PATH,
  CLI_CLIENT_ID,
  CLI_DEVICE_CODE_PATH,
  CLI_REVOKE_PATH,
  CLI_TOKEN_PATH,
} from "#src/shared/constants/cli.ts";
import { MS_PER_SECOND } from "#src/shared/constants/time.ts";

const SIGNED_OUT = "You aren't signed in. Run: drudgery login";
const NO_ANSWER = "The site didn't answer as expected. Try again.";

const REQUEST_SECONDS = 20;
// Leaves enough time for the request that uses the token.
const SPARE_MS = 60_000;

function signInServer(origin: string): Configuration {
  const server = new Configuration(
    {
      issuer: `${origin}${CLI_AUTH_PATH}`,
      authorization_endpoint: `${origin}${CLI_AUTHORIZE_PATH}`,
      token_endpoint: `${origin}${CLI_TOKEN_PATH}`,
      revocation_endpoint: `${origin}${CLI_REVOKE_PATH}`,
      device_authorization_endpoint: `${origin}${CLI_DEVICE_CODE_PATH}`,
    },
    CLI_CLIENT_ID,
    undefined,
    None(),
  );
  server.timeout = REQUEST_SECONDS;
  if (origin.startsWith("http:")) {
    // Only a local site can use HTTP. See siteOrigin.
    allowInsecureRequests(server);
  }
  return server;
}

function signInFrom(
  answer: TokenEndpointResponse & TokenEndpointResponseHelpers,
): SignIn {
  const seconds = answer.expiresIn();
  if (answer.refresh_token === undefined || seconds === undefined) {
    throw new CommandError(NO_ANSWER);
  }
  return {
    accessToken: answer.access_token,
    accessEndsAtMs: systemNowMs() + seconds * MS_PER_SECOND,
    refreshToken: answer.refresh_token,
  };
}

/** Turns a failed sign-in request into words. Other errors pass through. */
function signInFailure(error: unknown): unknown {
  return error instanceof ResponseBodyError ||
    error instanceof ClientError ||
    error instanceof TypeError
    ? new CommandError(NO_ANSWER, { cause: error })
    : error;
}

function isFresh({ accessEndsAtMs }: SignIn): boolean {
  return accessEndsAtMs - SPARE_MS > systemNowMs();
}

async function refreshed(origin: string, saved: SignIn): Promise<SignIn> {
  try {
    const next = signInFrom(
      await refreshTokenGrant(signInServer(origin), saved.refreshToken),
    );
    await saveSignIn(origin, next);
    return next;
  } catch (error) {
    if (error instanceof ResponseBodyError && error.error === "invalid_grant") {
      await saveSignIn(origin, undefined);
      throw new CommandError(SIGNED_OUT, { cause: error });
    }
    throw signInFailure(error);
  }
}

/** A token for the next request, replaced first if it is about to end. */
async function accessToken(origin: string): Promise<string> {
  const saved = await readSignIn(origin);
  if (saved !== undefined && isFresh(saved)) {
    return saved.accessToken;
  }
  return await withSignInLock(async () => {
    // Another command can have replaced it during the wait.
    const latest = await readSignIn(origin);
    if (latest === undefined) {
      throw new CommandError(SIGNED_OUT);
    }
    return isFresh(latest)
      ? latest.accessToken
      : (await refreshed(origin, latest)).accessToken;
  });
}

export { accessToken, SIGNED_OUT, signInFailure, signInFrom, signInServer };
