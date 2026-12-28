import {
  AuthorizationResponseError,
  authorizationCodeGrant,
  buildAuthorizationUrl,
  calculatePKCECodeChallenge,
  initiateDeviceAuthorization,
  pollDeviceAuthorizationGrant,
  ResponseBodyError,
  randomPKCECodeVerifier,
  randomState,
  tokenRevocation,
} from "openid-client";
import { CommandError } from "#src/cli/drudgery/base/command.ts";
import { waitForBrowser } from "#src/cli/drudgery/features/accounts/browser-answer.ts";
import {
  readSignIn,
  type SignIn,
  saveSignIn,
  withSignInLock,
} from "#src/cli/drudgery/shared/saved-sign-in.ts";
import {
  signInFailure,
  signInFrom,
  signInServer,
} from "#src/cli/drudgery/shared/sign-in-server.ts";
import { CLI_SCOPES } from "#src/shared/constants/cli.ts";

const SCOPE = CLI_SCOPES.join(" ");
const CANCELED = "You canceled the sign-in.";
const EXPIRED = "Nobody entered the code in time. Try again.";

/** Shows the person where to answer, and the code to enter there if any. */
type ShowAddress = (address: string, code?: string) => void;

function signInError(error: unknown): unknown {
  if (
    (error instanceof AuthorizationResponseError ||
      error instanceof ResponseBodyError) &&
    error.error === "access_denied"
  ) {
    return new CommandError(CANCELED, { cause: error });
  }
  if (error instanceof ResponseBodyError && error.error === "expired_token") {
    return new CommandError(EXPIRED, { cause: error });
  }
  return signInFailure(error);
}

/** Signs in through a browser on this computer. */
async function signInWithBrowser(
  origin: string,
  show: ShowAddress,
): Promise<SignIn> {
  const server = signInServer(origin);
  const state = randomState();
  const verifier = randomPKCECodeVerifier();
  const browser = await waitForBrowser(state);
  try {
    const address = buildAuthorizationUrl(server, {
      redirect_uri: browser.redirectUri,
      scope: SCOPE,
      state,
      code_challenge: await calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
    });
    show(address.href);
    const { search } = await browser.answer;
    // The library sends this address again, and the site compares the two.
    const answered = new URL(browser.redirectUri);
    answered.search = search;
    return signInFrom(
      await authorizationCodeGrant(server, answered, {
        expectedState: state,
        pkceCodeVerifier: verifier,
      }),
    );
  } catch (error) {
    throw signInError(error);
  } finally {
    browser.stop();
  }
}

/** Signs in with a code that the person enters in any browser. */
async function signInWithCode(
  origin: string,
  show: ShowAddress,
): Promise<SignIn> {
  const server = signInServer(origin);
  try {
    const device = await initiateDeviceAuthorization(server, { scope: SCOPE });
    show(device.verification_uri, device.user_code);
    return signInFrom(await pollDeviceAuthorizationGrant(server, device));
  } catch (error) {
    throw signInError(error);
  }
}

async function didCancelOnSite(
  origin: string,
  saved: SignIn,
): Promise<boolean> {
  try {
    await tokenRevocation(signInServer(origin), saved.refreshToken, {
      token_type_hint: "refresh_token",
    });
    return true;
  } catch {
    return false;
  }
}

/** Keeps a new sign-in, and cancels the one it replaces. */
async function keepSignIn(origin: string, signIn: SignIn): Promise<void> {
  const replaced = await withSignInLock(async () => {
    const before = await readSignIn(origin);
    await saveSignIn(origin, signIn);
    return before;
  });
  if (replaced !== undefined) {
    // Without the site, the replaced sign-in ends by itself after 30 days.
    await didCancelOnSite(origin, replaced);
  }
}

type SignedOut = "signed-out" | "not-signed-in" | "site-not-told";

async function signOut(origin: string): Promise<SignedOut> {
  return await withSignInLock(async () => {
    const saved = await readSignIn(origin);
    if (saved === undefined) {
      return "not-signed-in";
    }
    const isCanceled = await didCancelOnSite(origin, saved);
    await saveSignIn(origin, undefined);
    return isCanceled ? "signed-out" : "site-not-told";
  });
}

export type { ShowAddress, SignedOut };
export { keepSignIn, signInWithBrowser, signInWithCode, signOut };
