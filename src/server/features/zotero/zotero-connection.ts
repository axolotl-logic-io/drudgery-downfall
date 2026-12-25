// Connecting a user's Zotero account through OAuth 1.0a, and what setup
// shows of it. The temporary token, its secret and the API key Zotero
// issues stay on the server: the browser only visits Zotero's page that
// asks the user to approve access, and Zotero sends it back to
// /api/zotero/callback with the temporary token.

import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-error.ts";
import {
  deleteKey,
  finishAuthorization,
  readAccess,
  startAuthorization,
} from "@/server/features/zotero/api/zotero-oauth.ts";
import { ZoteroSecretError } from "@/server/features/zotero/api/zotero-secret.ts";
import {
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
  takeZoteroConnection,
} from "@/server/features/zotero/zotero-connection-writes.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { readZoteroClientIfSet } from "@/server/shared/env.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { AppError } from "@/util/shared/app-error.ts";

// The path Zotero sends the user back to.
const CALLBACK_PATH = "/api/zotero/callback";

// Starts connecting the user's Zotero account from a section of a grimoire's
// page, which Zotero sends them back to: the Zotero page to send them to, or why
// that can't happen now.
async function beginZoteroConnection(
  owner: UserId,
  {
    origin,
    grimoireId,
    section,
  }: {
    readonly origin: string;
    readonly grimoireId: GrimoireId;
    readonly section: "zotero" | PassageId;
  },
): Promise<
  | { readonly kind: "authorize"; readonly url: string }
  | { readonly kind: "not-configured" | "zotero-unavailable" }
> {
  if (readZoteroClientIfSet() === undefined) {
    return { kind: "not-configured" };
  }
  try {
    const { token, secret, authorizeUrl } = await startAuthorization(
      `${origin}${CALLBACK_PATH}`,
    );
    await saveZoteroAuthorization(owner, {
      token,
      secret,
      returnTo: grimoirePath(grimoireId, section),
    });
    return { kind: "authorize", url: authorizeUrl };
  } catch (error) {
    if (error instanceof ZoteroError) {
      return { kind: "zotero-unavailable" };
    }
    throw error;
  }
}

// The path returnTo with how connecting went, for its page to show.
function withOutcome(returnTo: string, outcome: ZoteroOutcome): string {
  const url = new URL(returnTo, "http://return.invalid");
  url.searchParams.set("zotero", outcome);
  return `${url.pathname}${url.search}`;
}

// Revokes a key that Zotero issued for a connection that then failed. The key
// stays when the user's connection holds it all the same, as when only the
// answer to its save was lost.
async function revokeUnsavedKey(owner: UserId, apiKey: string): Promise<void> {
  try {
    const saved = await readZoteroKey(owner);
    if (saved?.apiKey !== apiKey) {
      await deleteKey(apiKey);
    }
  } catch (error) {
    logFailure("zotero-error", "key-not-revoked", "revokeUnsavedKey", error);
  }
}

// Finishes connecting once Zotero sent the user back with the temporary
// token: saves the account and its key in place of any earlier one, which
// it revokes. A key that can't read the user's library is revoked, not saved.
// An empty verifier means that the user declined. The page to send the user
// back to, telling it how connecting went.
async function finishZoteroConnection(
  owner: UserId,
  { token, verifier }: { readonly token: string; readonly verifier: string },
): Promise<string> {
  const request = await takeZoteroAuthorization(owner, token);
  if (request === undefined) {
    return withOutcome(GRIMOIRES_PATH, "failed");
  }
  if (verifier === "") {
    return withOutcome(request.returnTo, "failed");
  }
  let issuedKey: string | undefined;
  try {
    const apiKey = await finishAuthorization({
      token,
      secret: request.secret,
      verifier,
    });
    issuedKey = apiKey;
    const access = await readAccess(apiKey);
    if (access === "no-library") {
      await deleteKey(apiKey);
      return withOutcome(request.returnTo, "no-library");
    }
    const earlier = await saveZoteroConnection(owner, apiKey, access);
    if (earlier !== undefined && (await deleteKey(earlier)) === "not-revoked") {
      return withOutcome(request.returnTo, "earlier-key-kept");
    }
    return withOutcome(request.returnTo, "connected");
  } catch (error) {
    if (issuedKey !== undefined) {
      await revokeUnsavedKey(owner, issuedKey);
    }
    if (error instanceof ZoteroError) {
      return withOutcome(request.returnTo, "failed");
    }
    throw error;
  }
}

// Ends the user's Zotero connection and revokes its key. Their Zotero List
// passages stay, unavailable until they connect again. "not-revoked" when the
// connection ended, but Zotero didn't confirm that it revoked the key.
// "key-unreadable" when this deployment can't open the key to revoke it: the
// connection stays until the user connects again, which gives it a key that can
// be opened.
async function disconnectZotero(
  owner: UserId,
): Promise<"disconnected" | "not-revoked" | "key-unreadable"> {
  let apiKey: string | undefined;
  try {
    apiKey = await takeZoteroConnection(owner);
  } catch (error) {
    if (error instanceof AppError && error.cause instanceof ZoteroSecretError) {
      // Setup may still show the connection. It offers Connect once reread.
      expireReads({ accounts: [owner] });
      return "key-unreadable";
    }
    throw error;
  }
  if (apiKey !== undefined && (await deleteKey(apiKey)) === "not-revoked") {
    return "not-revoked";
  }
  return "disconnected";
}

export {
  beginZoteroConnection,
  disconnectZotero,
  finishZoteroConnection,
  withOutcome,
};
