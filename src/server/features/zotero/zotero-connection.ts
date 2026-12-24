// Connecting a user's Zotero account through OAuth 1.0a, and what setup
// shows of it. The temporary token, its secret and the API key Zotero
// issues stay on the server: the browser only visits Zotero's page that
// asks the user to approve access, and Zotero sends it back to
// /api/zotero/callback with the temporary token.

import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { localPath } from "@/server/features/accounts/local-path.ts";
import {
  deleteKey,
  finishAuthorization,
  readAccess,
  startAuthorization,
} from "@/server/features/zotero/api/zotero-oauth.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-request.ts";
import { ZoteroSecretError } from "@/server/features/zotero/api/zotero-secret.ts";
import {
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
  takeZoteroConnection,
} from "@/server/features/zotero/zotero-connection-writes.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { readZoteroClientIfSet } from "@/server/shared/env.ts";
import { AppError } from "@/util/shared/app-error.ts";

// The path Zotero sends the user back to.
const CALLBACK_PATH = "/api/zotero/callback";

// A page and its section query, as setup and passage pages give it: a local
// path, then optionally "?section=" and a section's name or id.
function returnPathOf(value: string): string {
  const [path = "", query] = value.split("?", 2);
  const local = localPath(path);
  if (local === undefined) {
    return GRIMOIRES_PATH;
  }
  const section = new URLSearchParams(query).get("section");
  if (section === null || localPath(`/${section}`) === undefined) {
    return local;
  }
  return `${local}?section=${section}`;
}

// Starts connecting the user's Zotero account: the Zotero page to send them
// to, or why that can't happen now.
async function beginZoteroConnection(
  owner: UserId,
  { origin, returnTo }: { readonly origin: string; readonly returnTo: string },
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
      returnTo: returnPathOf(returnTo),
    });
    return { kind: "authorize", url: authorizeUrl };
  } catch (error) {
    if (error instanceof ZoteroError) {
      return { kind: "zotero-unavailable" };
    }
    throw error;
  }
}

function withOutcome(returnTo: string, outcome: string): string {
  const url = new URL(returnTo, "http://return.invalid");
  url.searchParams.set("zotero", outcome);
  return `${url.pathname}${url.search}`;
}

// Finishes connecting once Zotero sent the user back with the temporary
// token: saves the account and its key in place of any earlier one, which
// it revokes. The page to send the user back to, telling it whether the
// connection was made.
async function finishZoteroConnection(
  owner: UserId,
  {
    token,
    verifier,
  }: { readonly token: string; readonly verifier: string | undefined },
): Promise<string> {
  const request = await takeZoteroAuthorization(owner, token);
  if (request === undefined) {
    return withOutcome(GRIMOIRES_PATH, "failed");
  }
  try {
    const apiKey = await finishAuthorization({
      token,
      secret: request.secret,
      verifier,
    });
    const access = await readAccess(apiKey);
    const earlier = await saveZoteroConnection(owner, apiKey, access);
    if (earlier !== undefined) {
      await deleteKey(earlier);
    }
    return withOutcome(request.returnTo, "connected");
  } catch (error) {
    if (error instanceof ZoteroError) {
      return withOutcome(request.returnTo, "failed");
    }
    throw error;
  }
}

// Ends the user's Zotero connection and revokes its key. Their Zotero List
// passages stay, unavailable until they connect again. "key-unreadable" when
// this deployment can't open the key to revoke it: the connection stays until
// the user connects again, which gives it a key that can be opened.
async function disconnectZotero(
  owner: UserId,
): Promise<"disconnected" | "key-unreadable"> {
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
  if (apiKey !== undefined) {
    await deleteKey(apiKey);
  }
  return "disconnected";
}

export { beginZoteroConnection, disconnectZotero, finishZoteroConnection };
