import { eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  endZoteroConnection,
  saveZoteroAuthorization,
  saveZoteroConnection,
  takeZoteroAuthorization,
} from "@/server/features/zotero/zotero-connection-writes.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
} from "@/server/shared/db/tables/zotero.ts";
import { AppError } from "@/util/shared/app-error.ts";
import { withOtherSessionSecret } from "./zotero-sync-test-kit.ts";

// The user's API key as the database keeps it.
async function sealedKeyOf(owner: UserId): Promise<string> {
  const [stored] = await getDb()
    .select({ apiKey: zoteroConnections.apiKey })
    .from(zoteroConnections)
    .where(eq(zoteroConnections.userId, owner));
  requireTestCondition(stored !== undefined, "The connection must be stored");
  return stored.apiKey;
}

describe("stored Zotero credentials", () => {
  test("writes an encrypted key and can still use a connection saved before encryption", async () => {
    const { id: owner } = await testUser();
    const access = { zoteroUserId: "123", username: "reader" };
    const earlierKey = "earlier-key";
    const apiKey = "current-key";
    await getDb().insert(zoteroConnections).values({
      userId: owner,
      zoteroUserId: access.zoteroUserId,
      username: access.username,
      apiKey: earlierKey,
    });

    await expect(readZoteroKey(owner)).resolves.toMatchObject({
      apiKey: earlierKey,
    });
    await expect(saveZoteroConnection(owner, apiKey, access)).resolves.toBe(
      earlierKey,
    );

    const replacedKey = await sealedKeyOf(owner);

    expect(replacedKey).not.toContain(apiKey);
    await expect(
      saveZoteroConnection(owner, apiKey, access),
    ).resolves.toBeUndefined();
    await expect(endZoteroConnection(owner, earlierKey)).resolves.toBe(
      "missing",
    );
    await expect(readZoteroKey(owner)).resolves.toMatchObject({ apiKey });
    // A sync names the connection by the key as it is stored.
    await expect(endZoteroConnection(owner, replacedKey)).resolves.toBe(
      "missing",
    );
    await expect(
      endZoteroConnection(owner, await sealedKeyOf(owner)),
    ).resolves.toBe("ended");
    await expect(readZoteroKey(owner)).resolves.toBeUndefined();
  });

  test("connecting again replaces a key that can't be opened, and logs that it was not revoked", async () => {
    const { id: owner } = await testUser();
    const access = { zoteroUserId: "123", username: "reader" };
    const earlierKey = "earlier-key";
    const apiKey = "current-key";
    await withOtherSessionSecret(() =>
      saveZoteroConnection(owner, earlierKey, access),
    );
    const earlierSealedKey = await sealedKeyOf(owner);
    const log = spyOnErrorLog();
    try {
      await expect(readZoteroKey(owner)).resolves.toBeUndefined();
      await expect(
        saveZoteroConnection(owner, apiKey, access),
      ).resolves.toBeUndefined();

      expect(log).toHaveBeenLastCalledWith(
        "[zotero-error] key-not-revoked in saveZoteroConnection",
        expect.stringContaining("ZoteroSecretError"),
      );

      const logged = JSON.stringify(log.mock.calls);

      expect(logged).not.toContain(earlierKey);
      expect(logged).not.toContain(apiKey);
      expect(logged).not.toContain(earlierSealedKey);
    } finally {
      log.mockRestore();
    }

    await expect(readZoteroKey(owner)).resolves.toMatchObject({ apiKey });
  });

  test("temporarily stores an encrypted OAuth secret and prunes expired requests", async () => {
    const { id: owner } = await testUser();
    const { id: other } = await testUser();
    const { id: expiredOwner } = await testUser();
    const expiredToken = crypto.randomUUID();
    const legacyToken = crypto.randomUUID();
    const secret = "temporary-oauth-secret";
    const returnTo = "/library";
    await getDb()
      .insert(zoteroAuthorizations)
      .values([
        {
          userId: expiredOwner,
          token: expiredToken,
          secret,
          returnTo,
          createdAt: new Date("2000-01-01T00:00:00Z"),
        },
        { userId: other, token: legacyToken, secret, returnTo },
      ]);
    const token = crypto.randomUUID();
    await saveZoteroAuthorization(owner, { token, secret, returnTo });
    const [stored] = await getDb()
      .select({ secret: zoteroAuthorizations.secret })
      .from(zoteroAuthorizations)
      .where(eq(zoteroAuthorizations.token, token));
    requireTestCondition(stored !== undefined, "The request must be stored");

    expect(stored.secret).not.toContain(secret);
    await expect(
      getDb()
        .select()
        .from(zoteroAuthorizations)
        .where(eq(zoteroAuthorizations.token, expiredToken)),
    ).resolves.toStrictEqual([]);
    await expect(
      takeZoteroAuthorization(other, legacyToken),
    ).resolves.toStrictEqual({ secret, returnTo });
    await expect(takeZoteroAuthorization(owner, token)).resolves.toStrictEqual({
      secret,
      returnTo,
    });
    await expect(
      takeZoteroAuthorization(owner, token),
    ).resolves.toBeUndefined();
  });

  test("an OAuth request can be retried after restoring the encryption key", async () => {
    const { id: owner } = await testUser();
    const token = crypto.randomUUID();
    const secret = "temporary-oauth-secret";
    const returnTo = "/library";
    await saveZoteroAuthorization(owner, { token, secret, returnTo });

    vi.stubEnv("SESSION_SECRET", undefined);
    try {
      await expect(takeZoteroAuthorization(owner, token)).rejects.toThrow(
        AppError,
      );
    } finally {
      vi.unstubAllEnvs();
    }

    await expect(takeZoteroAuthorization(owner, token)).resolves.toStrictEqual({
      secret,
      returnTo,
    });
  });
});
