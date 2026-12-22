// Connecting a user's Zotero account through OAuth 1.0a, and what setup
// shows of it. The temporary token, its secret and the API key Zotero
// issues stay on the server: the browser only visits Zotero's page that
// asks the user to approve access, and Zotero sends it back to
// /api/zotero/callback with the temporary token.

import type { UserId } from "@/domain/ids.ts";
import {
  endZoteroConnection,
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
} from "@/server/db/features/zotero/zotero-connection-writes.ts";
import { readZoteroKey } from "@/server/db/features/zotero/zotero-key-reads.ts";
import { readZoteroClientIfSet } from "@/server/infrastructure/env.ts";
import {
  deleteKey,
  finishAuthorization,
  readAccess,
  startAuthorization,
} from "@/server/infrastructure/zotero/zotero-oauth.ts";
import { ZoteroError } from "@/server/infrastructure/zotero/zotero-request.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";
import { localPath } from "@/shared/paths/local-path.ts";

// The path Zotero sends the user back to.
const CALLBACK_PATH = "/api/zotero/callback";

// A page and its section query, as setup and list pages give it: a local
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

// Starts connecting the user's Zotero account, asking for permission to
// change their library when write is true: the Zotero page to send them
// to, or why that can't happen now.
async function beginZoteroConnection(
  owner: UserId,
  {
    origin,
    returnTo,
    write,
  }: {
    readonly origin: string;
    readonly returnTo: string;
    readonly write: boolean;
  },
): Promise<
  | { readonly kind: "authorize"; readonly url: string }
  | { readonly kind: "not-configured" | "zotero-unavailable" }
> {
  if (readZoteroClientIfSet() === undefined) {
    return { kind: "not-configured" };
  }
  try {
    const { token, secret, authorizeUrl } = await startAuthorization({
      callback: `${origin}${CALLBACK_PATH}`,
      write,
    });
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

// Ends the user's Zotero connection and revokes its key. Their Zotero
// Collection lists stay, unavailable until they connect again.
async function disconnectZotero(owner: UserId): Promise<void> {
  const key = await readZoteroKey(owner);
  if (key === undefined) {
    return;
  }
  await endZoteroConnection(owner, key.apiKey);
  await deleteKey(key.apiKey);
}

export { beginZoteroConnection, disconnectZotero, finishZoteroConnection };
