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

interface FinishedConnection {
  readonly kind:
    | "connected"
    | "declined"
    | "expired-link"
    | "no-library"
    | "zotero-unavailable";
  /** Where the browser goes next, with the outcome that the page shows. */
  readonly address: string;
}

const CALLBACK_PATH = "/api/zotero/callback";

async function beginZoteroConnection(
  owner: UserId,
  {
    siteName,
    origin,
    grimoireId,
    section,
  }: {
    readonly siteName: string;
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
      siteName,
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

function withOutcome(returnTo: string, outcome: ZoteroOutcome): string {
  const url = new URL(returnTo, "http://return.invalid");
  url.searchParams.set("zotero", outcome);
  return `${url.pathname}${url.search}`;
}

async function revokeUnsavedKey(owner: UserId, apiKey: string): Promise<void> {
  try {
    const saved = await readZoteroKey(owner);
    if (saved?.apiKey !== apiKey) {
      await deleteKey(apiKey);
    }
  } catch (error) {
    logFailure(
      "zotero-error",
      "key-not-revoked",
      { operation: "revokeUnsavedKey", account: owner },
      error,
    );
  }
}

async function finishZoteroConnection(
  owner: UserId,
  { token, verifier }: { readonly token: string; readonly verifier: string },
): Promise<FinishedConnection> {
  const request = await takeZoteroAuthorization(owner, token);
  if (request === undefined) {
    return {
      kind: "expired-link",
      address: withOutcome(GRIMOIRES_PATH, "failed"),
    };
  }
  const { returnTo } = request;
  if (verifier === "") {
    return { kind: "declined", address: withOutcome(returnTo, "failed") };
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
      return {
        kind: "no-library",
        address: withOutcome(returnTo, "no-library"),
      };
    }
    const earlier = await saveZoteroConnection(owner, apiKey, access);
    if (earlier !== undefined && (await deleteKey(earlier)) === "not-revoked") {
      return {
        kind: "connected",
        address: withOutcome(returnTo, "earlier-key-kept"),
      };
    }
    return { kind: "connected", address: withOutcome(returnTo, "connected") };
  } catch (error) {
    if (issuedKey !== undefined) {
      await revokeUnsavedKey(owner, issuedKey);
    }
    if (error instanceof ZoteroError) {
      return {
        kind: "zotero-unavailable",
        address: withOutcome(returnTo, "failed"),
      };
    }
    throw error;
  }
}

async function disconnectZotero(
  owner: UserId,
): Promise<"disconnected" | "not-revoked" | "key-unreadable"> {
  let apiKey: string | undefined;
  try {
    apiKey = await takeZoteroConnection(owner);
  } catch (error) {
    if (error instanceof AppError && error.cause instanceof ZoteroSecretError) {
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
